import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import { parsePaperHtml } from '../paper.js'
import { createReaderService } from '../service.js'

// The browser bundle has no module exports. Expose just its non-UI helpers in
// this test realm, without rendering a component or opening a real DSH chat.
const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
const plain = value => JSON.parse(JSON.stringify(value))
function harness() {
  const log = [], stored = new Map(), nav = new AbortController()
  let client
  const scope = {
    window: { __ModuleLoader__: { load: definition => { client = definition } } }, AbortSignal, URL,
    localStorage: { getItem: key => stored.get(key), setItem: (key, value) => stored.set(key, value) },
    fetch: async (url, init) => {
      assert.equal(url, '/dsh-arxiv-reader/v1')
      log.push(JSON.parse(init.body))
      return { ok: true, json: async () => ({ ok: true }) }
    },
  }
  vm.runInNewContext(source.replace('factory(require) {', '$& globalThis.helpers = { readerChats, loadTabs, request, originalImageUrl, imageLoadPlan, requestSpeech, speechError, sectionUnits, fingerprintOf };'), scope)
  const plugin = client.factory(() => ({ Component: class {} }))
  const items = [
    { workspaceId: 'wrong', defaultEnvironmentId: 'env-1', path: '/test', sessionIds: [] },
    { workspaceId: 'work', defaultEnvironmentId: 'env-2', path: '/test', sessionIds: ['original'] },
  ]
  const session = { openState: 'open', blank: true }
  const ctx = {
    workspaces: { list: { getSnapshot: () => ({ phase: 'ready', items }) } },
    sessions: {
      binding: id => id === 'original' ? { session: { workingDirectory: () => '/moved' } } : undefined,
      list: { getSnapshot: () => ({ byId: { original: { cwd: '/test' } } }) },
      async create(args) { log.push(plain(args)); return 'fresh' },
      async using(id, { source }, callback) {
        assert.equal(id, 'fresh'); assert.equal(source, 'controllerOperation')
        return callback({ binding: { session: { getSnapshot: () => session } } })
      },
    },
    layout: { beginNavigation: () => nav.signal },
    sidebarRight: { mounted: { getSnapshot: () => 'original' } },
    uiWorkspace: { openSession: id => { log.push(id); nav.abort() } },
  }
  const chats = scope.helpers.readerChats(ctx)
  const view = { ids: ['a', 'b'], active: 'b', width: 57, rate: 1.5, playback: { b: 'p2' }, translated: true,
    positions: { a: { id: 'p1', offset: 20 }, b: { id: 'p2', sectionId: 's2', offset: -31 } } }
  const snapshot = { view, papers: [{ id: 'a' }, { id: 'b', title: 'Test paper' }], lang: 'zh', translateAll: true,
    translations: { 'b\u001fzh\u001fp2': { block: { text: '译文' }, redoing: true }, 'a\u001fzh\u001fp1': { retrying: true } } }
  const start = () => chats.start('original', () => snapshot, new AbortController().signal, () => log.push('persist'))
  return { chats, view, snapshot, start, stored, log, scope, plugin, items, session, ctx, nav }
}

test('new chat uses a fresh reader, prepares its first turn before navigation and ignores duplicate clicks', async () => {
  const { plugin, start, view, scope, chats, log, stored, snapshot } = harness()
  for (const key of ['sessions', 'workspaces', 'uiWorkspace', 'layout']) assert.ok(plugin.inject.includes(key))
  for (const key of ['api-session-controller', 'api-workspace-controller', 'client-ui-workspace', 'client-ui-layout']) {
    assert.ok(manifest.dsh.client.inject.includes(`@deepseek-ai/dsh-${key}`))
  }
  await Promise.all([start(), start()])
  assert.deepEqual(log, [
    { workspaceId: 'work', agentPreset: 'arxiv-reader' },
    { action: 'inherit_reader', sessionId: 'original', targetSessionId: 'fresh', ids: ['a', 'b'], paperId: 'b', sectionId: 's2', blockId: 'p2', language: 'zh' },
    'persist', 'fresh',
  ])
  for (const id of ['original', 'fresh']) assert.deepEqual(plain(scope.helpers.loadTabs(id)), view)
  assert.equal(stored.size, 2)
  assert.equal(chats.pendingFor('original'), null)
  const handoff = chats.pendingFor('fresh')
  assert.equal(handoff.papers, snapshot.papers)
  assert.deepEqual(plain(handoff.translations), { 'b\u001fzh\u001fp2': { block: { text: '译文' } } })
  chats.consumed('fresh')
  assert.equal(chats.pendingFor('fresh'), null)
})

