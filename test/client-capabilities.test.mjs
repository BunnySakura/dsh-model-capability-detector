import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

// Same hook/event fixture as updates.test.mjs: exercises callbacks and requests,
// not a visual renderer or a preview of the running Harness page.
async function mount({ reportFails = false, dryRun = false } = {}) {
  let definition, Component, cursor = 0
  const hooks = [], effects = [], posts = [], views = []
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    useState(initial) { const slot = cursor++; if (!(slot in hooks)) hooks[slot] = initial; return [hooks[slot], (next) => { hooks[slot] = typeof next === 'function' ? next(hooks[slot]) : next }] },
    useRef(initial) { const slot = cursor++; return hooks[slot] ??= { current: initial } },
    useEffect(effect) { const slot = cursor++; if (!effects[slot]) effects[slot] = effect() },
  }
  let dictionaries
  const fields = { modelAliases: { type: 'aliases' }, routeModelAliases: { type: 'route-aliases' } }
  const effective = { modelAliases: { global: 'canonical-global' }, routeModelAliases: { RouteA: { deployment: 'canonical-a' } } }
  const info = (value, scope, tier = 'official') => ({ state: 'set', value, scope, tier })
  const model = { id: 'deployment', warnings: ['output-exceeds-context'], inputLimit: 80000, inputScope: 'channel-declared', fields: {
    contextWindow: info(100000, 'model-spec'), maxTokens: info(200000, 'channel-declared', 'api'),
    input: info(['text'], 'unconfirmed'), reasoningEfforts: { state: 'empty', reason: 'no-original-record' },
  } }
  const fetch = async (url, init = {}) => {
    const path = new URL(url).pathname
    const body = init.body ? JSON.parse(init.body) : undefined
    if (body) posts.push(body)
    if (path.endsWith('/settings')) {
      if (body) Object.assign(effective, body.set)
      return Response.json({ ok: true, revision: 'r', writable: true, fields, effective: { ...effective, dryRun }, defaults: { modelAliases: {}, routeModelAliases: {} }, overrides: effective })
    }
    if (path.endsWith('/detector')) {
      if (body?.action === 'rescan') return Response.json({ ok: true })
      if (body?.action === 'lookup') return Response.json({ ok: true, ...model, model: body.model, status: 'resolved' })
      const view = new URL(url).searchParams.get('view')
      views.push(view)
      if (reportFails) return Response.json({ ok: false }, { status: 500 })
      const full = { ...model, id: 'complete', fields: { ...model.fields, reasoningEfforts: info(false, 'model-spec') } }
      const partial = view === 'local' ? model : { ...model, fields: { ...model.fields, reasoningEfforts: { state: 'found', value: { high: 'high' } } } }
      return Response.json({ ok: true, localOnly: view === 'local', routes: [{ route: 'RouteA', models: [partial, full] }] })
    }
    return Response.json({ status: 'unchecked' })
  }
  runInNewContext(readFileSync(new URL('../client.js', import.meta.url), 'utf8'), {
    window: { __ModuleLoader__: { load: (value) => { definition = value } } },
    document: { baseURI: 'http://127.0.0.1:8465/' }, URL, fetch, Date, Number, JSON, Object, Array, Set,
  })
  definition.factory(() => React).apply({ effect: (fn) => fn(), locale: {
    register: (_namespace, value) => { dictionaries = value }, bind: () => (key) => key,
  }, slots: { inject: (_name, fn) => fn(), register: (_options, component) => { Component = component } } })
  const page = Component({ view: 'page' })
  const flatten = (node) => !node || typeof node !== 'object' ? [] : [node, ...(node.children ?? []).flatMap(flatten)]
  const render = () => { cursor = 0; return flatten(page.type(page.props)) }
  render(); await new Promise((resolve) => setImmediate(resolve))
  return { render, posts, dictionaries, views,
    control: (nodes, key) => nodes.find((node) => node.props['data-config-key'] === key),
    button: (nodes, key) => nodes.find((node) => node.type === 'button' && node.children.includes(key)),
  }
}

