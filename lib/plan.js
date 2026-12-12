/**
 * Turn detected capabilities into the next `providers` value.
 *
 * The write goes through `settings.update`, which merges the value into the
 * profile patch, so this module must return a complete `providers` object
 * rather than a patch: an array path handed to `settings.mutate` would
 * materialize as an object when the row it addresses lives in an inherited
 * layer, and a model entry rebuilt from partial paths loses its `id`.
 *
 * @module dsh-model-capability-detector/plan
 */

import { configured, positiveInteger } from './detect.js'
import { isDshTemplate } from './presets.js'
import { SOURCE_RANK, rankOf } from './tiers.js'

/** Fields this plugin fills, in the order it reports them. */
export const FIELDS = ['contextWindow', 'maxTokens', 'input', 'reasoningEfforts']

/** Non-numeric catalog fields, subject to agreement/intersection rules. */
export const SAFE_CATALOG_FIELDS = ['input', 'reasoningEfforts']

/** Numeric catalog fields controlled by catalogNumbers and its decision rule. */
export const RISKY_CATALOG_FIELDS = ['contextWindow', 'maxTokens']

const sameValue = (left, right) => JSON.stringify(left) === JSON.stringify(right)

function outputExceedsContext(context, output) {
  const window = positiveInteger(context)
  const limit = positiveInteger(output)
  return window !== undefined && limit !== undefined && limit > window
}

/** Drop incompatible automatic limits before creating a plan or a receipt. */
function filterLimits(model, selected) {
  const { contextWindow, maxTokens } = model
  // Preserve an existing inconsistent pair for the report, including in overwrite mode.
  if (outputExceedsContext(contextWindow, maxTokens)) {
    selected.delete('contextWindow')
    selected.delete('maxTokens')
    return
  }

  const nextContext = selected.get('contextWindow')?.best.value ?? contextWindow
  const nextOutput = selected.get('maxTokens')?.best.value ?? maxTokens
  if (!outputExceedsContext(nextContext, nextOutput)) return

  const contextConflicts = outputExceedsContext(nextContext, maxTokens)
  const outputConflicts = outputExceedsContext(contextWindow, nextOutput)
  // A candidate conflicting with an existing counterpart is unsafe. If each
  // candidate fits by itself but the new pair conflicts, neither is preferred.
  if (contextConflicts || !outputConflicts) selected.delete('contextWindow')
  if (outputConflicts || !contextConflicts) selected.delete('maxTokens')
}

/** A receipt below this rank may be replaced when a better source appears. */
export const UPGRADE_BELOW_RANK = SOURCE_RANK['official-verified']

/** Recognize the UI template's shape; this does not prove who wrote it.
 * Without a matching receipt it is treated as a user's existing choice.
 */
export const isPlaceholder = (field, value) => field === 'reasoningEfforts' && isDshTemplate(value)

/**
 * Whether the receipt records a preset the user has since replaced.
 *
 * A preset is not evidence, it is the default the user picked in the settings page.
 * Two presets share one rank, so the ordinary "better evidence only" rule would keep
 * the levels of the previous choice forever: choosing `deepseek` after `toggle` would
 * leave every row the old preset filled untouched. A changed default therefore
 * supersedes its own predecessor, and nothing else: a real source is still preferred,
 * and a value chosen by hand (`manual`) is still never replaced.
 * @param receipt - the receipt of the value now in the row.
 * @param best - the candidate that won its field.
 */
const replacedPreset = (receipt, best) => receipt?.source?.kind === 'preset'
  && best.source?.kind === 'preset'
  && receipt.source.preset !== best.source.preset