test('ungrouped chats use the live working directory, not the original header, even without storage', async () => {
  const { items, scope, start, chats, log, view } = harness()
  items.length = 0
  delete scope.localStorage
  view.translated = false
  await start()
  assert.deepEqual(log[0], { cwd: '/moved', agentPreset: 'arxiv-reader' })
  assert.equal(log[1].language, null)
  assert.equal(chats.pendingFor('fresh').view, view)
  assert.equal(log.at(-1), 'fresh')
})

test('a position change during handoff reaches the Host before the first question', async () => {
  const { scope, view, start, log, chats } = harness()
  const send = scope.fetch
  scope.fetch = async (...args) => {
    const response = await send(...args)
    view.positions.b = { id: 'p3', sectionId: 's3', offset: -12 }
    return response
  }
  await start()
  assert.deepEqual(log[2], { action: 'position', sessionId: 'fresh', paperId: 'b', sectionId: 's3', blockId: 'p3', language: 'zh' })
  assert.equal(chats.pendingFor('fresh').view.positions.b.id, 'p3')
  assert.equal(log.at(-1), 'fresh')
})

test('navigation elsewhere, failure to open, or rejected handoff never replaces the original chat', async () => {
  for (const failure of ['navigation', 'open', 'inherit']) {
    const { session, log, start, nav, chats, scope, stored } = harness()
    if (failure === 'navigation') {
      const calling = start(); nav.abort(); await calling
    } else if (failure === 'open') {
      session.openState = 'error'
      await assert.rejects(start(), /unavailable/)
    } else {
      scope.fetch = async () => ({ ok: false, json: async () => ({ error: { code: 'reader_conflict' } }) })
      await assert.rejects(start(), { code: 'inheritFailed' })
    }
    assert.equal(stored.size, 0)
    assert.equal(chats.pendingFor('fresh'), null)
    assert.equal(log.includes('fresh'), false)
  }
})

const speechPaper = parsePaperHtml(`<article><h1>Example</h1><section id="S1"><h2>Introduction</h2>
  <p id="p1">First paragraph.</p><ul><li><p id="p2">Second paragraph.</p></li></ul></section></article>`, '2406.13352v3')
const speechArgs = { sessionId: 'original', paperId: speechPaper.id, blockId: 'p1', language: null, prefetch: false }
const speechJob = { sectionId: 'S1', block: speechPaper.sections[0].blocks[0] }
const missing = () => Response.json({ error: { code: 'no_block' } }, { status: 404 })

