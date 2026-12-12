import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apply } from '../index.js'
import { toLookup } from '../lib/catalog.js'
import { applyAlias } from '../lib/names.js'
import { mergeDetected } from '../lib/plan.js'
import { validateField } from '../lib/settings.js'
import { resolveTiered } from '../lib/tiers.js'

const aliases = { routeA: { deployment: 'deepseek-v4.1-flash-1017' }, routeB: { deployment: 'unlisted-model' } }

test('scoped aliases override global mappings once, with exact route identity', () => {
  const global = { deployment: 'global-model', 'deepseek-v4.1-flash-1017': 'do-not-chain' }
  assert.equal(applyAlias(global, 'DEPLOYMENT', { route: 'routeA', routeAliases: aliases }), 'deepseek-v4.1-flash-1017')
  assert.equal(applyAlias(global, 'deployment', { route: 'routeB', routeAliases: aliases }), 'unlisted-model')
  assert.equal(applyAlias(global, 'deployment', { route: 'routea', routeAliases: aliases }), 'global-model')
  assert.equal(applyAlias(global, 'deployment'), 'global-model')
})

test('scoped alias validation is bounded and preserves safe own properties', () => {
  assert.deepEqual(validateField('routeModelAliases', aliases), { ok: true, value: aliases })
  for (const input of [[], null, { ' route': { a: 'b' } }, { route: { a: '' } }, { route: { a: 'b', ' A ': 'c' } }]) {
    assert.equal(validateField('routeModelAliases', input).ok, false)
  }
  const special = JSON.parse('{"__proto__":{"__proto__":"model-x"}}')
  const checked = validateField('routeModelAliases', special)
  assert.equal(checked.ok, true)
  assert.equal(Object.hasOwn(checked.value, '__proto__'), true)
  assert.equal(applyAlias({}, '__proto__', { route: '__proto__', routeAliases: checked.value }), 'model-x')
  assert.equal({}.polluted, undefined)
})

test('metadata resolution uses each route alias and keeps the request ID unchanged', () => {
  const providers = { routeA: { models: [{ id: 'deployment' }] }, routeB: { models: [{ id: 'deployment' }] } }
  const result = mergeDetected(providers, new Map(), false, {
    allowedFields: ['contextWindow'], resolve: (id, route) => resolveTiered(toLookup(undefined), undefined, id, { route, routeAliases: aliases }),
  })
  assert.equal(result.providers.routeA.models[0].contextWindow, 1048576)
  assert.equal(result.providers.routeB.models[0].contextWindow, undefined)
  assert.equal(result.providers.routeA.models[0].id, 'deployment')
})

test('an input-only hint never becomes a total context window', () => {
  const providers = { route: { models: [{ id: 'deployment' }] } }
  const result = mergeDetected(providers, new Map([['route', new Map([['deployment', { inputLimit: 8000, hints: { contextWindow: 8000 } }]])]]), false)
  assert.equal(result.providers.route.models[0].contextWindow, undefined)
  assert.deepEqual(result.changes, [])
})

test('channel metadata receipts describe declarations, not capacity probes', () => {
  const result = mergeDetected({ route: { models: [{ id: 'm' }] } }, new Map([['route', new Map([['m', { contextWindow: 200000 }]])]]), false)
  assert.equal(result.provenance[0].source.channelVerified, false)
  assert.equal(result.provenance[0].source.scope, 'channel-declared')
})

function harness(providers, config = {}, llm) {
  const routes = new Map(), cleanups = []
  const state = { providers, writes: 0 }
  const ctx = {
    get: (key) => key === 'llm' ? llm : key === 'connection' ? { fetch: { register: (route) => { routes.set(route.path, route); return () => {} } } } : undefined,
    logger: { warn() {}, debug() {}, info() {}, error() {} },
    settings: { describe: () => [{ ns: 'llm-pi-ai', revision: 1, user: { providers: state.providers } }], update: async (_ns, value) => { state.providers = value.providers; state.writes++ } },
    credentials: { resolve: async () => { throw new Error('must not read credentials') } },
    on() {}, effect: (fn) => { const off = fn(); if (typeof off === 'function') cleanups.push(off) },
  }
  apply(ctx, { enabled: false, ...config })
  return { state, routes, close: () => cleanups.forEach((off) => off()) }
}
const post = (body) => new Request('http://localhost/api/model-capability-detector/detector', {
  method: 'POST', headers: { 'content-type': 'application/json', 'x-model-capability-detector': '1' }, body: JSON.stringify(body),
})

test('lookup forwards optional route safely and report warns without rewriting user limits', async () => {
  const original = globalThis.fetch
  globalThis.fetch = async () => { throw new Error('no network expected') }
  const model = { id: 'deployment', contextWindow: 1000, maxTokens: 2000, input: ['text'], reasoningEfforts: false }
  const h = harness({ routeA: { models: [model] } }, { routeModelAliases: aliases, thirdPartySources: false })
  try {
    const endpoint = h.routes.get('/api/model-capability-detector/detector')
    const scoped = await (await endpoint.fetch(post({ action: 'lookup', model: 'deployment', route: 'routeA' }))).json()
    assert.equal(scoped.fields.contextWindow.value, 1048576)
    assert.equal(scoped.fields.contextWindow.scope, 'model-spec')
    const other = await (await endpoint.fetch(post({ action: 'lookup', model: 'deployment', route: 'routeB' }))).json()
    assert.equal(other.fields.contextWindow.state, 'empty')
    const invalid = await endpoint.fetch(post({ action: 'lookup', model: 'deployment', route: 123 }))
    assert.equal(invalid.status, 400)
    const report = await (await endpoint.fetch(new Request('http://localhost/api/model-capability-detector/detector'))).json()
    assert.deepEqual(report.routes[0].models[0].warnings, ['output-exceeds-context'])
    assert.deepEqual(h.state.providers.routeA.models[0], model)
    assert.equal(h.state.writes, 0)
  } finally { h.close(); globalThis.fetch = original }
})


