/**
 * Host-side behaviour checks for `apply()`, driven by a fake Context.
 *
 * Run: node --test test/plugin.test.mjs
 * The fake models only what this plugin touches: `settings.describe`,
 * `settings.update`, `credentials.resolve`, `logger`, `get`, `on`, and `effect`.
 * Each test asserts one behaviour the profile write depends on.
 */

import assert from 'node:assert/strict'
import { AsyncLocalStorage } from 'node:async_hooks'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { apply, DEFAULT_CONFIG } from '../index.js'
import { presetEfforts } from '../lib/presets.js'
import { endpointScope, provenanceKey } from '../lib/provenance.js'

/** A controllable stand-in for the Host settings row this plugin writes. */
function createHarness(options = {}) {
  const state = {
    providers: options.providers ?? {
      'example-route': {
        displayName: 'Example Route',
        baseURL: 'https://gateway.test/v1',
        api: 'openai-responses',
        apiKeyEnv: 'TEST_API_KEY',
        models: [{ id: 'alpha' }, { id: 'beta', contextWindow: 1234 }],
      },
    },
    revision: 1,
    writes: [],
    described: 0,
  }
  const listeners = new Map()
  const cleanups = []
  const logs = []
  /** Mirrors HMR's transaction store, which refuses a nested write. */
  const executing = options.executing ?? new AsyncLocalStorage()
  const log = (level) => (...args) => {
    logs.push({ level, message: args.map((value) => String(value)).join(' ') })
  }
  const ctx = {
    logger: {
      debug: log('debug'),
      info: log('info'),
      warn: log('warn'),
      error: log('error'),
    },
    get: (name) => {
      if (name === 'llm') return options.llm
      if (name === 'loader') return options.loader
      if (name === 'connection' && options.routes !== undefined) {
        return { fetch: { register: (route) => { options.routes.set(route.path, route); return async () => {} } } }
      }
      if (name === 'hmr' && options.withHmr === true) return { executing }
      if (name === 'dshHomePath' && typeof options.homePath === 'string') {
        const root = options.homePath
        return (...segments) => [root, ...segments].join('\\')
      }
      return undefined
    },
    on: (event, handler) => {
      const handlers = listeners.get(event) ?? []
      handlers.push(handler)
      listeners.set(event, handlers)
      return () => {}
    },
    effect: (register) => {
      const disposer = register()
      if (typeof disposer === 'function') cleanups.push(disposer)
      return () => {}
    },
    credentials: {
      resolve: async (ref) =>
        ref === 'TEST_API_KEY' ? { value: 'sk-test', source: 'test' } : undefined,
    },
    settings: {
      describe: () => {
        state.described += 1
        const layer = state.providers
        return [
          {
            ns: options.settingsNs ?? 'llm-pi-ai',
            revision: state.revision,
            value: { providers: layer },
            base: { providers: layer },
            user: options.noUserLayer === true ? {} : { providers: layer },
            applies: 'live',
          },
        ]
      },
      update: async (ns, patch, revision) => {
        // The real config editor rejects a nested HMR transaction before it
        // touches the profile, so the harness reproduces that refusal.
        if (executing.getStore()) throw new Error('HMR transactions cannot be nested')
        state.writes.push({ ns, patch, revision })
        if (options.rejectWrite === true) throw new Error('revision conflict')
        // Mirror the real merge: plain objects merge, arrays replace.
        state.providers = mergeDeep(state.providers, patch.providers)
        state.revision += 1
      },
    },
  }
  return { ctx, state, logs, cleanups, listeners, executing }
}

/** Recursive object merge with array replacement, as `settings.update` does. */
function mergeDeep(under, over) {
  if (under === null || typeof under !== 'object' || Array.isArray(under)) return over
  if (over === null || typeof over !== 'object' || Array.isArray(over)) return over
  const merged = { ...under }
  for (const [key, value] of Object.entries(over)) merged[key] = mergeDeep(under[key], value)
  return merged
}

/** A fetch stand-in that answers one fixed listing body. */
function stubFetch(body, options = {}) {
  const calls = []
  const original = globalThis.fetch
  globalThis.fetch = async (url, init) => {
    calls.push({ url, headers: init?.headers })
    if (options.error !== undefined) throw options.error
    if (options.status !== undefined) {
      return new Response(options.body ?? '', { status: options.status })
    }
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }
  return { calls, restore: () => { globalThis.fetch = original } }
}

const listing = {
  data: [
    {
      id: 'alpha',
      name: 'Alpha',
      context_length: 200000,
      max_output_tokens: 32000,
      architecture: { input_modalities: ['text', 'image'] },
      reasoning: { supported_efforts: ['none', 'low', 'medium', 'high'] },
    },
    {
      id: 'beta',
      context_length: 400000,
      supports_vision: false,
    },
  ],
}

/** Let the startup pass and its debounce settle. */
function settle() {
  return new Promise((resolve) => setTimeout(resolve, 40))
}

test('fills blank capabilities and keeps configured values', async () => {
  const stub = stubFetch(listing)
  const { ctx, state } = createHarness()
  try {
    apply(ctx, { startupDelayMs: 0, debounceMs: 0, logging: true })
    await settle()
  } finally {
    stub.restore()
  }
  assert.equal(stub.calls.length, 1)
  assert.equal(stub.calls[0].url, 'https://gateway.test/v1/models')
  assert.equal(stub.calls[0].headers.get('authorization'), 'Bearer sk-test')

  const models = state.providers['example-route'].models
  assert.deepEqual(models[0], {
    id: 'alpha',
    contextWindow: 200000,
    maxTokens: 32000,
    input: ['text', 'image'],
    reasoningEfforts: { off: 'none', low: 'low', medium: 'medium', high: 'high' },
  })
  // `beta` already declared a context window; only its missing fields are filled.
  assert.equal(models[1].contextWindow, 1234)
  assert.deepEqual(models[1].input, ['text'])
  assert.equal(state.writes.length, 1)
  assert.equal(state.writes[0].ns, 'llm-pi-ai')
})

test('dryRun reports the plan and writes nothing', async () => {
  const stub = stubFetch(listing)
  const { ctx, state, logs } = createHarness()
  try {
    apply(ctx, { dryRun: true, startupDelayMs: 0, debounceMs: 0, logging: true })
    await settle()
  } finally {
    stub.restore()
  }
  assert.equal(state.writes.length, 0)
  const dry = logs.find((entry) => entry.level === 'info' && entry.message.includes('dry run'))
  assert.ok(dry, 'the dry run reports its plan')
  assert.match(dry.message, /alpha/)
})

test('a profile with nothing left to fill makes no request', async () => {
  const stub = stubFetch(listing)
  const { ctx, state } = createHarness({
    providers: {
      'example-route': {
        baseURL: 'https://gateway.test/v1',
        models: [
          {
            id: 'alpha',
            contextWindow: 200000,
            maxTokens: 32000,
            input: ['text', 'image'],
            reasoningEfforts: { low: 'low' },
          },
        ],
      },
    },
  })
  try {
    apply(ctx, { startupDelayMs: 0, debounceMs: 0, logging: true })
    await settle()
  } finally {
    stub.restore()
  }
  assert.equal(stub.calls.length, 0, 'no network call when every field is described')
  assert.equal(state.writes.length, 0)
})