/**
 * Merge capabilities into the configured model rows.
 *
 * Per field the highest-ranked source wins: the channel's unambiguous API
 * fields, then original-provider records, third-party consensus, API hints.
 * A value already present is kept unless `overwrite` is set, or `upgrade` is
 * on and the plugin itself wrote it from a lower-ranked source (proved by a
 * receipt whose value still equals the current one). Automatic numeric changes
 * must leave the output limit within the context window. Existing inconsistent
 * pairs are preserved for the report, even when overwrite is enabled.
 * @param providers - the current `providers` value from the settings snapshot.
 * @param detected - endpoint capabilities per route, keyed by model id.
 * @param overwrite - replace already-configured values instead of filling blanks.
 * @param options.resolve - maps a model id to a catalog resolution, or `undefined`.
 * @param options.allowedFields - which fields `resolve` may contribute.
 * @param options.receiptFor - `(route, model, field) => receipt | undefined`.
 * @param options.upgrade - allow replacing plugin-written lower-tier values.
 * @param options.preset - `{ id, efforts }`: stands in for `reasoningEfforts` when the
 *   sources agree the model reasons but name no level.
 * @returns the next `providers`, the changes, catalog-sourced fields, receipts to
 *   record and the upgrades performed.
 */
export function mergeDetected(providers, detected, overwrite, options = {}) {
  const resolve = typeof options.resolve === 'function' ? options.resolve : () => undefined
  const allowed = new Set(Array.isArray(options.allowedFields) ? options.allowedFields : [])
  const receiptFor = typeof options.receiptFor === 'function' ? options.receiptFor : () => undefined
  const upgrade = options.upgrade === true
  const preset = options.preset !== null && typeof options.preset === 'object' && options.preset.efforts !== undefined ? options.preset : undefined
  const next = {}
  const changes = []
  const fallbacks = []
  const provenance = []
  const upgrades = []

  for (const [route, profile] of Object.entries(providers ?? {})) {
    if (profile === null || typeof profile !== 'object' || Array.isArray(profile)) {
      next[route] = profile
      continue
    }
    if (!Array.isArray(profile.models)) {
      next[route] = profile
      continue
    }
    const found = detected.get(route)
    next[route] = {
      ...profile,
      models: profile.models.map((model) => {
        if (model === null || typeof model !== 'object' || Array.isArray(model)) return model
        const id = typeof model.id === 'string' ? model.id : undefined
        const fromEndpoint = id === undefined ? undefined : found?.get(id)
        const fromCatalog = id === undefined ? undefined : resolve(id, route, profile)
        const catalogSafe = fromCatalog?.safe
        const hasCatalog =
          allowed.size > 0 &&
          catalogSafe !== undefined &&
          Object.keys(catalogSafe).length > 0
        // The sources agree the model reasons but name no level: a preset can stand in.
        // A disagreement among original records is a refusal, not a gap to fill.
        const presetValue = preset === undefined || fromCatalog?.withheld?.reasoningEfforts !== undefined ? undefined
          : fromEndpoint?.reasoningEfforts === undefined && catalogSafe?.reasoningEfforts === undefined
            && (fromEndpoint?.hints?.reasoning === true || fromCatalog?.reasoningSupport?.state === 'yes') ? preset.efforts : undefined
        if (fromEndpoint === undefined && !hasCatalog && presetValue === undefined) return model

        const selected = new Map()
        for (const field of FIELDS) {
          const candidates = []
          const endpointValue = fromEndpoint?.[field]
          if (endpointValue !== undefined) candidates.push({ value: endpointValue, via: 'endpoint', source: { kind: 'channel-api', channelVerified: false, scope: 'channel-declared' } })
          const catalogValue = allowed.has(field) ? catalogSafe?.[field] : undefined
          if (catalogValue !== undefined) {
            candidates.push({ value: catalogValue, via: 'catalog', source: fromCatalog?.sources?.[field] ?? { kind: 'legacy-catalog', channelVerified: false } })
          }
          const hintValue = ['reasoningEfforts', 'contextWindow'].includes(field) ? undefined : fromEndpoint?.hints?.[field]
          if (hintValue !== undefined) candidates.push({ value: hintValue, via: 'hint', source: { kind: 'api-hint', channelVerified: false } })
          if (field === 'reasoningEfforts' && presetValue !== undefined) {
            candidates.push({ value: structuredClone(presetValue), via: 'preset', source: { kind: 'preset', preset: preset.id, channelVerified: false } })
          }
          if (candidates.length === 0) continue
          const best = candidates.reduce((top, item) => (rankOf(item.source) > rankOf(top.source) ? item : top))

          let upgradedFrom
          if (overwrite !== true && configured(model[field])) {
            const receipt = upgrade && id !== undefined ? receiptFor(route, id, field) : undefined
            if (receipt !== undefined && sameValue(receipt.value, model[field])) {
              // Written by the plugin: a better source may replace it, and so may the
              // user's own change of the preset default (see `replacedPreset`).
              if (rankOf(best.source) <= rankOf(receipt.source) && !replacedPreset(receipt, best)) continue
              upgradedFrom = receipt.source?.kind ?? 'unknown'
            } else continue
          }
          selected.set(field, { best, upgradedFrom })
        }

        filterLimits(model, selected)
        const merged = { ...model }
        const filled = []
        const viaCatalog = []
        for (const [field, { best, upgradedFrom }] of selected) {
          provenance.push({ route, model: id, field, value: best.value, source: best.source })
          if (upgradedFrom !== undefined) {
            upgrades.push({ route, model: id, field, from: upgradedFrom, to: best.source.kind })
          }
          // An unchanged value may refresh its receipt but is not a settings write.
          if (sameValue(model[field], best.value)) continue
          merged[field] = best.value
          filled.push(`${field}=${JSON.stringify(best.value)}${upgradedFrom === undefined ? '' : ` (upgraded from ${upgradedFrom})`}`)
          if (best.via !== 'endpoint' && best.via !== 'preset') viaCatalog.push(field)
        }
        if (filled.length > 0) {
          changes.push({ route, model: id, fields: filled })
          if (viaCatalog.length > 0) fallbacks.push({ route, model: id, fields: viaCatalog })
        }
        return merged
      }),
    }
  }

  return { providers: next, changes, fallbacks, provenance, upgrades }
}

