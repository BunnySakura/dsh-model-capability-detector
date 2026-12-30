/**
 * Workspace checks for the pure detection helpers.
 *
 * Run: node test/detect.test.mjs
 * These assert the documented listing shapes (OpenAI, OpenRouter, vLLM,
 * LiteLLM, Anthropic) produce the capabilities they disclose and decline to
 * guess the ones they withhold.
 */

import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  capabilitiesOf,
  configured,
  detectInput,
  detectReasoning,
  effortsFromLevels,
  listingHeaders,
  listingUrl,
  normalizeLevel,
  normalizeLevels,
  positiveInteger,
  readListing,
} from '../lib/detect.js'
import { describeChanges, mergeDetected, sameProviders } from '../lib/plan.js'

test('positiveInteger rejects unsafe integers and accepts the next valid candidate', () => {
  assert.equal(positiveInteger('999999999999999999999999999999999999', '42'), 42)
  assert.equal(positiveInteger(Number.MAX_SAFE_INTEGER + 1, '7'), 7)
  assert.equal(positiveInteger('9007199254740992'), undefined)
  assert.equal(positiveInteger('9'.repeat(1000)), undefined)
  assert.equal(positiveInteger(Infinity, 'Infinity', -1, 0, '0', '1e6', '1.5'), undefined)
  assert.equal(positiveInteger(Number.MAX_SAFE_INTEGER), Number.MAX_SAFE_INTEGER)
  assert.equal(positiveInteger(String(Number.MAX_SAFE_INTEGER)), Number.MAX_SAFE_INTEGER)
  assert.equal(positiveInteger(' 123 '), 123)
})

test('listing URLs follow each protocol', () => {
  assert.deepEqual(listingUrl('https://api.example/v1', 'openai-completions'), {
    url: 'https://api.example/v1/models',
    family: 'openai',
  })
  assert.deepEqual(listingUrl('https://api.example/v1/', 'openai-responses'), {
    url: 'https://api.example/v1/models',
    family: 'openai',
  })
  assert.deepEqual(listingUrl('https://api.anthropic.com/v1', 'anthropic-messages'), {
    url: 'https://api.anthropic.com/v1/models?limit=1000',
    family: 'anthropic',
  })
  assert.deepEqual(listingUrl('https://gw.example/anthropic', 'anthropic-messages'), {
    url: 'https://gw.example/anthropic/v1/models?limit=1000',
    family: 'anthropic',
  })
  assert.deepEqual(listingUrl('https://gw.example/v1?tenant=one&token=secret#fragment', 'openai-completions'), {
    url: 'https://gw.example/v1/models?tenant=one&token=secret',
    family: 'openai',
  })
  assert.deepEqual(listingUrl('https://gw.example/v1?tenant=one', 'anthropic-messages'), {
    url: 'https://gw.example/v1/models?tenant=one&limit=1000',
    family: 'anthropic',
  })
  assert.equal(listingUrl('https://gw.example/?tenant=one', 'openai-responses').url, 'https://gw.example/models?tenant=one')
  assert.equal(listingUrl('https://gw.example/?tenant=one&limit=5#fragment', 'anthropic-messages').url, 'https://gw.example/v1/models?tenant=one&limit=1000')
  assert.equal(listingUrl('https://gw.example/anthropic/v1/?tenant=one', 'anthropic-messages').url, 'https://gw.example/anthropic/v1/models?tenant=one&limit=1000')
})

test('headers carry the credential the protocol expects', () => {
  const openai = listingHeaders('openai', 'sk-test')
  assert.equal(openai.get('authorization'), 'Bearer sk-test')
  assert.equal(openai.get('accept'), 'application/json')

  const anthropic = listingHeaders('anthropic', 'sk-ant')
  assert.equal(anthropic.get('x-api-key'), 'sk-ant')
  assert.equal(anthropic.get('anthropic-version'), '2023-06-01')
  assert.equal(anthropic.get('authorization'), null)

  // A configured header wins over the api key, and no key means no auth header.
  const custom = listingHeaders('openai', 'sk-test', { authorization: 'Bearer explicit' })
  assert.equal(custom.get('authorization'), 'Bearer explicit')
  assert.equal(listingHeaders('openai', undefined).get('authorization'), null)
  const customKey = listingHeaders('openai', 'sk-test', { 'x-api-key': 'explicit-key', 'x-route': 'route-name' })
  assert.equal(customKey.get('x-api-key'), 'explicit-key')
  assert.equal(customKey.get('authorization'), null)
  assert.equal(customKey.get('x-route'), 'route-name')
  const customVersion = listingHeaders('anthropic', 'sk-ant', { 'anthropic-version': 'custom-version' })
  assert.equal(customVersion.get('anthropic-version'), 'custom-version')
})