test('overwrite replaces values the listing discloses', async () => {
  const stub = stubFetch(listing)
  const { ctx, state } = createHarness()
  try {
    apply(ctx, { overwrite: true, startupDelayMs: 0, debounceMs: 0 })
    await settle()
  } finally {
    stub.restore()
  }
  assert.equal(state.providers['example-route'].models[1].contextWindow, 400000)
})

test('an unreachable endpoint logs a warning and leaves the profile alone', async () => {
  const stub = stubFetch(undefined, { error: new Error('connect ECONNREFUSED') })
  const { ctx, state, logs } = createHarness()
  try {
    apply(ctx, { startupDelayMs: 0, debounceMs: 0, logging: true })
    await settle()
  } finally {
    stub.restore()
  }
  assert.equal(state.writes.length, 0)
  const warning = logs.find((entry) => entry.level === 'warn')
  assert.ok(warning)
  assert.match(warning.message, /ECONNREFUSED/)
})

test('a rejected credential is reported as an HTTP status', async () => {
  const stub = stubFetch(undefined, { status: 401 })
  const { ctx, state, logs } = createHarness()
  try {
    apply(ctx, { startupDelayMs: 0, debounceMs: 0, logging: true })
    await settle()
  } finally {
    stub.restore()
  }
  assert.equal(state.writes.length, 0)
  assert.match(logs.find((entry) => entry.level === 'warn').message, /401.*API key/)
})

test('a stale revision is refused without throwing out of the pass', async () => {
  const stub = stubFetch(listing)
  const { ctx, state, logs } = createHarness({ rejectWrite: true })
  try {
    apply(ctx, { startupDelayMs: 0, debounceMs: 0, logging: true })
    await settle()
  } finally {
    stub.restore()
  }
  assert.equal(state.writes.length, 1)
  assert.match(logs.find((entry) => entry.level === 'warn').message, /revision conflict/)
  assert.equal(logs.filter((entry) => entry.level === 'error').length, 0)
})

test('an inherited-only layer is left to the bundle that declares it', async () => {
  const stub = stubFetch(listing)
  const { ctx, state } = createHarness({ noUserLayer: true })
  try {
    apply(ctx, { startupDelayMs: 0, debounceMs: 0, logging: true })
    await settle()
  } finally {
    stub.restore()
  }
  assert.equal(stub.calls.length, 0)
  assert.equal(state.writes.length, 0)
})

test('a saved provider profile triggers a pass', async () => {
  const stub = stubFetch(listing)
  const { ctx, state, listeners } = createHarness()
  try {
    apply(ctx, { startupDelayMs: 3600000, debounceMs: 0 })
    // The startup pass never runs; only the settings event can act.
    assert.equal(stub.calls.length, 0)
    for (const handler of listeners.get('settings/document-updated') ?? []) {
      handler('some-other-entry', 1)
    }
    await settle()
    assert.equal(stub.calls.length, 0, 'an unrelated namespace is ignored')
    for (const handler of listeners.get('settings/document-updated') ?? []) {
      handler('llm-pi-ai', 2)
    }
    await settle()
  } finally {
    stub.restore()
  }
  assert.equal(stub.calls.length, 1)
  assert.equal(state.writes.length, 1)
})

test('enabled: false disables the automatic pass', async () => {
  const stub = stubFetch(listing)
  const { ctx, state, listeners } = createHarness()
  try {
    apply(ctx, { enabled: false })
    for (const handler of listeners.get('settings/document-updated') ?? []) handler('llm-pi-ai', 2)
    await settle()
  } finally {
    stub.restore()
  }
  assert.equal(stub.calls.length, 0)
  assert.equal(state.writes.length, 0)
})

test('settings saved through the Host route apply live, including re-enabling', async () => {
  const home = await mkdtemp(join(tmpdir(), 'mcd-live-'))
  const stub = stubFetch(listing)
  const routes = new Map()
  const { ctx, state, listeners } = createHarness({ homePath: home, routes })
  const save = async (change) => {
    const route = routes.get('/api/model-capability-detector/settings')
    const read = await (await route.fetch(new Request('https://local.test/s'))).json()
    const response = await route.fetch(new Request('https://local.test/s', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-model-capability-detector': '1' },
      body: JSON.stringify({ revision: read.revision, ...change }),
    }))
    return { status: response.status, body: await response.json() }
  }
  const fire = async () => {
    for (const handler of listeners.get('settings/document-updated') ?? []) handler('llm-pi-ai', 2)
    await settle()
  }
  try {
    apply(ctx, { startupDelayMs: 3600000, debounceMs: 0, catalogFallback: false })
    assert.equal((await save({ set: { enabled: false } })).status, 200)
    await fire()
    assert.equal(stub.calls.length, 0, 'disabled from the GUI: no request')
    assert.equal((await save({ unset: ['enabled'] })).status, 200)
    await settle()
    assert.equal(stub.calls.length, 1, 'enabling again looks at the saved providers at once')
    assert.equal(state.writes.length, 1)
  } finally { stub.restore(); await rm(home, { recursive: true, force: true }) }
})

test('the echo of our own write does not schedule another request', async () => {
  const stub = stubFetch(listing)
  const { ctx, state, listeners } = createHarness()
  try {
    apply(ctx, { startupDelayMs: 0, debounceMs: 0, logging: true })
    await settle()
    assert.equal(stub.calls.length, 1)
    // The settings service announces the write this plugin just made.
    for (const handler of listeners.get('settings/document-updated') ?? []) handler('llm-pi-ai', 3)
    await settle()
  } finally {
    stub.restore()
  }
  assert.equal(stub.calls.length, 1, 'writing our own result does not re-probe')
  assert.equal(state.writes.length, 1)
})

test('the documented defaults are the ones the row inherits', () => {
  assert.equal(DEFAULT_CONFIG.settingsNs, 'llm-pi-ai')
  assert.equal(DEFAULT_CONFIG.enabled, true)
  assert.equal(DEFAULT_CONFIG.overwrite, false)
  assert.equal(DEFAULT_CONFIG.dryRun, false)
})

test('a pass started inside an HMR transaction still writes', async () => {
  const stub = stubFetch(listing)
  const { ctx, state, logs, executing } = createHarness({ withHmr: true })
  try {
    // The Loader activates a plugin and publishes config reloads inside
    // `hmr.runExclusive`; the plugin must not inherit that scope for its write.
    await executing.run(true, async () => {
      apply(ctx, { startupDelayMs: 0, debounceMs: 0, logging: true })
      await settle()
    })
  } finally {
    stub.restore()
  }
  assert.equal(state.writes.length, 1, 'the write is admitted outside the transaction')
  assert.equal(state.providers['example-route'].models[0].contextWindow, 200000)
  assert.equal(
    logs.filter((entry) => entry.level === 'warn').length,
    0,
    'no nested-transaction refusal is reported',
  )
})