/**
 * Whether the plugin wrote a field from a source that a better one could replace.
 * @param receiptFor - `(route, model, field) => receipt | undefined`.
 */
export function hasUpgradable(providers, receiptFor) {
  for (const [route, profile] of Object.entries(providers ?? {})) {
    if (profile === null || typeof profile !== 'object' || Array.isArray(profile) || !Array.isArray(profile.models)) continue
    for (const model of profile.models) {
      if (model === null || typeof model !== 'object' || Array.isArray(model) || typeof model.id !== 'string') continue
      for (const field of FIELDS) {
        if (!configured(model[field])) continue
        const receipt = receiptFor(route, model.id, field)
        if (receipt !== undefined && sameValue(receipt.value, model[field])) {
          if (rankOf(receipt.source) < UPGRADE_BELOW_RANK) return true
          continue
        }
      }
    }
  }
  return false
}
/** Whether two `providers` values serialize identically. */
export function sameProviders(left, right) {
  return JSON.stringify(left) === JSON.stringify(right)
}

/** One-line-per-change report for the log. */
export function describeChanges(changes) {
  return changes.map((change) => `${change.route}/${change.model}: ${change.fields.join(', ')}`)
}

/** One-line-per-fallback report, naming which fields came from the catalog. */
export function describeFallbacks(fallbacks) {
  return fallbacks.map(
    (entry) => `${entry.route}/${entry.model}: ${entry.fields.join(', ')} (from catalog)`,
  )
}

/**
 * Whether any configured model still has a field worth filling.
 *
 * This runs before any network call, so a settings change on a profile whose
 * models are fully described costs nothing. With `overwrite` the pass always
 * runs, because a source may disagree with a value the user typed.
 * @param providers - the profile's own `providers` value.
 * @param overwrite - whether configured values may be replaced.
 * @returns whether detection could change anything.
 */
export function hasBlanks(providers, overwrite) {
  if (overwrite === true) return true
  for (const profile of Object.values(providers ?? {})) {
    if (profile === null || typeof profile !== 'object' || Array.isArray(profile)) continue
    if (!Array.isArray(profile.models)) continue
    for (const model of profile.models) {
      if (model === null || typeof model !== 'object' || Array.isArray(model)) continue
      if (typeof model.id !== 'string' || model.id.length === 0) continue
      if (FIELDS.some((field) => !configured(model[field]))) return true
    }
  }
  return false
}