test('level names normalize across vendor spellings', () => {
  assert.equal(normalizeLevel('none'), 'off')
  assert.equal(normalizeLevel('Extra High'), 'xhigh')
  assert.equal(normalizeLevel('MID'), 'medium')
  assert.equal(normalizeLevel('ultra'), 'max')
  assert.equal(normalizeLevel('banana'), undefined)
  assert.deepEqual([...normalizeLevels(['low', 'high', 'none'])], ['off', 'low', 'high'])
  assert.deepEqual([...normalizeLevels({ enum: ['medium', 'max'] })], ['medium', 'max'])
  assert.deepEqual([...normalizeLevels({ low: true, high: true, max: false })], ['low', 'high'])
  assert.equal(normalizeLevels([]), undefined)
})

test('efforts dict follows pi-ai escalation order and drops off-only models', () => {
  const efforts = effortsFromLevels(new Set(['high', 'off', 'low']))
  assert.deepEqual(efforts, { off: null, low: 'low', high: 'high' })
  assert.equal(effortsFromLevels(new Set(['off'])), undefined)
})

test('channel effort labels preserve their wire spelling and abstain on ambiguous mappings', () => {
  const parse = (reasoning_efforts) => detectReasoning({ reasoning_efforts })
  assert.deepEqual(parse({ enum: ['mid', 'ultra'] }), { medium: 'mid', max: 'ultra' })
  assert.deepEqual(parse({ off: null, low: true, high: false, max: 'ultra' }), { off: null, low: 'low', max: 'ultra' })
  assert.deepEqual(parse({ off: 'none', max: 'vendor-max' }), { off: 'none', max: 'vendor-max' })
  assert.deepEqual(parse(['ultra', 'max', 'mid', 'mid']), { medium: 'mid' })
  assert.equal(parse(['none', 'mid', 'medium']), undefined)
  assert.equal(parse({ medium: 'x'.repeat(65), high: 'bad\nvalue' }), undefined)
})

test('unsupported listing protocols are not treated as OpenAI', () => {
  for (const api of ['google-generative-ai', 'unknown']) {
    assert.throws(() => listingUrl('https://api.example/v1', api), /unsupported/)
  }
})

test('image input is read from modality lists, flags, and the modality string', () => {
  assert.deepEqual(detectInput({ architecture: { input_modalities: ['text', 'image', 'file'] } }), [
    'text',
    'image',
  ])
  assert.deepEqual(detectInput({ architecture: { modality: 'text+image->text' } }), ['text', 'image'])
  assert.deepEqual(detectInput({ input: ['text'] }), ['text'])
  assert.deepEqual(detectInput({ capabilities: { vision: true } }), ['text', 'image'])
  assert.deepEqual(detectInput({ capabilities: { vision: false } }), ['text'])
  assert.deepEqual(detectInput({ architecture: { modality: 'text->text' } }), ['text'])
  assert.equal(detectInput({}), undefined)
})

test('invalid headers never expose their raw values through errors', () => {
  for (const [key, headers] of [
    [undefined, { 'x-tenant': 'synthetic-private\nvalue' }],
    ['synthetic-key\nvalue', undefined],
    [undefined, { 'invalid header': 'synthetic-private' }],
  ]) {
    assert.throws(() => listingHeaders('openai', key, headers), (error) => {
      assert.equal(error.message, 'model listing has an invalid request header or API key')
      assert.equal(error.cause, undefined)
      return true
    })
  }
})

test('output image modality does not imply image input', () => {
  for (const modality of ['text->image', 'text->text+image', 'text->image+audio']) {
    assert.deepEqual(detectInput({ architecture: { modality } }), ['text'])
  }
  assert.deepEqual(detectInput({ modality: 'image->text' }), ['text', 'image'])
  assert.equal(detectInput({ modality: 'audio->image' }), undefined)
})

test('reasoning detection prefers disclosed levels over booleans', () => {
  assert.deepEqual(detectReasoning({ reasoning: { supported_efforts: ['none', 'low', 'high'] } }), {
    off: 'none',
    low: 'low',
    high: 'high',
  })
  assert.equal(detectReasoning({ reasoning: false }), false)
  assert.equal(detectReasoning({ supports_reasoning: false }), false)
  assert.equal(detectReasoning({}), undefined)
  // A non-reasoning disclosure must not be reported as an efforts dict.
  assert.equal(detectReasoning({ reasoning: { supported_efforts: ['none'] } }), false)
  assert.equal(detectReasoning({ reasoning_efforts: ['disabled', 'off'] }), false)
  assert.equal(detectReasoning({ reasoning_efforts: ['unknown'] }), undefined)
  const { providers: result } = mergeDetected(
    { route: { models: [{ id: 'model' }] } },
    new Map([['route', new Map([['model', capabilitiesOf({ id: 'model', reasoning_efforts: ['none'] })]])]]),
    false,
    { allowedFields: ['reasoningEfforts'], resolve: () => ({ safe: { reasoningEfforts: { high: 'high' } } }) },
  )
  assert.equal(result.route.models[0].reasoningEfforts, false)
})