test('a transaction-free profile writes without the HMR service', async () => {
  const stub = stubFetch(listing)
  const { ctx, state } = createHarness()
  try {
    apply(ctx, { startupDelayMs: 0, debounceMs: 0, logging: true })
    await settle()
  } finally {
    stub.restore()
  }
  assert.equal(state.writes.length, 1)
})


test('default logging is silent for successful and failed passes', async () => {
  assert.equal(DEFAULT_CONFIG.logging, false)
  assert.equal(DEFAULT_CONFIG.logFile, '')
  for (const options of [{}, { error: new Error('api_key=private') }]) {
    const { ctx, logs, cleanups } = createHarness()
    const stub = stubFetch(listing, options)
    try {
      apply(ctx, { startupDelayMs: 0, debounceMs: 0 })
      await settle()
      assert.deepEqual(logs, [])
    } finally { cleanups.forEach((fn) => fn()); stub.restore() }
  }
})

test('fetch models collects reasoning metadata and reuses it on save without another listing request', async () => {
  const llm = { discoverModels: async () => { throw new Error('native custom request must be replaced') }, listConfigurableProviders: () => [] }
  const { ctx, state, listeners, cleanups } = createHarness({ llm })
  const stub = stubFetch(listing)
  try {
    apply(ctx, { startupDelayMs: 3600000, debounceMs: 0, catalogFallback: false })
    const models = await llm.discoverModels('llm-pi-ai', {
      provider: 'example-route', baseURL: 'https://gateway.test/v1', api: 'openai-responses',
    })
    assert.equal(stub.calls.length, 1)
    assert.equal(state.writes.length, 0, 'fetching a draft must not persist it')
    assert.equal(models[0].contextWindow, 200000)
    assert.deepEqual(models[0].inputModalities, ['text', 'image'])
    assert.equal(models[0].reasoningEfforts, undefined, 'core discovery schema does not carry reasoning')
    state.providers['example-route'].models = models.map(({ id, contextWindow, maxTokens, inputModalities }) => ({
      id, contextWindow, maxTokens, input: inputModalities,
    }))
    state.revision++
    for (const fn of listeners.get('settings/document-updated')) fn('llm-pi-ai', state.revision)
    await settle()
    assert.equal(stub.calls.length, 1, 'saved endpoint and credential match the discovery cache')
    assert.deepEqual(state.providers['example-route'].models[0].reasoningEfforts, {
      off: 'none', low: 'low', medium: 'medium', high: 'high',
    })
  } finally { cleanups.forEach((fn) => fn()); stub.restore() }
})

test('discoveryTrigger false leaves the native discovery method intact', () => {
  const original = async () => []
  const llm = { discoverModels: original, listConfigurableProviders: () => [] }
  const { ctx, cleanups } = createHarness({ llm })
  apply(ctx, { discoveryTrigger: false })
  assert.equal(llm.discoverModels, original)
  cleanups.forEach((fn) => fn())
})

test('unloading during a pending listing aborts the request and prevents writes', async () => {
  let finish
  let requestSignal
  const original = globalThis.fetch
  const { ctx, state, cleanups } = createHarness()
  globalThis.fetch = async (_url, init) => {
    requestSignal = init.signal
    return new Promise((resolve) => { finish = () => resolve(new Response(JSON.stringify(listing))) })
  }
  try {
    apply(ctx, { startupDelayMs: 0, debounceMs: 0 })
    await settle()
    assert.equal(typeof finish, 'function')
    cleanups.forEach((fn) => fn())
    assert.equal(requestSignal.aborted, true)
    finish()
    await settle()
    assert.equal(state.writes.length, 0)
  } finally { globalThis.fetch = original }
})

test('unloading before loader settlement prevents a late startup pass', async () => {
  let finish
  const loader = { await: () => new Promise((resolve) => { finish = resolve }) }
  const { ctx, state, cleanups } = createHarness({ loader })
  // Cordis 4.2 rejects direct access to services outside the plugin injection list.
  Object.defineProperty(ctx, 'root', { get() { throw new Error('cannot get property root without inject') } })
  const stub = stubFetch(listing)
  try {
    apply(ctx, { startupDelayMs: 0 })
    cleanups.forEach((fn) => fn())
    finish()
    await settle()
    assert.equal(stub.calls.length, 0)
    assert.equal(state.writes.length, 0)
  } finally { stub.restore() }
})

test('a concurrent user edit is reread before writing model arrays', async () => {
  const { ctx, state, cleanups } = createHarness()
  const original = globalThis.fetch
  let release
  let calls = 0
  globalThis.fetch = async () => {
    calls++
    if (calls === 1) await new Promise((resolve) => { release = resolve })
    return new Response(JSON.stringify(listing))
  }
  try {
    apply(ctx, { startupDelayMs: 0, debounceMs: 0, catalogFallback: false })
    await settle()
    state.providers['example-route'].models[0].contextWindow = 999
    state.revision++
    release()
    await settle()
    assert.equal(state.writes.length, 1)
    assert.equal(state.writes[0].revision, 2)
    assert.equal(state.providers['example-route'].models[0].contextWindow, 999)
  } finally { cleanups.forEach((fn) => fn()); globalThis.fetch = original }
})

test('an explicitly configured missing credential is not sent as an unauthenticated probe', async () => {
  const { ctx, state, cleanups } = createHarness()
  ctx.credentials.resolve = async () => undefined
  const stub = stubFetch(listing)
  try {
    apply(ctx, { startupDelayMs: 0, catalogFallback: false })
    await settle()
    assert.equal(stub.calls.length, 0)
    assert.equal(state.writes.length, 0)
  } finally { cleanups.forEach((fn) => fn()); stub.restore() }
})


test('editing an endpoint does not forward saved credentials or headers to the new endpoint', async () => {
  const llm = { discoverModels: async () => [], listConfigurableProviders: () => [] }
  const { ctx, state, cleanups } = createHarness({ llm })
  state.providers['example-route'].headers = { Authorization: 'Bearer saved-secret', 'x-tenant-secret': 'private' }
  let resolved = 0
  ctx.credentials.resolve = async () => { resolved++; return { value: 'saved-key' } }
  const stub = stubFetch(listing)
  try {
    apply(ctx, { startupDelayMs: 3600000, catalogFallback: false })
    await llm.discoverModels('llm-pi-ai', { provider: 'example-route', baseURL: 'https://different.test/v1', api: 'openai-responses' })
    assert.equal(resolved, 0)
    assert.equal(stub.calls[0].headers.has('authorization'), false)
    assert.equal(stub.calls[0].headers.has('x-tenant-secret'), false)
    await llm.discoverModels('llm-pi-ai', { provider: 'example-route', baseURL: 'https://gateway.test/v1', api: 'openai-responses', apiKey: 'typed-key' })
    assert.equal(stub.calls[1].headers.get('authorization'), 'Bearer typed-key')
    assert.equal(resolved, 0)
    assert.equal(state.providers['example-route'].headers.Authorization, 'Bearer saved-secret')
  } finally { cleanups.forEach((fn) => fn()); stub.restore() }
})