test('speech reopens a forgotten Host tab once, restores the viewport, and only synthesizes once per passage', async () => {
  const { scope, log } = harness()
  const agent = { id: 'original', session: {}, model: { current: () => ({ provider: 'test', model: 'test' }) } }
  const calls = []
  const service = createReaderService({
    agents: { get: id => id === agent.id ? agent : undefined }, agentPresets: { presetForSession: () => 'arxiv-reader' },
    workspaceRegistry: { resolveBySession: () => undefined }, get: key => key === 'credentials' ? { resolve: async () => ({ value: 'mock' }) } : undefined,
  }, {}, {
    fetchPaper: async id => { assert.equal(id, speechPaper.id); return speechPaper },
    generate: async (_ctx, { prompt }) => prompt.includes('"targetLanguage"') ? '译文' : 'Narrated.',
    tts: async ({ language }) => { calls.push(language); return Buffer.from('audio') },
  })
  scope.fetch = async (_url, { body, signal }) => {
    const args = JSON.parse(body)
    log.push(args)
    try { return Response.json(await service.dispatch(args, signal)) }
    catch (error) { return Response.json({ error: { code: error.code } }, { status: error.status ?? 500 }) }
  }
  const jobs = [{ id: 'paper:title', type: 'section-title', inlines: [{ type: 'text', text: speechPaper.title }] },
    ...scope.helpers.sectionUnits(speechPaper.sections[0])]
  assert.deepEqual(jobs.map(b => b.id), ['paper:title', 'S1:heading', 'p1', 'p2'])
  const position = { sectionId: 'S1', blockId: 'p1' }
  for (const block of jobs) {
    service.state.forget(agent.id)
    log.length = 0
    const language = block.id === 'p2' ? 'zh' : null
    const args = { ...speechArgs, blockId: block.id, language }
    const audio = await scope.helpers.requestSpeech(args, { sectionId: 'S1', block },
      { cancel: new AbortController(), foreground: true }, () => position)
    assert.equal(Buffer.from(audio.waves[0], 'base64').toString(), 'audio')
    const speech = { ...args, action: 'speech', sourceFingerprint: scope.helpers.fingerprintOf(block) }
    assert.deepEqual(log, [speech, { action: 'paper', sessionId: agent.id, paper: speechPaper.id },
      { action: 'position', sessionId: agent.id, paperId: speechPaper.id, ...position, language }, speech])
    assert.equal(service.state.snapshot(agent.id, 1).blockId, 'p1')
  }
  assert.deepEqual(calls, [undefined, undefined, undefined, 'zh'])
  log.length = 0
  await scope.helpers.requestSpeech(speechArgs, speechJob, { cancel: new AbortController(), foreground: true }, () => null)
  assert.deepEqual(log.map(r => r.action), ['speech'])

  // A refresh may leave an updated paper registered under the same ID. Both
  // a manual retry and a subsequent prefetch must reject the stale selection.
  const updated = structuredClone(speechPaper)
  updated.sections[0].blocks[0].inlines[0].text = 'Changed text.'
  service.state.open(agent.id, updated)
  for (const prefetch of [false, true]) {
    await assert.rejects(scope.helpers.requestSpeech({ ...speechArgs, prefetch }, speechJob,
      { cancel: new AbortController(), foreground: !prefetch }, () => null), { code: 'speech_passage', status: 409 })
  }
  assert.equal(calls.length, 5)
  assert.deepEqual(log.map(r => r.action), ['speech', 'speech', 'speech'])
})

test('missing passage recovery is bounded and never reads a changed revision or different text', async () => {
  const { scope, log } = harness()
  const changed = structuredClone(speechPaper)
  changed.sections[0].blocks[0].inlines[0].text = 'Not the selected text.'
  for (const restored of [changed, { ...speechPaper, id: '2406.13352v4' }, { ...speechPaper, sections: [] }, speechPaper]) {
    log.length = 0
    scope.fetch = async (_url, { body }) => {
      const { action } = JSON.parse(body)
      log.push(action)
      return action === 'paper' ? Response.json(restored) : missing()
    }
    await assert.rejects(scope.helpers.requestSpeech(speechArgs, speechJob, { cancel: new AbortController(), foreground: true }, () => null), { code: 'no_block' })
    assert.deepEqual(log, restored === speechPaper ? ['speech', 'paper', 'speech'] : ['speech', 'paper'])
  }
  assert.equal(scope.helpers.speechError({ code: 'no_block' }, key => key), 'speech_passage')
})

test('background preloads, canceled restores and TTS errors do not trigger extra speech calls', async () => {
  const { scope, log } = harness()
  const pending = { cancel: new AbortController(), foreground: false }
  const speak = () => scope.helpers.requestSpeech({ ...speechArgs, prefetch: true }, speechJob, pending, () => null)
  scope.fetch = async (_url, { body }) => { log.push(JSON.parse(body).action); return missing() }
  await assert.rejects(speak(), { code: 'no_block' })
  assert.deepEqual(log, ['speech'])
  pending.foreground = true
  log.length = 0
  scope.fetch = async (_url, { body }) => { log.push(JSON.parse(body).action); return Response.json({ error: { code: 'tts_timeout' } }, { status: 504 }) }
  await assert.rejects(speak(), { code: 'tts_timeout' })
  assert.deepEqual(log, ['speech'])
  log.length = 0
  scope.fetch = async (_url, { body }) => {
    const { action } = JSON.parse(body)
    log.push(action)
    if (action !== 'paper') return missing()
    pending.cancel.abort()
    return Response.json(speechPaper)
  }
  await assert.rejects(speak(), { name: 'AbortError' })
  assert.deepEqual(log, ['speech', 'paper'])
})