test('OpenRouter-shaped entries yield every disclosed capability', () => {
  const entry = {
    id: 'anthropic/claude-haiku-5.5',
    name: 'Anthropic: Claude Haiku 5.5',
    context_length: 1000000,
    architecture: { modality: 'text+image+file->text', input_modalities: ['text', 'image', 'file'] },
    top_provider: { context_length: 1000000, max_completion_tokens: 128000 },
    reasoning: { mandatory: false, supported_efforts: ['max', 'xhigh', 'high', 'medium', 'low', 'none'] },
  }
  assert.deepEqual(capabilitiesOf(entry), {
    id: 'anthropic/claude-haiku-5.5',
    name: 'Anthropic: Claude Haiku 5.5',
    contextWindow: 1000000,
    maxTokens: 128000,
    input: ['text', 'image'],
    reasoningEfforts: { off: 'none', low: 'low', medium: 'medium', high: 'high', xhigh: 'xhigh', max: 'max' },
  })
})

test('vLLM and LiteLLM spellings resolve to the same capabilities', () => {
  const vllm = capabilitiesOf({
    id: 'Qwen/Qwen3-32B',
    max_model_len: 40960,
    input_modalities: ['text'],
  })
  assert.equal(vllm.contextWindow, 40960)
  assert.deepEqual(vllm.input, ['text'])
  assert.equal(vllm.reasoningEfforts, undefined)

  const litellm = capabilitiesOf({
    id: 'gpt-5',
    context_window: 400000,
    max_output_tokens: 128000,
    supports_vision: false,
  })
  assert.equal(litellm.contextWindow, 400000)
  assert.equal(litellm.maxTokens, 128000)
  assert.deepEqual(litellm.input, ['text'])
})

test('structured image, thinking and effort disclosures do not infer unsupported levels', () => {
  const entry = { id: 'new-model', capabilities: {
    image_input: { supported: true }, thinking: { supported: true },
    effort: { supported: true, high: { supported: true }, max: { supported: false } },
  } }
  assert.deepEqual(capabilitiesOf(entry), { id: entry.id, input: ['text', 'image'], reasoningEfforts: { high: 'high' } })
  entry.capabilities.effort.supported = false
  assert.deepEqual(capabilitiesOf(entry).hints, { reasoning: true })
  entry.capabilities.thinking.supported = false
  entry.capabilities.image_input.supported = false
  assert.deepEqual(capabilitiesOf(entry), { id: entry.id, input: ['text'], reasoningEfforts: false })
  assert.deepEqual(capabilitiesOf({ id: 'm', inputModalities: ['image'], reasoningEfforts: { medium: 'mid' },
    inputTokenLimit: 1000, outputTokenLimit: 300 }), { id: 'm', input: ['text', 'image'], reasoningEfforts: { medium: 'mid' },
    inputLimit: 1000, hints: { contextWindow: 1000 }, maxTokens: 300 })
})

test('listing metadata keeps explicit canonical IDs separate and protects variants and pinned dates', () => {
  for (const key of ['canonical_model_id', 'canonical_slug']) {
    const parse = (id, target) => readListing([{ id, [key]: target }])[0]
    assert.deepEqual(parse('prod', 'vendor/model'), { id: 'prod', canonicalId: 'vendor/model' })
    assert.equal(parse('model:free', 'vendor/model').canonicalId, undefined)
    assert.equal(parse('model-2026-01-01', 'vendor/model-20260202').canonicalId, undefined)
    assert.equal(parse('model-2026-01-01', 'vendor/model-20260101').canonicalId, 'vendor/model-20260101')
    assert.equal(parse('prod', 'bad\nvalue').canonicalId, undefined)
  }
  assert.deepEqual(readListing([{ id: 'prod', name: 'vendor/model' }]), [{ id: 'prod', name: 'vendor/model' }])
  const conflict = ['model-a', 'model-b', 'model-a'].map((canonical_slug) => ({ id: 'prod', canonical_slug }))
  assert.deepEqual(readListing(conflict), [{ id: 'prod' }])
})

test('a sparse listing entry discloses nothing it does not carry', () => {
  const sparse = capabilitiesOf({ id: 'mystery-model' })
  assert.deepEqual(sparse, { id: 'mystery-model' })
  assert.equal(sparse.contextWindow, undefined)
  assert.equal(sparse.input, undefined)
  assert.equal(sparse.reasoningEfforts, undefined)
})