test('an explicit model refresh invalidates a previously inspected unchanged configuration', async () => {
  const llm = { discoverModels: async () => [], listConfigurableProviders: () => [] }
  const { ctx, state, listeners, cleanups } = createHarness({ llm })
  const original = globalThis.fetch
  let discloseReasoning = false
  globalThis.fetch = async () => new Response(JSON.stringify({ data: [{
    id: 'alpha', context_length: 200000, max_output_tokens: 32000, input: ['text'],
    ...(discloseReasoning ? { reasoning_efforts: ['low', 'high'] } : {}),
  }] }))
  try {
    apply(ctx, { startupDelayMs: 0, debounceMs: 0, catalogFallback: false })
    await settle()
    assert.equal(state.writes.length, 1)
    discloseReasoning = true
    await llm.discoverModels('llm-pi-ai', { provider: 'example-route', baseURL: 'https://gateway.test/v1', api: 'openai-responses' })
    assert.equal(state.writes.length, 1, 'discovery only updates its in-memory metadata')
    state.revision++
    for (const fn of listeners.get('settings/document-updated')) fn('llm-pi-ai', state.revision)
    await settle()
    assert.equal(state.writes.length, 2)
    assert.deepEqual(state.providers['example-route'].models[0].reasoningEfforts, { low: 'low', high: 'high' })
  } finally { cleanups.forEach((fn) => fn()); globalThis.fetch = original }
})

const DETECTOR = '/api/model-capability-detector/detector'
const call = (routes, input) => {
  const route = routes.get(DETECTOR)
  return route.fetch(new Request('https://local.test/d', input === undefined ? {} : {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-model-capability-detector': '1' }, body: JSON.stringify(input),
  }))
}

test('canonical metadata is a local fallback for unknown IDs, scoped by channel and endpoint', async () => {
  const routes = new Map()
  const llm = { discoverModels: async () => [], listConfigurableProviders: () => [] }
  const ids = ['deployment', 'manual', 'identity', 'deployment:free']
  const profile = { baseURL: 'https://gateway.test/v1', models: ids.map((id) => ({ id })) }
  const { ctx, state, cleanups } = createHarness({ routes, llm, providers: { r: profile } })
  const stub = stubFetch({ data: ids.map((id) => ({ id, canonical_slug: 'deepseek-v4.1-flash-1017' })) })
  try {
    apply(ctx, { startupDelayMs: 3600000, modelAliases: { manual: 'unknown-manual-id' }, routeModelAliases: { r: { identity: 'identity' } } })
    const draft = await llm.discoverModels('llm-pi-ai', { provider: 'r', baseURL: profile.baseURL })
    assert.deepEqual(draft.map((m) => m.id), ids)
    assert.deepEqual(draft.map((m) => m.contextWindow), [1048576, undefined, undefined, undefined])
    assert.equal(state.writes.length, 0)
    await call(routes, { action: 'rescan' })
    const saved = state.providers.r.models[0]
    assert.equal(saved.id, 'deployment')
    assert.equal(saved.maxTokens, 393216)
    assert.equal(saved.canonicalId, undefined)
    const lookup = async (route) => (await call(routes, { action: 'lookup', route, model: 'deployment' })).json()
    assert.equal((await lookup('r')).aliased, true)
    assert.equal((await lookup()).status, 'unknown')
    state.providers.r.baseURL = 'https://other.test/v1'
    assert.equal((await lookup('r')).status, 'unknown')
    assert.equal(stub.calls.length, 2)
  } finally { cleanups.forEach((fn) => fn()); stub.restore() }
})

test('manual detection refreshes a fresh directory when a new model is missing', async () => {
  const home = await mkdtemp(join(tmpdir(), 'mcd-refresh-'))
  const routes = new Map()
  const { ctx, state, cleanups } = createHarness({ homePath: home, routes })
  const original = globalThis.fetch
  let downloads = 0
  globalThis.fetch = async (url) => {
    if (url === 'https://gateway.test/v1/models') return Response.json({ data: [{ id: 'alpha' }] })
    assert.equal(url, 'https://models.dev/api.json')
    const id = ++downloads === 1 ? 'older' : 'alpha'
    return Response.json({ mirror: { models: { [id]: { id, limit: { context: 90000 } } } } })
  }
  try {
    apply(ctx, { startupDelayMs: 3600000, catalogNumericStrategy: 'minimum' })
    for (let i = 0; i < 2; i++) assert.equal((await (await call(routes, { action: 'lookup', model: 'alpha' })).json()).status, 'unknown')
    assert.equal(downloads, 1)
    await call(routes, { action: 'rescan' })
    assert.equal(downloads, 2)
    assert.equal(state.providers['example-route'].models[0].contextWindow, 90000)
  } finally {
    cleanups.forEach((fn) => fn()); globalThis.fetch = original
    await rm(home, { recursive: true, force: true })
  }
})

test('rescan distinguishes write refusal and channel failures; preview cannot probe', async () => {
  for (const mode of ['refused', 'partial', 'preview']) {
    const routes = new Map()
    const { ctx, cleanups } = createHarness({ routes, rejectWrite: mode === 'refused' })
    const stub = stubFetch(listing, mode === 'partial' ? { status: 503 } : {})
    try {
      apply(ctx, { startupDelayMs: 3600000, catalogFallback: false, dryRun: mode === 'preview', probeEnabled: true })
      if (mode === 'preview') {
        const response = await call(routes, { action: 'probe', route: 'example-route', model: 'alpha' })
        assert.equal((await response.json()).reason, 'dry-run')
        assert.equal(stub.calls.length, 0)
      } else {
        const result = await (await call(routes, { action: 'rescan' })).json()
        assert.deepEqual(result, mode === 'refused' ? { ok: false, reason: 'refused' } : { ok: true, partial: true })
      }
    } finally { cleanups.forEach((fn) => fn()); stub.restore() }
  }
})

test('stale reports cannot bill a changed route or apply old reasoning proposals', async () => {
  const routes = new Map()
  const { ctx, state, cleanups } = createHarness({ routes })
  const stub = stubFetch(listing)
  try {
    apply(ctx, { startupDelayMs: 3600000, probeEnabled: true })
    const revision = state.revision++
    for (const action of ['apply-reasoning', 'probe']) {
      const response = await call(routes, { action, route: 'example-route', model: 'alpha', revision, preset: 'toggle' })
      assert.equal(response.status, 409)
      assert.equal((await response.json()).reason, 'settings-changed')
    }
    assert.equal(stub.calls.length, 0)
    assert.equal(state.writes.length, 0)
  } finally { cleanups.forEach((fn) => fn()); stub.restore() }
})

