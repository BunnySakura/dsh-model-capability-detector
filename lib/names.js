/**
 * Model identity normalization shared by public-source lookups.
 * Provider prefixes and cosmetic separators can differ across gateways, but
 * dates and :variants can change capabilities and must remain part of the key.
 */

/** Lower-case id without its provider prefix; preserve any :variant suffix. */
export function leafOf(id) {
  const text = typeof id === 'string' ? id.trim().toLowerCase() : ''
  return text.slice(text.lastIndexOf('/') + 1)
}

export function nameKeys(id) {
  // Strip only cosmetic separators. A regional label, '+' or ':free' can
  // distinguish a different deployment; never fold it into the base model.
  const compact = leafOf(id).replace(/[\s._-]/g, '')
  // Retain the serialized family field for compatibility with lookup consumers.
  // Snapshot-line inference is exclusively handled by resolveSibling.
  return { compact, family: compact }
}

/** A gateway's explicit metadata identity must not erase a route variant. */
export function canonicalIdOf(id, candidate) {
  if (typeof candidate !== 'string') return undefined
  const target = candidate.trim()
  if (!leafOf(target) || target === id || target.length > 512 || /[\u0000-\u001f\u007f]/.test(target)) return undefined
  const [model, ...variant] = leafOf(id).split(':')
  const [canonical, ...suffix] = leafOf(target).split(':')
  if (variant.join(':') !== suffix.join(':') || variant.length !== suffix.length) return undefined
  const snapshot = (name) => name.match(/[-_.]((?:20\d{2}-?)?(?:0[1-9]|1[0-2])-?(?:0[1-9]|[12]\d|3[01]))$/)?.[1].replaceAll('-', '')
  const pinned = snapshot(model)
  return pinned && pinned !== snapshot(canonical) ? undefined : target
}

/**
 * Apply the user's alias table. Keys are matched case-insensitively and
 * exactly; an alias never chains into another alias.
 */
export function findAlias(aliases, requested, { route, routeAliases } = {}) {
  if (typeof requested !== 'string') return undefined
  const wanted = requested.trim().toLowerCase()
  const scoped = typeof route === 'string' && Object.hasOwn(routeAliases ?? {}, route) ? routeAliases[route] : undefined
  for (const table of [scoped, aliases]) {
    if (table === null || typeof table !== 'object' || Array.isArray(table)) continue
    for (const [from, to] of Object.entries(table)) {
      if (typeof to === 'string' && from.trim().toLowerCase() === wanted) return to
    }
  }
}

export function applyAlias(aliases, requested, options) {
  return findAlias(aliases, requested, options) ?? requested
}