for (const key of ['modelAliases', 'routeModelAliases']) test(`${key} rejects malformed and duplicate lines without silently saving a subset`, async () => {
  const page = await mount()
  const edit = (text) => page.control(page.render(), key).props.onChange({ currentTarget: { value: text } })
  edit(key === 'modelAliases' ? 'valid = model\nbroken line' : 'RouteA | valid = model\nbroken line')
  let nodes = page.render()
  assert.equal(page.control(nodes, key).props['aria-invalid'], true)
  assert.ok(nodes.some((node) => node.props.role === 'alert' && node.children.includes('aliasInvalid2')))
  assert.equal(page.button(nodes, 'save').props.disabled, true)
  await page.button(nodes, 'save').props.onClick()
  assert.equal(page.posts.length, 0)
  assert.ok(nodes.some((node) => node.children.includes('aliasesPending')))
  edit(key === 'modelAliases' ? 'MODEL = one\nmodel = two' : 'RouteA | MODEL = one\nRouteA | model = two')
  assert.equal(page.button(page.render(), 'save').props.disabled, true, 'case-folded duplicate is refused')
  edit(key === 'modelAliases' ? 'MODEL = canonical' : 'RouteA | MODEL = canonical\nroutea | MODEL = other')
  await page.button(page.render(), 'save').props.onClick()
  assert.deepEqual(page.posts[0].set[key], key === 'modelAliases' ? { model: 'canonical' } : { RouteA: { model: 'canonical' }, routea: { model: 'other' } })
})

test('route aliases preserve text through failed validation and reset/discard restore the correct value', async () => {
  const page = await mount()
  assert.equal(page.control(page.render(), 'routeModelAliases').props.value, 'RouteA | deployment = canonical-a')
  page.control(page.render(), 'routeModelAliases').props.onChange({ currentTarget: { value: 'invalid' } })
  page.button(page.render(), 'resetAll').props.onClick()
  assert.equal(page.control(page.render(), 'routeModelAliases').props.value, '')
  assert.equal(page.control(page.render(), 'routeModelAliases').props['aria-invalid'], false)
  page.button(page.render(), 'discard').props.onClick()
  assert.equal(page.control(page.render(), 'routeModelAliases').props.value, 'RouteA | deployment = canonical-a')
})

test('the four localized menu buttons each expose just their own panel', async () => {
  const page = await mount()
  for (const key of ['overview', 'lookupPage', 'preferences', 'versions']) {
    for (const locale of ['en', 'zh']) assert.ok(page.dictionaries[locale][key])
    page.button(page.render(), key).props.onClick()
    const sections = page.render().filter((node) => node.type === 'section' && node.props.hidden === false)
    assert.deepEqual(sections.map((node) => node.props['aria-label']), [key])
  }
  assert.deepEqual(page.views, ['local'])
  assert.equal(page.posts.length, 0)
})

test('overview loads only the saved snapshot, keeps drafts across pages and filters by model or channel', async () => {
  const page = await mount()
  assert.deepEqual(page.views, ['local'])
  assert.equal(page.posts.length, 0)
  const active = () => page.render().find((node) => node.props['aria-pressed'] === true).children[0]
  const select = (key) => page.button(page.render(), key).props.onClick()
  assert.equal(active(), 'overview')
  const counts = page.render().filter((node) => node.props['data-metric']).map((node) => node.children[1].children[0])
  assert.deepEqual(counts, ['1', '2', '1', '1'])
  const search = (value) => page.render().find((node) => node.props.type === 'search').props.onChange({ currentTarget: { value } })
  const has = (label) => page.render().some((node) => node.children.includes(label))
  search('ROUTEA'); assert.ok(has('deployment'))
  search('other'); assert.ok(has('noResults'))
  search('dep'); assert.ok(has('deployment')); assert.ok(!has('complete'))
  search(''); assert.ok(has('complete'))
  page.render().find((node) => node.props['aria-label'] === 'showGaps').props.onChange({ currentTarget: { checked: true } })
  assert.ok(has('deployment')); assert.ok(!has('complete'))
  select('preferences')
  assert.equal(active(), 'preferences')
  page.control(page.render(), 'modelAliases').props.onChange({ currentTarget: { value: 'draft = one' } })
  select('lookupPage'); select('versions'); select('preferences')
  assert.equal(page.control(page.render(), 'modelAliases').props.value, 'draft = one')
  assert.equal(page.posts.length, 0)
  select('overview')
  await select('reportLoad')
  assert.deepEqual(page.views, ['local', null])
  assert.ok(has('deployment'), 'suggested reasoning is still a gap until saved')
  assert.ok(has('high') && has(' · foundValue'))
})

