import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { toLookup } from '../lib/catalog.js'
import { mergeDetected } from '../lib/plan.js'
import { THIRD_PARTY_VERSION, buildSourceIndex, loadThirdParty, thirdPartyCachePath, toSourceLookup, voteFor } from '../lib/sources.js'
import { resolveTiered } from '../lib/tiers.js'

const empty = toLookup(undefined)
const source = (name, body) => toSourceLookup(JSON.parse(JSON.stringify(buildSourceIndex(name, body))))
const litellm = (entry) => source('litellm', { 'model-limits': { mode: 'chat', ...entry } })
const openrouter = (entry) => source('openrouter', { data: [{ id: 'acme/model-limits', ...entry }] })

const mergeLimits = (row, endpoint, { overwrite = false, ...options } = {}) => mergeDetected(
  { route: { models: [{ id: 'm', ...row }] } },
  new Map(endpoint === undefined ? [] : [['route', new Map([['m', endpoint]])]]),
  overwrite, options,
)
const limitsRow = (result) => result.providers.route.models[0]

test('an automatic limit cannot conflict with the other limit entered by hand', () => {
  for (const [row, candidate] of [
    [{ contextWindow: 4096 }, { maxTokens: 8192 }],
    [{ maxTokens: 8192 }, { contextWindow: 4096 }],
    [{ contextWindow: '4096' }, { maxTokens: 8192 }],
  ]) {
    const result = mergeLimits(row, undefined, {
      allowedFields: Object.keys(candidate), resolve: () => ({ safe: candidate }),
    })
    assert.deepEqual(limitsRow(result), { id: 'm', ...row })
    assert.deepEqual(result.changes, [])
    assert.deepEqual(result.fallbacks, [])
    assert.deepEqual(result.provenance, [])
    assert.deepEqual(result.upgrades, [])
  }
})

test('conflicting automatic limits from different sources are skipped, leaving unrelated fields eligible', () => {
  const result = mergeLimits({}, { maxTokens: 8192, input: ['text'] }, {
    allowedFields: ['contextWindow'], resolve: () => ({ safe: { contextWindow: 4096 } }),
  })
  assert.deepEqual(limitsRow(result), { id: 'm', input: ['text'] })
  assert.deepEqual(result.changes[0].fields, ['input=["text"]'])
  assert.deepEqual(result.fallbacks, [])
  assert.deepEqual(result.provenance.map(({ field, value }) => [field, value]), [['input', ['text']]])
})

test('the final pair is validated together and the maximum output may equal the context window', () => {
  const result = mergeLimits({ contextWindow: 4096, maxTokens: 2048 }, { contextWindow: 8192, maxTokens: 8192 }, { overwrite: true })
  assert.deepEqual(limitsRow(result), { id: 'm', contextWindow: 8192, maxTokens: 8192 })
  assert.deepEqual(result.changes[0].fields, ['contextWindow=8192', 'maxTokens=8192'])
  assert.deepEqual(result.provenance.map(({ field, value }) => [field, value]), [['contextWindow', 8192], ['maxTokens', 8192]])
})

test('an incompatible upgrade leaves the existing field and receipt intact without suppressing a safe upgrade', () => {
  const row = { contextWindow: 4096, maxTokens: 2048 }
  const receiptFor = (_route, _id, field) => ({ value: row[field], source: { kind: 'legacy-catalog' } })
  const result = mergeLimits(row, { contextWindow: 8192, maxTokens: 16384 }, { receiptFor, upgrade: true })
  assert.deepEqual(limitsRow(result), { id: 'm', contextWindow: 8192, maxTokens: 2048 })
  assert.deepEqual(result.changes[0].fields, ['contextWindow=8192 (upgraded from legacy-catalog)'])
  assert.deepEqual(result.provenance.map(({ field, value }) => [field, value]), [['contextWindow', 8192]])
  assert.deepEqual(result.upgrades.map(({ field }) => field), ['contextWindow'])
})

test('overwrite does not report unchanged limits as settings edits', () => {
  const result = mergeLimits({ contextWindow: 4096 }, { contextWindow: 4096, maxTokens: 8192 }, { overwrite: true })
  assert.deepEqual(limitsRow(result), { id: 'm', contextWindow: 4096 })
  assert.deepEqual(result.changes, [])
  assert.deepEqual(result.provenance.map(({ field, value }) => [field, value]), [['contextWindow', 4096]])
})

test('an automatic pass leaves both values of an existing conflict available for reporting', () => {
  const row = { contextWindow: 4096, maxTokens: 8192 }
  const result = mergeLimits(row, { contextWindow: 16384, maxTokens: 2048, input: ['text'] }, { overwrite: true })
  assert.deepEqual(limitsRow(result), { id: 'm', ...row, input: ['text'] })
  assert.deepEqual(result.changes[0].fields, ['input=["text"]'])
  assert.deepEqual(result.provenance.map(({ field }) => field), ['input'])
})