test('image requests use the existing authenticated reader endpoint and handle binary and JSON responses', async () => {
  const { scope } = harness()
  const args = { sessionId: 'original', paperId: '2505.09388v1', src: 'https://arxiv.org/html/2505.09388v1/posttrain_pipeline.svg' }
  const { signal } = new AbortController()
  const download = () => scope.helpers.request('image', args, signal)
  scope.fetch = async (url, init) => {
    assert.equal(url, '/dsh-arxiv-reader/v1')
    assert.equal(init.signal, signal)
    assert.equal(init.method, 'POST')
    assert.equal(init.credentials, 'same-origin')
    assert.equal(init.headers['x-dsh-arxiv-reader'], '1')
    assert.deepEqual(JSON.parse(init.body), { ...args, action: 'image' })
    return new Response('<svg/>', { headers: { 'content-type': 'image/svg+xml' } })
  }
  const blob = await download()
  assert.equal(blob.type, 'image/svg+xml')
  assert.equal(await blob.text(), '<svg/>')
  scope.fetch = async () => new Response('<html/>', { headers: { 'content-type': 'text/html' } })
  await assert.rejects(download(), /Unexpected image format/)
  scope.fetch = async () => Response.json({ error: { code: 'too_large' } }, { status: 413 })
  await assert.rejects(download(), { code: 'too_large', status: 413 })
})

const original = 'https://arxiv.org/html/2406.13352v3/overview.svg'
function imagePlan() {
  const { scope } = harness()
  const events = []
  const plan = scope.helpers.imageLoadPlan(original, src => events.push(src), reason => events.push(reason))
  return { plan, events }
}

test('only the original paper on arxiv.org is eligible for direct image loading', () => {
  const { scope } = harness()
  const check = src => scope.helpers.originalImageUrl('2406.13352v3', src)
  assert.equal(check(original), original)
  for (const bad of [original.replace('v3', 'v2'), original.replace('arxiv.org', 'example.org'),
    original.replace('overview', '../other'), original + '?x', 'javascript:bad', 'data:image/svg+xml,bad']) assert.equal(check(bad), null)
})

test('a Host timeout switches to the original once, and a late error never removes a loaded image', () => {
  const { plan, events } = imagePlan()
  plan.failed('imageTimeout')
  plan.direct()
  assert.equal(plan.loaded(original), true)
  plan.failed('imageNetwork')
  plan.ready('blob:late')
  assert.deepEqual(events, [original])
  const retry = imagePlan()
  retry.plan.failed('imageTimeout')
  retry.plan.broken(original)
  assert.deepEqual(retry.events, [original, 'imageTimeout'])
})

test('a slow Host can still win when direct loading stalls, fails or finishes late', () => {
  const { plan, events } = imagePlan()
  plan.direct()
  plan.broken(original)
  plan.ready('blob:host')
  assert.equal(plan.loaded('blob:host'), true)
  assert.deepEqual(events, [original, null, 'blob:host'])
  const race = imagePlan()
  race.plan.direct()
  race.plan.ready('blob:host')
  assert.equal(race.plan.loaded(original), false)
  race.plan.broken(original)
  race.plan.broken('blob:host')
  assert.equal(race.plan.loaded(original), true)
  assert.deepEqual(race.events, [original, 'blob:host', original])
})

test('cache hits stay local, decode failures fall back, and size errors are not retried', () => {
  const cached = imagePlan()
  cached.plan.ready('blob:cached')
  cached.plan.loaded('blob:cached')
  cached.plan.direct()
  assert.deepEqual(cached.events, ['blob:cached'])
  const broken = imagePlan()
  broken.plan.ready('blob:bad')
  broken.plan.broken('blob:bad')
  broken.plan.broken(original)
  assert.deepEqual(broken.events, ['blob:bad', original, 'imageDecode'])
  const large = imagePlan()
  large.plan.failed('imageSize')
  large.plan.direct()
  assert.deepEqual(large.events, ['imageSize'])
})

test('old tab records and malformed bookmarks restore with safe defaults', () => {
  const { scope, stored } = harness()
  stored.set('dsh.arxiv-tabs.original', JSON.stringify({ ids: ['a', 'b'], active: 'b' }))
  assert.deepEqual(plain(scope.helpers.loadTabs('original')), {
    ids: ['a', 'b'], active: 'b', width: 60, rate: 1, translated: false, positions: {}, playback: {},
  })
  stored.set('dsh.arxiv-tabs.fresh', '{')
  assert.equal(scope.helpers.loadTabs('fresh').active, null)
})