test('preview mode labels a rescan as read-only and reports the remaining gaps', async () => {
  const page = await mount({ dryRun: true })
  assert.ok(page.render().some((node) => node.children.includes('previewNote')))
  await page.button(page.render(), 'rescan').props.onClick()
  assert.ok(page.render().some((node) => node.children.includes('previewDone') && node.children.includes(' · missingCount 1')))
})

test('rescan refreshes the report and displays scopes, independent input limits and warnings', async () => {
  const page = await mount()
  await page.button(page.render(), 'rescan').props.onClick()
  assert.deepEqual(page.views, ['local', null])
  const nodes = page.render()
  const text = nodes.flatMap((node) => node.children.filter((child) => typeof child === 'string')).join('\n')
  for (const expected of ['channel-declared', 'model-spec', 'unconfirmed', 'inputLimit: 80000', 'output-exceeds-context', 'rescanDone']) assert.ok(text.includes(expected), expected)
  assert.equal(nodes.some((node) => node.type === 'datalist' || node.type === 'select' && node.props['aria-label'] === 'lookupRoute'), false)
})

test('lookup submits a manually entered optional route separately and omits blank routes', async () => {
  const page = await mount()
  const change = (label, value) => page.render().find((node) => node.type === 'input' && node.props['aria-label'] === label).props.onChange({ currentTarget: { value } })
  change('lookup', 'deployment'); change('lookupRoute', ' RouteA ')
  await page.button(page.render(), 'lookupRun').props.onClick()
  assert.deepEqual(page.posts.at(-1), { action: 'lookup', model: 'deployment', route: 'RouteA' })
  assert.ok(page.render().some((node) => node.children.some((child) => typeof child === 'string' && child.startsWith('inputLimit: 80000 · channel-declared'))))
  change('lookupRoute', ' ')
  await page.button(page.render(), 'lookupRun').props.onClick()
  assert.deepEqual(page.posts.at(-1), { action: 'lookup', model: 'deployment' })
})

test('new capability messages are localized and avoid obsolete template and measurement claims', async () => {
  const { dictionaries } = await mount()
  for (const locale of ['en', 'zh']) {
    for (const key of ['routeModelAliasesLabel', 'routeModelAliasesHint', 'aliasInvalid', 'lookupRoute', 'lookupRouteHint', 'scopechannel-declared', 'scopemodel-spec', 'scopeunconfirmed', 'inputLimit', 'warningoutput-exceeds-context']) assert.equal(typeof dictionaries[locale][key], 'string', `${locale} ${key}`)
    assert.equal(dictionaries[locale].tiertemplate, undefined)
    assert.match(dictionaries[locale].logFileHint, /\.log/)
  }
  assert.match(dictionaries.en['scopechannel-declared'], /not measured/)
  assert.match(dictionaries.zh['scopechannel-declared'], /未经实测/)
})


test('a successful rescan with failed report refresh does not claim the report was refreshed', async () => {
  const page = await mount({ reportFails: true })
  await page.button(page.render(), 'rescan').props.onClick()
  const nodes = page.render()
  assert.ok(nodes.some((node) => node.children.includes('rescanReportFailed')))
  assert.ok(nodes.some((node) => node.props.role === 'alert' && node.children.includes('reportFailed')))
  assert.equal(nodes.some((node) => node.children.includes('rescanDone')), false)
})