test('LiteLLM input-only rows remain available as diagnostic votes but never claim total context', () => {
  const vote = voteFor(litellm({ max_input_tokens: 128000 }), 'model-limits')
  assert.equal(vote.context, undefined)
  assert.equal(vote.inputLimit, 128000)
  assert.equal(vote.output, undefined)
})

test('every supported explicit total-window spelling remains usable with a separate input limit', () => {
  for (const [field, value] of [
    ['contextWindow', 262144], ['context_window', 262144],
    ['context_length', 262144], ['contextLength', 262144],
    ['max_context_length', 262144], ['max_model_len', 262144],
    ['limit', { context: 262144 }],
  ]) {
    const vote = voteFor(litellm({ [field]: value, max_input_tokens: 200000 }), 'model-limits')
    assert.equal(vote.context, 262144, field)
    assert.equal(vote.inputLimit, 200000, field)
  }
})

test('input-only data cannot become the second agreeing total-context source', () => {
  const answer = resolveTiered(empty, {
    openrouter: openrouter({ context_length: 128000, top_provider: { max_completion_tokens: 8000 } }),
    litellm: litellm({ max_input_tokens: 128000, max_output_tokens: 8000 }),
  }, 'model-limits')
  assert.equal(answer.safe.contextWindow, undefined)
  assert.equal(answer.reasons.contextWindow, 'single-third-party-source')
  assert.equal(answer.votes.litellm.inputLimit, 128000)
  assert.equal(answer.votes.litellm.context, undefined)
  assert.equal(answer.safe.maxTokens, 8000, 'the independent output field keeps its coverage')
})

test('explicit total windows can agree while independently disclosed input limits differ', () => {
  const answer = resolveTiered(empty, {
    openrouter: openrouter({ context_length: 262144 }),
    litellm: litellm({ context_window: 262144, max_input_tokens: 200000 }),
  }, 'model-limits')
  assert.equal(answer.safe.contextWindow, 262144)
  assert.deepEqual(answer.sources.contextWindow.sources.sort(), ['litellm', 'openrouter'])
  assert.equal(answer.votes.litellm.inputLimit, 200000)
})

test('an invalid total window does not promote max_input_tokens or max_tokens into context', () => {
  const vote = voteFor(litellm({ context_window: 0, max_input_tokens: '128000', max_tokens: 4096 }), 'model-limits')
  assert.equal(vote.context, undefined)
  assert.equal(vote.inputLimit, 128000)
  assert.equal(vote.output, 4096, 'legacy output handling is independent from context semantics')
})

test('conflicting input limits stay diagnostic and do not veto agreeing total windows', () => {
  const lookup = source('litellm', {
    'first/model-limits': { context_window: 262144, max_input_tokens: 128000, mode: 'chat' },
    'second/model-limits': { context_window: 262144, max_input_tokens: 200000, mode: 'chat' },
  })
  const vote = voteFor(lookup, 'model-limits')
  assert.equal(vote.context, 262144)
  assert.equal(vote.inputLimit, 'conflict')
})

test('scoped aliases flow through tiered lookup without changing unscoped behavior', () => {
  const options = {
    aliases: { deployment: 'unknown-global-model' },
    route: 'one', routeAliases: { one: { deployment: 'deepseek-v4.1-flash-1017' } },
  }
  const answer = resolveTiered(empty, undefined, 'deployment', options)
  assert.equal(answer.aliased, true)
  assert.equal(answer.safe.contextWindow, 1048576)
  assert.equal(resolveTiered(empty, undefined, 'deployment', { ...options, route: 'two' }).safe.contextWindow, undefined)
})

test('old source caches cannot preserve the previous input-as-context interpretation', async () => {
  const home = await mkdtemp(join(tmpdir(), 'mcd-limit-semantics-'))
  const original = globalThis.fetch
  try {
    // First produce the real cache shape, then mark it as the pre-migration
    // version; only this test-created temporary directory is cleaned up below.
    globalThis.fetch = async (url) => String(url).includes('openrouter')
      ? Response.json({ data: [{ id: 'acme/model-limits', context_length: 262144 }] })
      : Response.json({ 'model-limits': { context_window: 262144, mode: 'chat' } })
    await loadThirdParty({ homePath: home, ttlMs: 60000, timeoutMs: 1000 })
    const file = thirdPartyCachePath(home)
    const cached = JSON.parse(await readFile(file, 'utf8'))
    assert.equal(cached.version, THIRD_PARTY_VERSION)
    cached.version = THIRD_PARTY_VERSION - 1
    await writeFile(file, JSON.stringify(cached))
    globalThis.fetch = async () => { throw new Error('offline') }
    const loaded = await loadThirdParty({ homePath: home, ttlMs: 60000, timeoutMs: 1000 })
    assert.deepEqual(loaded.status, { openrouter: 'failed', litellm: 'failed' })
    assert.deepEqual(loaded.lookups, {}, 'neither fresh nor stale old-format caches are evidence')
  } finally {
    globalThis.fetch = original
    await rm(home, { recursive: true, force: true })
  }
})