test('local overview reads configured values without resolving missing fields or calling public sources', async () => {
  const routes = new Map()
  const { ctx, state, cleanups } = createHarness({ routes })
  const stub = stubFetch(listing)
  try {
    apply(ctx, { startupDelayMs: 3600000 })
    const response = await routes.get(DETECTOR).fetch(new Request('https://local.test/d?view=local'))
    const report = await response.json()
    assert.equal(report.localOnly, true)
    assert.equal(report.settingsNs, 'llm-pi-ai')
    assert.equal(report.revision, state.revision)
    const [alpha, beta] = report.routes[0].models
    assert.equal(alpha.fields.contextWindow.reason, 'not-checked')
    assert.equal(beta.fields.contextWindow.value, 1234)
    assert.equal(beta.fields.contextWindow.state, 'set')
    assert.equal(stub.calls.length, 0)
    assert.equal(state.writes.length, 0)
  } finally { cleanups.forEach((fn) => fn()); stub.restore() }
})

test('the detection report names source and reason per field and never exposes the endpoint', async () => {
  const routes = new Map()
  const { ctx } = createHarness({ routes })
  apply(ctx, { startupDelayMs: 3600000, catalogFallback: false })
  const response = await call(routes)
  const text = await response.text()
  assert.equal(text.includes('gateway.test'), false, 'no address in the report')
  assert.equal(text.includes('TEST_API_KEY'), false)
  const report = JSON.parse(text)
  assert.equal(report.ok, true)
  const models = report.routes[0].models
  assert.deepEqual(models[0].fields.contextWindow, { state: 'empty', reason: 'catalog-disabled' })
  assert.deepEqual(models[1].fields.contextWindow, { state: 'set', value: 1234, tier: 'manual' })
})

test('look-up resolves a pinned model, honours aliases and rejects bad input', async () => {
  const routes = new Map()
  const { ctx } = createHarness({ routes })
  apply(ctx, { startupDelayMs: 3600000, catalogFallback: false, modelAliases: { 'my-gw': 'deepseek-v4.1-flash-1017' } })
  const pinned = await (await call(routes, { action: 'lookup', model: 'deepseek-v4.1-flash-1017' })).json()
  assert.equal(pinned.status, 'resolved')
  assert.equal(pinned.fields.contextWindow.value, 1048576)
  assert.equal(pinned.fields.contextWindow.tier, 'official')
  const aliased = await (await call(routes, { action: 'lookup', model: 'my-gw' })).json()
  assert.equal(aliased.aliased, true)
  assert.equal(aliased.fields.maxTokens.value, 393216)
  const missing = await (await call(routes, { action: 'lookup', model: 'no-such-model' })).json()
  assert.equal(missing.fields.contextWindow.state, 'empty')
  assert.equal((await call(routes, { action: 'lookup', model: '' })).status, 400)
  assert.equal((await call(routes, { action: 'nope' })).status, 400)
})

function deferred() {
  let resolve
  const promise = new Promise((done) => { resolve = done })
  return { promise, resolve }
}

async function saveDetectorSettings(routes, set) {
  const settings = routes.get('/api/model-capability-detector/settings')
  const url = 'https://local.test/s'
  const { revision } = await (await settings.fetch(new Request(url))).json()
  const saved = await settings.fetch(new Request(url, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-model-capability-detector': '1' },
    body: JSON.stringify({ revision, set }),
  }))
  assert.equal(saved.status, 200)
}

test('disabling and re-enabling retires a pending listing even if fetch ignores abort', { timeout: 5000 }, async () => {
  const home = await mkdtemp(join(tmpdir(), 'mcd-generation-listing-'))
  const routes = new Map()
  const { ctx, state, cleanups } = createHarness({ homePath: home, routes })
  const oldRequest = deferred()
  const oldReply = deferred()
  const original = globalThis.fetch
  let calls = 0
  globalThis.fetch = async (_url, { signal }) => {
    if (++calls === 1) {
      oldRequest.resolve(signal)
      return oldReply.promise
    }
    return Response.json({ data: [{ id: 'alpha', context_length: 42 }] })
  }
  try {
    apply(ctx, { startupDelayMs: 3600000, debounceMs: 60000, catalogFallback: false })
    const stale = call(routes, { action: 'rescan' })
    const signal = await oldRequest.promise
    await saveDetectorSettings(routes, { enabled: false })
    assert.equal(signal.aborted, true)
    assert.deepEqual(await (await stale).json(), { ok: false, reason: 'disabled' })
    assert.equal(state.writes.length, 0)
    await saveDetectorSettings(routes, { enabled: true })
    assert.equal((await (await call(routes, { action: 'rescan' })).json()).ok, true)
    assert.equal(state.providers['example-route'].models[0].contextWindow, 42)
    oldReply.resolve(Response.json(listing))
    await settle()
    assert.equal(state.writes.length, 1)
    assert.equal(calls, 2)
  } finally {
    oldReply.resolve(Response.json(listing))
    cleanups.forEach((fn) => fn())
    globalThis.fetch = original
    await rm(home, { recursive: true, force: true })
  }
})

test('a late Host write acknowledgement does not publish a receipt after disabling', { timeout: 5000 }, async () => {
  const home = await mkdtemp(join(tmpdir(), 'mcd-generation-receipt-'))
  const routes = new Map()
  const { ctx, state, logs, cleanups } = createHarness({ homePath: home, routes })
  const admitted = deferred()
  const acknowledge = deferred()
  const update = ctx.settings.update
  ctx.settings.update = async (...args) => {
    await update(...args)
    admitted.resolve()
    await acknowledge.promise
  }
  const stub = stubFetch(listing)
  try {
    apply(ctx, { startupDelayMs: 3600000, debounceMs: 0, catalogFallback: false, logging: true })
    const scan = call(routes, { action: 'rescan' })
    await admitted.promise
    assert.equal(state.writes.length, 1, 'the Host already accepted the profile write')
    await saveDetectorSettings(routes, { enabled: false })
    acknowledge.resolve()
    assert.deepEqual(await (await scan).json(), { ok: false, reason: 'disabled' })
    await assert.rejects(readFile(join(home, 'cache', 'model-capability-detector', 'provenance.json')), { code: 'ENOENT' })
    assert.equal(logs.some(({ message }) => message.includes('detected capabilities')), false)
    assert.equal(state.writes.length, 1)
  } finally {
    acknowledge.resolve()
    cleanups.forEach((fn) => fn())
    stub.restore()
    await rm(home, { recursive: true, force: true })
  }
})