test('discovery resolves the real request route instead of its internal draft placeholder', async () => {
  const original = globalThis.fetch
  globalThis.fetch = async () => Response.json({ data: [{ id: 'deployment' }] })
  const llm = { listConfigurableProviders: () => [], discoverModels: async () => [] }
  const h = harness({}, { enabled: true, startupDelayMs: 60000, routeModelAliases: aliases, thirdPartySources: false }, llm)
  try {
    const first = await llm.discoverModels('llm-pi-ai', { provider: 'routeA', baseURL: 'https://gateway.test/v1' })
    assert.equal(first[0].contextWindow, 1048576)
    assert.equal(first[0].id, 'deployment')
    const second = await llm.discoverModels('llm-pi-ai', { provider: 'routeB', baseURL: 'https://gateway.test/v1' })
    assert.equal(second[0].contextWindow, undefined)
    assert.equal(h.state.writes, 0, 'import only changes candidate metadata')
  } finally { h.close(); globalThis.fetch = original }
})


test('native protocols bypass plugin discovery and background listing, even when inferred from storage', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('unexpected request') })
  const native = []
  const llm = { listConfigurableProviders: () => [], discoverModels: async (_ns, request) => {
    native.push(request.api)
    return [{ id: 'native' }]
  } }
  const baseURL = 'https://provider.test/v1beta'
  const h = harness({ demo: { baseURL, api: 'google-generative-ai', models: [{ id: 'm' }] } }, {
    enabled: true, catalogFallback: false, startupDelayMs: 60000,
  }, llm)
  try {
    for (const api of ['google-generative-ai', undefined, 'future-protocol']) {
      const result = await llm.discoverModels('llm-pi-ai', { provider: 'demo', baseURL, api })
      assert.deepEqual(result, [{ id: 'native' }])
    }
    assert.deepEqual(native, ['google-generative-ai', 'google-generative-ai', 'future-protocol'])
    await h.routes.get('/api/model-capability-detector/detector').fetch(post({ action: 'rescan' }))
    assert.equal(fetch.mock.callCount(), 0)
    assert.equal(h.state.writes, 0)
  } finally { h.close() }
})

test('draft import does not restore raw conflicting limits after merge', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data: [
    { id: 'm', name: 'Display', context_length: 4096, max_output_tokens: 8192, vision: true },
  ] }))
  const llm = { listConfigurableProviders: () => [], discoverModels: async () => [] }
  const h = harness({}, { enabled: true, catalogFallback: false, startupDelayMs: 60000 }, llm)
  try {
    const result = await llm.discoverModels('llm-pi-ai', { baseURL: 'https://gateway.test/v1' })
    assert.deepEqual(result, [{ id: 'm', name: 'Display', inputModalities: ['text', 'image'] }])
  } finally { h.close() }
})

test('concurrent rescans wait for the active driver and report channel input declarations', async () => {
  const original = globalThis.fetch
  let release, entered
  const gate = new Promise((resolve) => { release = resolve })
  const started = new Promise((resolve) => { entered = resolve })
  globalThis.fetch = async () => {
    entered()
    await gate
    return Response.json({ data: [{ id: 'm', context_length: 10000, max_input_tokens: 8000,
      max_output_tokens: 1000, input: ['text'], reasoning: false }] })
  }
  const h = harness({ route: { baseURL: 'https://gateway.test/v1', models: [{ id: 'm' }] } }, {
    enabled: true, startupDelayMs: 60000, catalogFallback: false,
  })
  try {
    const endpoint = h.routes.get('/api/model-capability-detector/detector')
    const first = endpoint.fetch(post({ action: 'rescan' }))
    await started
    let finished = false
    const second = endpoint.fetch(post({ action: 'rescan' })).then((value) => { finished = true; return value })
    await new Promise((resolve) => setImmediate(resolve))
    assert.equal(finished, false, 'queued rescan must not report completion during an active request')
    release()
    assert.equal((await (await first).json()).ok, true)
    assert.equal((await (await second).json()).ok, true)
    const report = await (await endpoint.fetch(new Request('http://localhost/api/model-capability-detector/detector'))).json()
    assert.equal(report.routes[0].models[0].fields.contextWindow.value, 10000)
    assert.equal(report.routes[0].models[0].inputLimit, 8000)
    h.state.providers.route.baseURL = 'https://other.test/v1'
    const changed = await (await endpoint.fetch(new Request('http://localhost/api/model-capability-detector/detector'))).json()
    assert.equal(changed.routes[0].models[0].inputLimit, undefined, 'declarations cannot cross endpoint changes')
  } finally { release(); h.close(); globalThis.fetch = original }
})