test('listings are read from both published envelope shapes', () => {
  const fromData = readListing({ data: [{ id: 'a', context_length: 1000 }, { id: 'b' }] })
  assert.deepEqual(fromData.map((entry) => entry.id), ['a', 'b'])
  assert.equal(fromData[0].contextWindow, 1000)

  const fromArray = readListing({ models: [{ id: 'array-a' }, { model: 'array-b' }] })
  assert.deepEqual(fromArray.map((entry) => entry.id), ['array-a', 'array-b'])

  const fromMap = readListing({ models: { alias: { id: 'real-id' }, second: { context_window: 2000 } } })
  assert.deepEqual(fromMap, [{ id: 'alias', canonicalId: 'real-id' }, { id: 'second', contextWindow: 2000 }])
  assert.deepEqual(capabilitiesOf({ id: 'canonical-id', name: 'Model' }, 'request-alias'), {
    id: 'request-alias',
    name: 'Model',
  })
  assert.deepEqual(readListing({ models: { first: { id: 'canonical' }, second: { id: 'canonical' } } }), [
    { id: 'first', canonicalId: 'canonical' }, { id: 'second', canonicalId: 'canonical' },
  ])
  assert.deepEqual(readListing([{ id: 'direct' }]), [{ id: 'direct' }])

  // Dedupe keeps endpoint order.
  assert.deepEqual(readListing({ data: [{ id: 'a' }, { id: 'a' }] }).map((e) => e.id), ['a'])

  assert.throws(() => readListing({ nope: 1 }), /data.*array.*models.*object/)
})

test('configured() distinguishes blanks from real values', () => {
  assert.equal(configured(undefined), false)
  assert.equal(configured(''), false)
  assert.equal(configured([]), false)
  assert.equal(configured({}), false)
  assert.equal(configured(null), false)
  assert.equal(configured(0), false)
  assert.equal(configured(200000), true)
  assert.equal(configured(['text', 'image']), true)
  // `false` is the pi-ai spelling of "not a reasoning model" — a real answer.
  assert.equal(configured(false), true)
})

const providers = {
  'example-route': {
    displayName: 'Example Route',
    baseURL: 'https://gateway.example/v1',
    api: 'openai-responses',
    models: [
      { id: 'example-large', name: 'example-large' },
      { id: 'example-small', contextWindow: 1000000, input: ['text'] },
      { id: 'untouched' },
    ],
  },
  'no-models': { displayName: 'Empty' },
}

const detected = new Map([
  [
    'example-route',
    new Map([
      ['example-large', { id: 'example-large', contextWindow: 1000000, input: ['text', 'image'] }],
      ['example-small', { id: 'example-small', contextWindow: 2000000, input: ['text', 'image'], maxTokens: 128000 }],
    ]),
  ],
])

test('merge fills blanks and leaves configured values alone', () => {
  const { providers: next, changes } = mergeDetected(providers, detected, false)
  const models = next['example-route'].models
  assert.equal(models[0].contextWindow, 1000000)
  assert.deepEqual(models[0].input, ['text', 'image'])
  assert.deepEqual(models[1].input, ['text'], 'a configured modality list is kept')
  assert.equal(models[1].contextWindow, 1000000, 'a configured context window is kept')
  assert.equal(models[1].maxTokens, 128000, 'an unset field is still filled')
  assert.deepEqual(models[2], { id: 'untouched' })
  assert.deepEqual(next['no-models'], providers['no-models'])
  assert.deepEqual(describeChanges(changes), [
    'example-route/example-large: contextWindow=1000000, input=["text","image"]',
    'example-route/example-small: maxTokens=128000',
  ])
})

test('overwrite replaces disclosed values', () => {
  const { providers: next } = mergeDetected(providers, detected, true)
  assert.equal(next['example-route'].models[1].contextWindow, 2000000)
  assert.deepEqual(next['example-route'].models[1].input, ['text', 'image'])
})

test('merge reports no change when nothing is fillable, and never mutates its input', () => {
  const snapshot = JSON.stringify(providers)
  const empty = mergeDetected(providers, new Map(), false)
  assert.equal(empty.changes.length, 0)
  assert.ok(sameProviders(empty.providers, providers))
  const again = mergeDetected(providers, detected, false)
  const twice = mergeDetected(again.providers, detected, false)
  assert.equal(twice.changes.length, 0, 'a second pass finds nothing left to fill')
  assert.equal(JSON.stringify(providers), snapshot)
})

test('a route missing from the listing is skipped, not emptied', () => {
  const { providers: next, changes } = mergeDetected(
    { route: { models: [{ id: 'a', contextWindow: 500 }] } },
    new Map([['route', new Map()]]),
    true,
  )
  assert.deepEqual(next.route.models, [{ id: 'a', contextWindow: 500 }])
  assert.equal(changes.length, 0)
})