test('a retired catalog reply cannot surface in the new generation or clear its shared pending load', { timeout: 5000 }, async () => {
  const home = await mkdtemp(join(tmpdir(), 'mcd-generation-catalog-'))
  const routes = new Map()
  const { ctx, cleanups } = createHarness({ homePath: home, routes })
  const oldRequest = deferred()
  const newRequest = deferred()
  const oldReply = deferred()
  const newReply = deferred()
  const original = globalThis.fetch
  const urls = []
  const catalog = (context) => Response.json({ mirror: { models: { alpha: { id: 'alpha', limit: { context } } } } })
  globalThis.fetch = async (url, { signal }) => {
    urls.push(url)
    if (url === 'https://old.test/catalog') { oldRequest.resolve(signal); return oldReply.promise }
    assert.equal(url, 'https://new.test/catalog')
    newRequest.resolve(signal)
    return newReply.promise
  }
  const lookup = () => call(routes, { action: 'lookup', model: 'alpha' })
  try {
    apply(ctx, { startupDelayMs: 3600000, debounceMs: 60000, catalogNumericStrategy: 'minimum', catalogUrl: 'https://old.test/catalog' })
    const stale = lookup()
    const signal = await oldRequest.promise
    await saveDetectorSettings(routes, { catalogUrl: 'https://new.test/catalog' })
    assert.equal(signal.aborted, true)
    assert.deepEqual(await (await stale).json(), { ok: false, reason: 'settings-changed' })
    const fresh = lookup()
    await newRequest.promise
    oldReply.resolve(catalog(1000))
    await settle()
    const shared = lookup()
    newReply.resolve(catalog(2000))
    for (const result of await Promise.all([fresh, shared, lookup()])) {
      assert.equal((await result.json()).fields.contextWindow.value, 2000)
    }
    assert.deepEqual(urls, ['https://old.test/catalog', 'https://new.test/catalog'])
  } finally {
    oldReply.resolve(catalog(1000))
    newReply.resolve(catalog(2000))
    cleanups.forEach((fn) => fn())
    globalThis.fetch = original
    await rm(home, { recursive: true, force: true })
  }
})

test('manual rescan bypasses a stale discovery listing and fills newly available limits', async () => {
  const routes = new Map()
  const llm = { discoverModels: async () => [], listConfigurableProviders: () => [] }
  const { ctx, state, cleanups } = createHarness({ routes, llm })
  const body = { data: [{ id: 'alpha' }] }
  const stub = stubFetch(body)
  try {
    apply(ctx, { startupDelayMs: 3600000, debounceMs: 0, catalogFallback: false })
    await llm.discoverModels('llm-pi-ai', {
      provider: 'example-route', baseURL: 'https://gateway.test/v1', api: 'openai-responses',
    })
    body.data = listing.data
    await call(routes, { action: 'rescan' })
    assert.equal(stub.calls.length, 2)
    assert.equal(state.providers['example-route'].models[0].contextWindow, 200000)
  } finally { cleanups.forEach((fn) => fn()); stub.restore() }
})

test('rescan runs a pass on demand and reports a disabled plugin', async () => {
  const stub = stubFetch(listing)
  const routes = new Map()
  const { ctx, state } = createHarness({ routes })
  try {
    apply(ctx, { startupDelayMs: 3600000, debounceMs: 0, catalogFallback: false })
    assert.equal((await (await call(routes, { action: 'rescan' })).json()).ok, true)
    assert.equal(state.writes.length, 1)
    await call(routes, { action: 'rescan' })
    assert.equal(state.writes.length, 1, 'a second pass with nothing new writes nothing')
  } finally { stub.restore() }
  const disabled = new Map()
  apply(createHarness({ routes: disabled }).ctx, { enabled: false })
  assert.deepEqual(await (await call(disabled, { action: 'rescan' })).json(), { ok: false, reason: 'disabled' })
})

test('a value the plugin wrote from a weak source is upgraded; one you typed is not', async () => {
  const home = await mkdtemp(join(tmpdir(), 'mcd-upgrade-'))
  const stub = stubFetch(listing)
  const receipt = (value) => ({ value, endpoint: endpointScope(chatRoute([], 'openai-responses')), source: { kind: 'api-hint' }, at: new Date().toISOString() })
  try {
    await mkdir(join(home, 'cache', 'model-capability-detector'), { recursive: true })
    await writeFile(join(home, 'cache', 'model-capability-detector', 'provenance.json'), JSON.stringify({
      version: 1, receipts: { [provenanceKey('example-route', 'alpha', 'contextWindow')]: receipt(1000) },
    }))
    const providers = { 'example-route': { baseURL: 'https://gateway.test/v1', api: 'openai-responses', apiKeyEnv: 'TEST_API_KEY', models: [
      { id: 'alpha', contextWindow: 1000 }, // written by the plugin earlier
      { id: 'beta', contextWindow: 1000 }, // typed by the user: no receipt
    ] } }
    const { ctx, state } = createHarness({ homePath: home, providers })
    apply(ctx, { startupDelayMs: 0, debounceMs: 0, catalogFallback: false })
    await settle()
    const [alpha, beta] = state.providers['example-route'].models
    assert.equal(alpha.contextWindow, 200000, 'channel API replaces the weaker hint-based value')
    assert.equal(beta.contextWindow, 1000, 'a hand-typed value is left alone')
  } finally { stub.restore(); await rm(home, { recursive: true, force: true }) }
})

test('one listing per matching connection fills distinct models in a pass', async () => {
  const stub = stubFetch(listing)
  try {
    const providers = {
      first: chatRoute([{ id: 'alpha' }]),
      second: chatRoute([{ id: 'beta' }]),
      other: { ...chatRoute([{ id: 'alpha' }]), headers: { 'X-Group': 'other' } },
    }
    const routes = new Map()
    const { ctx, state, cleanups } = createHarness({ routes, providers })
    apply(ctx, { startupDelayMs: 3600000, debounceMs: 0, catalogFallback: false })
    try {
      assert.equal((await (await call(routes, { action: 'rescan' })).json()).ok, true)
    } finally { cleanups.forEach((fn) => fn()) }
    assert.equal(stub.calls.length, 2)
    assert.equal(state.providers.first.models[0].contextWindow, 200000)
    assert.equal(state.providers.second.models[0].contextWindow, 400000)
    assert.equal(state.providers.other.models[0].contextWindow, 200000)
  } finally { stub.restore() }
})

test('old endpoint, changed protocol and legacy receipts protect existing values but allow filling blanks', async () => {
  const home = await mkdtemp(join(tmpdir(), 'mcd-scope-'))
  const stub = stubFetch(listing)
  try {
    const directory = join(home, 'cache', 'model-capability-detector')
    await mkdir(directory, { recursive: true })
    const receipts = {}
    const providers = {}
    for (const [route, endpoint] of Object.entries({
      legacy: undefined,
      moved: endpointScope({ baseURL: 'https://other.test/v1' }),
      changed: endpointScope(chatRoute([], 'openai-responses')),
    })) {
      receipts[provenanceKey(route, 'alpha', 'contextWindow')] = { value: 64000, endpoint, source: { kind: 'api-hint' } }
      providers[route] = chatRoute([{ id: 'alpha', contextWindow: 64000 }])
    }
    await writeFile(join(directory, 'provenance.json'), JSON.stringify({ version: 1, receipts }))
    const routes = new Map()
    const { ctx, state, cleanups } = createHarness({ routes, homePath: home, providers })
    apply(ctx, { startupDelayMs: 3600000, debounceMs: 0, catalogFallback: false })
    try {
      assert.equal((await (await call(routes, { action: 'rescan' })).json()).ok, true)
    } finally { cleanups.forEach((fn) => fn()) }
    for (const { models } of Object.values(state.providers)) {
      assert.equal(models[0].contextWindow, 64000)
      assert.equal(models[0].maxTokens, 32000)
    }
  } finally { stub.restore(); await rm(home, { recursive: true, force: true }) }
})

test('turning upgrades off leaves earlier values alone', async () => {
  const home = await mkdtemp(join(tmpdir(), 'mcd-noupgrade-'))
  const stub = stubFetch(listing)
  try {
    await mkdir(join(home, 'cache', 'model-capability-detector'), { recursive: true })
    await writeFile(join(home, 'cache', 'model-capability-detector', 'provenance.json'), JSON.stringify({
      version: 1, receipts: { [provenanceKey('example-route', 'alpha', 'contextWindow')]: { value: 1000, endpoint: endpointScope(chatRoute([], 'openai-responses')), source: { kind: 'api-hint' }, at: new Date().toISOString() } },
    }))
    const providers = { 'example-route': { baseURL: 'https://gateway.test/v1', api: 'openai-responses', apiKeyEnv: 'TEST_API_KEY', models: [{ id: 'alpha', contextWindow: 1000 }] } }
    const { ctx, state } = createHarness({ homePath: home, providers })
    apply(ctx, { startupDelayMs: 0, debounceMs: 0, catalogFallback: false, upgradeWritten: false })
    await settle()
    assert.equal(state.providers['example-route'].models[0].contextWindow, 1000)
  } finally { stub.restore(); await rm(home, { recursive: true, force: true }) }
})

const chatRoute = (models, api = 'openai-completions') => ({ baseURL: 'https://gateway.test/v1', api, apiKeyEnv: 'TEST_API_KEY', models })

test('apply-reasoning writes a chosen preset onto a blank row and records it as the user’s choice', async () => {
  const home = await mkdtemp(join(tmpdir(), 'mcd-apply-'))
  const routes = new Map()
  const providers = { r: chatRoute([{ id: 'a' }, { id: 'b' }, { id: 'c', reasoningEfforts: false }]) }
  const { ctx, state } = createHarness({ homePath: home, providers, routes })
  try {
    apply(ctx, { startupDelayMs: 3600000, catalogFallback: false })
    const done = await call(routes, { action: 'apply-reasoning', route: 'r', model: 'a', preset: 'deepseek' })
    assert.equal(done.status, 200)
    assert.deepEqual(state.providers.r.models[0].reasoningEfforts, { off: null, low: 'low', high: 'high', max: 'max' })
    assert.equal(state.providers.r.models[1].reasoningEfforts, undefined, 'other rows are untouched')
    assert.equal(state.providers.r.baseURL, 'https://gateway.test/v1')
    const receipts = JSON.parse(await readFile(join(home, 'cache', 'model-capability-detector', 'provenance.json'), 'utf8')).receipts
    assert.equal(receipts[provenanceKey('r', 'a', 'reasoningEfforts')].source.kind, 'manual')

    const refuse = async (input, status, reason) => {
      const response = await call(routes, { action: 'apply-reasoning', route: 'r', ...input })
      assert.equal(response.status, status, JSON.stringify(input))
      assert.equal((await response.json()).reason, reason, JSON.stringify(input))
    }
    await refuse({ model: 'a', preset: 'openai' }, 409, 'already-set')
    await refuse({ model: 'c', preset: 'openai' }, 409, 'already-set') // an explicit false is a decision too
    await refuse({ model: 'b', preset: 'nope' }, 400, 'unknown-preset')
    await refuse({ model: 'b', preset: 5 }, 400, 'unknown-preset')
    await refuse({ model: 'zzz', preset: 'openai' }, 404, 'not-found')
    await refuse({ route: 'nope', model: 'b', preset: 'openai' }, 404, 'not-found')
    await refuse({ route: '__proto__', model: 'b', preset: 'openai' }, 404, 'not-found')
    await refuse({ model: 'b' }, 400, 'invalid-request')
    await refuse({ model: 'b', efforts: { low: null } }, 400, 'invalid-request')
    await refuse({ model: 'b', efforts: { turbo: 'x' } }, 400, 'invalid-request')
    await refuse({ route: 5, model: 'b', preset: 'openai' }, 400, 'invalid-request')
    assert.equal(state.writes.length, 1, 'refusals write nothing')

    const custom = await call(routes, { action: 'apply-reasoning', route: 'r', model: 'b', efforts: { high: 'high', off: null } })
    assert.equal(custom.status, 200)
    assert.deepEqual(state.providers.r.models[1].reasoningEfforts, { off: null, high: 'high' })
  } finally { await rm(home, { recursive: true, force: true }) }
})

test('apply-reasoning and probe stand down for a dry run or a disabled plugin', async () => {
  const providers = { r: chatRoute([{ id: 'a' }]) }
  const dry = new Map()
  const { ctx, state } = createHarness({ providers, routes: dry })
  apply(ctx, { startupDelayMs: 3600000, catalogFallback: false, dryRun: true, probeEnabled: true })
  const dryRun = await call(dry, { action: 'apply-reasoning', route: 'r', model: 'a', preset: 'openai' })
  assert.deepEqual([dryRun.status, (await dryRun.json()).reason], [409, 'dry-run'])
  assert.equal(state.writes.length, 0)
  const off = new Map()
  apply(createHarness({ providers, routes: off }).ctx, { enabled: false, probeEnabled: true })
  for (const input of [{ action: 'apply-reasoning', route: 'r', model: 'a', preset: 'openai' }, { action: 'probe', route: 'r', model: 'a' }]) {
    const response = await call(off, input)
    assert.deepEqual([response.status, (await response.json()).reason], [409, 'disabled'], input.action)
  }
})

test('a probe needs the opt-in, an OpenAI-compatible chat route and a known model, and returns no secrets', async () => {
  const providers = { chat: chatRoute([{ id: 'm' }]), resp: chatRoute([{ id: 'm' }], 'openai-responses') }
  const seen = []
  const original = globalThis.fetch
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body)
    seen.push({ url: String(url), headers: init.headers, body })
    if (body.reasoning_effort !== undefined && body.reasoning_effort !== 'low') return new Response('{}', { status: 400 })
    return Response.json({ usage: { completion_tokens_details: { reasoning_tokens: body.reasoning_effort ? 9 : 0 } } })
  }
  try {
    const closed = new Map()
    apply(createHarness({ providers, routes: closed }).ctx, { startupDelayMs: 3600000, catalogFallback: false })
    const refused = await call(closed, { action: 'probe', route: 'chat', model: 'm' })
    assert.deepEqual([refused.status, (await refused.json()).reason], [403, 'probe-disabled'])
    assert.equal(seen.length, 0, 'no request without the opt-in')

    const routes = new Map()
    apply(createHarness({ providers, routes }).ctx, { startupDelayMs: 3600000, catalogFallback: false, probeEnabled: true })
    const reasonOf = async (input) => { const response = await call(routes, { action: 'probe', ...input }); return [response.status, (await response.json()).reason] }
    assert.deepEqual(await reasonOf({ route: 'resp', model: 'm' }), [400, 'unsupported-api'])
    assert.deepEqual(await reasonOf({ route: 'chat', model: 'zzz' }), [404, 'not-found'])
    assert.deepEqual(await reasonOf({ route: 'nope', model: 'm' }), [404, 'not-found'])
    assert.deepEqual(await reasonOf({ route: '__proto__', model: 'm' }), [404, 'not-found'])
    assert.deepEqual(await reasonOf({ route: 'chat' }), [400, 'invalid-request'])
    assert.equal(seen.length, 0, 'refused before any request')

    const response = await call(routes, { action: 'probe', route: 'chat', model: 'm' })
    const text = await response.text()
    const result = JSON.parse(text)
    assert.equal(response.status, 200)
    assert.equal(result.verdict, 'proposal')
    assert.deepEqual(result.proposal, { off: null, low: 'low' })
    assert.equal(seen[0].headers.get('authorization'), 'Bearer sk-test', 'the credential service supplied the key')
    assert.equal(text.includes('gateway.test') || text.includes('sk-test') || text.includes('TEST_API_KEY'), false)
  } finally { globalThis.fetch = original }
})

test('only one probe runs at a time, and the lock is released afterwards', async () => {
  const providers = { chat: chatRoute([{ id: 'm' }]) }
  const original = globalThis.fetch
  let release
  const gate = new Promise((resolve) => { release = resolve })
  globalThis.fetch = async () => { await gate; return Response.json({}) }
  try {
    const routes = new Map()
    apply(createHarness({ providers, routes }).ctx, { startupDelayMs: 3600000, catalogFallback: false, probeEnabled: true })
    const first = call(routes, { action: 'probe', route: 'chat', model: 'm' })
    await settle()
    const second = await call(routes, { action: 'probe', route: 'chat', model: 'm' })
    assert.deepEqual([second.status, (await second.json()).reason], [409, 'busy'])
    release()
    assert.equal((await first).status, 200)
    const third = await call(routes, { action: 'probe', route: 'chat', model: 'm' })
    assert.equal(third.status, 200, 'the lock was released')
  } finally { release?.(); globalThis.fetch = original }
})

test('the preset setting fills levels only for models the channel says reason, and is off by default', async () => {
  const listingBody = { data: [{ id: 'a', supported_parameters: ['reasoning'], context_length: 1000 }, { id: 'b', context_length: 1000 }] }
  for (const preset of ['openai', 'none']) {
    const home = await mkdtemp(join(tmpdir(), 'mcd-preset-'))
    const stub = stubFetch(listingBody)
    try {
      const { ctx, state } = createHarness({ homePath: home, providers: { r: chatRoute([{ id: 'a' }, { id: 'b' }], 'openai-responses') } })
      apply(ctx, { startupDelayMs: 0, debounceMs: 0, catalogFallback: false, reasoningPreset: preset })
      await settle()
      const [a, b] = state.providers.r.models
      assert.equal(b.reasoningEfforts, undefined, 'no sign that b reasons')
      if (preset === 'none') {
        assert.equal(a.reasoningEfforts, undefined, 'off by default')
      } else {
        assert.deepEqual(a.reasoningEfforts, presetEfforts('openai'))
        const receipts = JSON.parse(await readFile(join(home, 'cache', 'model-capability-detector', 'provenance.json'), 'utf8')).receipts
        assert.equal(receipts[provenanceKey('r', 'a', 'reasoningEfforts')].source.kind, 'preset')
      }
    } finally { stub.restore(); await rm(home, { recursive: true, force: true }) }
  }
})

test('changing the preset through the settings route applies without a rescan', async () => {
  const listingBody = { data: [{ id: 'a', supported_parameters: ['reasoning'], context_length: 1000 }] }
  const home = await mkdtemp(join(tmpdir(), 'mcd-preset-swap-'))
  const stub = stubFetch(listingBody)
  const routes = new Map()
  try {
    const { ctx, state } = createHarness({ homePath: home, routes, providers: { r: chatRoute([{ id: 'a' }], 'openai-responses') } })
    apply(ctx, { startupDelayMs: 0, debounceMs: 0, catalogFallback: false, reasoningPreset: 'toggle' })
    await settle()
    assert.deepEqual(state.providers.r.models[0].reasoningEfforts, presetEfforts('toggle'))

    // Exactly what the settings page posts: the revision it read and the new preset.
    const settings = routes.get('/api/model-capability-detector/settings')
    const read = await (await settings.fetch(new Request('https://local.test/s'))).json()
    const saved = await (await settings.fetch(new Request('https://local.test/s', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-model-capability-detector': '1' },
      body: JSON.stringify({ revision: read.revision, set: { reasoningPreset: 'deepseek' }, unset: [] }),
    }))).json()
    assert.equal(saved.ok, true)
    await settle()
    assert.deepEqual(state.providers.r.models[0].reasoningEfforts, presetEfforts('deepseek'), 'the new preset replaced the old guess')
    const receipts = JSON.parse(await readFile(join(home, 'cache', 'model-capability-detector', 'provenance.json'), 'utf8')).receipts
    assert.equal(receipts[provenanceKey('r', 'a', 'reasoningEfforts')].source.preset, 'deepseek', 'the receipt follows the new preset')
  } finally { stub.restore(); await rm(home, { recursive: true, force: true }) }
})

test('the report and settings routes describe presets by level name only', async () => {
  const routes = new Map()
  apply(createHarness({ routes }).ctx, { startupDelayMs: 3600000, catalogFallback: false, probeEnabled: true, reasoningPreset: 'toggle' })
  const report = await (await call(routes)).json()
  assert.equal(report.probeEnabled, true)
  assert.equal(report.preset, 'toggle')
  assert.equal(report.routes[0].api, 'openai-responses')
  assert.deepEqual(report.presets.deepseek.levels, ['off', 'low', 'high', 'max'])
  assert.equal(JSON.stringify(report.presets).includes('"high":"high"'), false, 'no wire values')
  const settings = routes.get('/api/model-capability-detector/settings')
  const body = await (await settings.fetch(new Request('https://local.test/s'))).json()
  assert.ok(body.presets.openai)
  assert.deepEqual(body.fields.reasoningPreset.values.slice(0, 1), ['none'])
  const unknown = await (await call(routes, { action: 'lookup', model: 'no-such-model' })).json()
  assert.equal(unknown.fields.reasoningEfforts.support, 'unknown')
  const pinned = await (await call(routes, { action: 'lookup', model: 'deepseek-v4.1-flash-1017' })).json()
  assert.equal(pinned.fields.reasoningEfforts.state, 'found')
})
