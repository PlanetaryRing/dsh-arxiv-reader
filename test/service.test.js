import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createReaderService, validateSettings, WorkQueue } from '../service.js'
import { ReaderState } from '../reader-state.js'
import { apply as applyTools } from '../reader-tools.js'
import { apply as applyHost } from '../index.js'
import { createDeepSeekTts, createMediaCache, translationPlan } from '../media.js'
import { EventEmitter } from 'node:events'
import { mkdtemp, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { normalizeArxivInput, parsePaperHtml } from '../paper.js'

const fixture = {
  id: '2401.01234v2', title: 'First paper', absUrl: 'https://arxiv.org/abs/2401.01234v2', htmlUrl: 'https://arxiv.org/html/2401.01234v2',
  sections: [{ id: 's1', level: 1, title: 'Context', blocks: [{ id: 'p1', type: 'paragraph', inlines: [{ type: 'text', text: 'Hello' }] }] }],
}
const other = { ...fixture, id: '2401.01235v1', title: 'Second paper' }
const cachePaper = {
  id: '2402.00001v1', title: 'Cached paper', absUrl: 'https://arxiv.org/abs/2402.00001v1', htmlUrl: 'https://arxiv.org/html/2402.00001v1',
  sections: [{
    id: 'c1', level: 1, title: 'Intro', blocks: [
      { id: 'cp1', type: 'paragraph', inlines: [{ type: 'text', text: 'Alpha' }] },
      { id: 'ct1', type: 'table', caption: [{ type: 'text', text: 'Caption' }], rows: [
        [{ header: true, inlines: [{ type: 'text', text: 'Head' }] }],
        [{ header: false, inlines: [{ type: 'text', text: 'Cell' }] }],
      ] },
      { id: 'cf1', type: 'figure', caption: [{ type: 'text', text: 'Figure caption' }], images: [{ src: 'https://example.invalid/f.png', alt: 'figure' }] },
      { id: 'cm1', type: 'math', math: { text: 'x^2', mathml: null }, label: '1' },
      { id: 'cl1', type: 'list', ordered: false, items: [{ id: 'cli1', blocks: [{ id: 'cp2', type: 'paragraph', inlines: [{ type: 'text', text: 'Item' }] }] }] },
      { id: 'cpre', type: 'pre', inlines: [{ type: 'text', text: 'code sample' }] },
    ],
  }],
}
const otherCached = { ...cachePaper, id: '2402.00002v1', title: 'Second cached paper', absUrl: 'https://arxiv.org/abs/2402.00002v1', htmlUrl: 'https://arxiv.org/html/2402.00002v1' }
const allow = new AbortController().signal

function fakeHarness() {
  const reader = { id: 'reader', session: { preset: 'arxiv-reader' }, model: { current: () => ({ provider: 'fixture', model: 'm' }) } }
  const standard = { id: 'standard', session: { preset: 'standard' } }
  const agents = new Map([[reader.id, reader], [standard.id, standard]])
  const ctx = {
    agents: { get: id => agents.get(id), turnBoundaryOf: () => ({ lastTurn: 1 }) },
    agentPresets: { presetForSession: session => session.preset },
    workspaceRegistry: { resolveBySession: () => undefined },
    get: key => ({ credentials: { resolve: async () => ({ value: 'key-for-fixture' }), describe: async () => ({ configured: true }) } })[key],
  }
  return { ctx, reader }
}

test('settings validate language, signed-provider routing shape and bounds', () => {
  assert.equal(validateSettings({ targetLanguage: 'zh-hans', narrationModel: 'provider/m' }).targetLanguage, 'zh-Hans')
  assert.throws(() => validateSettings({ targetLanguage: 'not a language' }), /valid BCP/)
  assert.throws(() => validateSettings({ preload: 11 }), /preload/)
  assert.throws(() => validateSettings({ apiKey: 'secret' }), /Unknown/)
})

test('translation picker projects only usable routes from the shared GUI catalog', async () => {
  const { ctx } = fakeHarness()
  const model = { id: 'acme/translate', name: 'Writer', reasoning: { efforts: [] } }
  const group = id => ({ id, name: `Name ${id}`, models: [model] })
  let catalog = { groups: ['sdk-private', 'deepseek-official', 'deepseek-account', 'second'].map(group), failures: [{ id: 'broken', name: 'Broken', message: 'private provider exception' }] }
  ctx.get = key => key === 'modelController' ? { catalog: async () => catalog } : undefined
  const service = createReaderService(ctx, {})
  const list = () => service.dispatch({ action: 'list_translation_models' }, allow)
  assert.deepEqual(await list(), { providers: ['deepseek-account', 'deepseek-official', 'sdk-private', 'second'].map(id => ({ id, name: `Name ${id}`, models: [{ id: 'acme/translate', name: 'Writer' }] })) })
  catalog.groups = []
  await assert.rejects(list(), e => e.code === 'model_catalog_failed' && !e.message.includes('private provider exception'))
  catalog.failures = []
  assert.deepEqual(await list(), { providers: [] })
  ctx.get = () => undefined
  await assert.rejects(list(), { code: 'model_catalog_failed' })
})

test('save validates only new translation routes and does not mutate the conversation model', async () => {
  const { ctx, reader } = fakeHarness()
  const initialSelection = reader.model.current()
  let stored = { translationModel: 'retired/legacy' }, lookups = 0, writes = 0
  const catalog = { groups: [{ id: 'new', name: 'Provider', models: [{ id: 'vendor/m', name: 'Writer' }] }], failures: [] }
  ctx.fiber = { entry: {} }
  const originalGet = ctx.get
  ctx.get = key => key === 'configEditor' ? { edit: async (_entry, fn) => { stored = fn(stored); writes++ } }
    : key === 'modelController' ? { catalog: async () => { lookups++; return catalog } } : originalGet(key)
  const routes = []
  const service = createReaderService(ctx, stored, { generate: async (_ctx, { route }) => { routes.push(route); return 'Translated' } })
  const save = settings => service.dispatch({ action: 'save_settings', settings }, allow)
  assert.equal((await save({ translationPrompt: 'test', translationModel: stored.translationModel })).settings.translationModel, 'retired/legacy')
  assert.equal(lookups, 0)
  const result = await save({ translationModel: 'new/vendor/m' })
  assert.equal(result.settings.translationModel, 'new/vendor/m')
  assert.equal(lookups, 1)
  service.state.open(reader.id, fixture)
  const translate = () => service.dispatch({ action: 'translate', sessionId: reader.id, paperId: fixture.id, blockId: 'p1' }, allow)
  await translate()
  assert.deepEqual(routes, [{ provider: 'new', model: 'vendor/m' }])
  assert.deepEqual(reader.model.current(), initialSelection)
  catalog.failures.push({ id: 'offline', name: 'Offline', message: 'private failure' })
  await assert.rejects(save({ translationModel: 'offline/vendor/m' }), { code: 'model_catalog_failed' })
  await assert.rejects(save({ translationModel: 'removed/vendor/m' }), { code: 'translation_model_unavailable' })
  assert.equal(stored.translationModel, 'new/vendor/m')
  assert.equal(writes, 2)
  catalog.groups = []
  await save({ voice: 'tide' })
  await save({ translationModel: '' })
  assert.equal(lookups, 3)
  await translate()
  assert.deepEqual(routes[1], initialSelection)
})

test('a question keeps the admitted paper after tab switches and closure', () => {
  const state = new ReaderState()
  for (const paper of [fixture, other]) state.open('a', paper)
  state.update('a', { paperId: fixture.id, sectionId: 's1', blockId: 'p1' })
  const snapshot = state.snapshot('a', 7)
  assert.equal(snapshot.title, fixture.title)
  state.update('a', { paperId: other.id, sectionId: 's1' })
  state.close('a', fixture.id)
  assert.equal(state.inspect('a', 7, { action: 'section' }).blocks[0].text, 'Hello')
  assert.equal(state.inspect('a', 7, {}).id, fixture.id)
  assert.match(state.inspect('b', 7, {}).error, /no paper snapshot/i)
  state.snapshot('a', 8)
  assert.equal(state.inspect('a', 8, {}).id, other.id)
  assert.match(state.inspect('a', 7, {}).error, /no paper snapshot/i)
})

function handoffHarness(options = {}) {
  const { ctx, reader } = fakeHarness()
  const target = { id: 'new', session: { preset: 'arxiv-reader' } }
  const get = ctx.agents.get
  ctx.agents.get = id => id === target.id ? target : get(id)
  const boundary = { lastTurn: 0, openTurnStartSeq: null }
  ctx.agents.turnBoundaryOf = s => s === target.session ? boundary : { lastTurn: 1, openTurnStartSeq: null }
  ctx.workspaceRegistry.resolveBySession = () => ({ id: 'work', defaultEnvironmentId: 'env' })
  const service = createReaderService(ctx, {}, { fetchPaper: async () => assert.fail('unexpected download'), ...options })
  const inherit = (overrides = {}, signal = allow) => service.dispatch({
    action: 'inherit_reader', sessionId: reader.id, targetSessionId: target.id,
    ids: [fixture.id], paperId: fixture.id, sectionId: 's1', blockId: 'p1', language: 'zh', ...overrides,
  }, signal)
  return { ctx, reader, target, boundary, state: service.state, inherit }
}

test('new chat uses the submitted tab order and position without inheriting the source turn', async () => {
  const { reader, target, state, inherit } = handoffHarness()
  for (const paper of [fixture, other, cachePaper]) state.open(reader.id, paper)
  state.update(reader.id, { paperId: other.id })
  state.snapshot(reader.id, 1)
  state.close(reader.id, cachePaper.id)
  assert.deepEqual(await inherit({ ids: [other.id, fixture.id] }), { ok: true })
  assert.equal(state.paper(target.id, fixture.id), fixture)
  assert.match(state.inspect(target.id, 1).error, /no paper snapshot/i)
  state.snapshot(target.id, 1)
  assert.deepEqual(state.inspect(target.id, 1).position, { paperId: fixture.id, sectionId: 's1', blockId: 'p1', language: 'zh' })
  assert.deepEqual(state.inspect(target.id, 1, { action: 'open_tabs' }).map(p => p.id), [other.id, fixture.id])
  assert.equal(state.inspect(target.id, 1, { action: 'section' }).blocks[0].text, 'Hello')
  state.close(target.id, other.id)
  state.close(reader.id, fixture.id)
  assert.equal(state.paper(target.id, fixture.id), fixture)
  assert.equal(state.paper(reader.id, other.id), other)
  assert.equal(state.inspect(reader.id, 1).id, other.id)
  assert.equal(state.inspect(reader.id, 1, { action: 'open_tabs' }).length, 3)
  state.forget(reader.id)
  assert.equal(state.snapshot(target.id, 2).paperId, fixture.id)
})

test('repeated handoffs count shared paper bytes once and preserve the source at the session limit', async () => {
  const state = new ReaderState()
  const paper = { ...fixture, title: 'X'.repeat(2 * 1024 * 1024) }
  state.open('source', paper)
  state.update('source', { paperId: paper.id })
  state.snapshot('source', 7)
  for (let i = 0; i < 40; i++) {
    const tabs = await state.prepareTabs('source', [paper.id], () => assert.fail('source was evicted'))
    assert.ok(state.inherit('source', `copy${i}`, tabs, { paperId: paper.id }))
  }
  assert.equal(state.has('copy0'), false)
  assert.equal(state.has('copy1'), true)
  assert.equal(state.inspect('source', 7).id, paper.id)
})

test('handoff refuses other presets, different workspaces, started turns and existing reader state', async () => {
  const { reader, target, state, ctx, boundary, inherit } = handoffHarness()
  state.open(reader.id, fixture)
  await assert.rejects(inherit({ sessionId: 'standard' }), { code: 'no_reader_session' })
  await assert.rejects(inherit({ targetSessionId: 'standard' }), { code: 'no_reader_session' })
  await assert.rejects(inherit({ targetSessionId: reader.id }), { code: 'reader_conflict' })
  await assert.rejects(inherit({ ids: [fixture.id, fixture.id] }), { code: 'invalid_request' })
  await assert.rejects(inherit({ paperId: other.id }), { code: 'invalid_request' })
  const resolve = ctx.workspaceRegistry.resolveBySession
  ctx.workspaceRegistry.resolveBySession = id => ({ id, defaultEnvironmentId: `env-${id}` })
  ctx.workspaceRegistry.environments = { mainDirectory: () => process.cwd() } // Shared path, distinct workspaces.
  await assert.rejects(inherit(), { code: 'reader_conflict' })
  ctx.workspaceRegistry.resolveBySession = resolve
  boundary.lastTurn = 1
  await assert.rejects(inherit(), { code: 'reader_conflict' })
  boundary.lastTurn = 0; boundary.openTurnStartSeq = 1
  await assert.rejects(inherit(), { code: 'reader_conflict' })
  boundary.openTurnStartSeq = null
  assert.equal(state.has(target.id), false)
  state.open(target.id, other)
  await assert.rejects(inherit(), { code: 'reader_conflict' })
  assert.equal(state.paper(target.id, other.id), other)
  assert.equal(state.paper(target.id, fixture.id), undefined)
})

test('ungrouped handoff requires matching nonempty session directories, even with no tabs', async () => {
  const { reader, target, state, ctx, inherit } = handoffHarness()
  ctx.workspaceRegistry.resolveBySession = () => undefined
  const empty = { ids: [], paperId: null, language: null }
  await assert.rejects(inherit(empty), { code: 'reader_conflict' })
  reader.session.header = { cwd: '/one' }; target.session.header = { cwd: '/two' }
  await assert.rejects(inherit(empty), { code: 'reader_conflict' })
  target.session.header.cwd = reader.session.header.cwd
  assert.deepEqual(await inherit(empty), { ok: true })
  state.snapshot(target.id, 1)
  assert.deepEqual(state.inspect(target.id, 1, { action: 'open_tabs' }), [])
})

test('ungrouped handoff follows Host directory moves and refuses stale header matches', async () => {
  const { reader, target, ctx, inherit } = handoffHarness()
  ctx.workspaceRegistry.resolveBySession = () => undefined
  reader.session.header = { cwd: '/original' }
  target.session.header = { cwd: '/original' }
  const get = ctx.get
  ctx.get = key => key === 'workingDirectory'
    ? { get: session => session === reader.session ? '/moved' : session.header.cwd } : get(key)
  const empty = { ids: [], paperId: null }
  await assert.rejects(inherit(empty), { code: 'reader_conflict' })
  target.session.header.cwd = '/moved'
  assert.deepEqual(await inherit(empty), { ok: true })
})

test('reloading an evicted tab is atomic and rechecks the new chat after I/O', async () => {
  let restore = () => { throw new Error('offline') }
  const { reader, target, state, boundary, inherit } = handoffHarness({ fetchPaper: async id => {
    assert.equal(id, other.id)
    return restore()
  } })
  state.open(reader.id, fixture)
  const copy = () => inherit({ ids: [fixture.id, other.id] })
  await assert.rejects(copy(), /offline/)
  restore = () => ({ ...other, id: '2401.01235v2' })
  await assert.rejects(copy(), { code: 'reader_unavailable' })
  const cancel = new AbortController()
  restore = () => { cancel.abort(); return other }
  await assert.rejects(inherit({ ids: [fixture.id, other.id] }, cancel.signal), { name: 'AbortError' })
  restore = () => { boundary.lastTurn = 1; return other }
  await assert.rejects(copy(), { code: 'reader_conflict' })
  assert.equal(state.has(target.id), false)
  assert.equal(state.paper(reader.id, fixture.id), fixture)
  boundary.lastTurn = 0
  restore = () => other
  assert.deepEqual(await copy(), { ok: true })
  assert.equal(state.paper(target.id, other.id), other)
  assert.equal(state.paper(reader.id, other.id), undefined)
})

test('service keeps paper reads scoped to a reader session and reads the translated view', async () => {
  const { ctx } = fakeHarness()
  const words = []
  const service = createReaderService(ctx, { targetLanguage: 'zh' }, {
    fetchPaper: async () => fixture,
    generate: async (_ctx, { prompt, route }) => {
      assert.equal(route.model, 'm')
      if (prompt.includes('"targetLanguage"')) return '你好'
      assert.match(prompt, /你好/u)
      return '你好。'
    },
    tts: async ({ text, language, voice }) => { words.push([text, language, voice]); return Buffer.from('fake fixture bytes') },
  })
  await assert.rejects(service.dispatch({ action: 'paper', paper: fixture.id, sessionId: 'standard' }, allow), { code: 'no_reader_session' })
  await service.dispatch({ action: 'paper', paper: fixture.id, sessionId: 'reader' }, allow)
  const input = { sessionId: 'reader', paperId: fixture.id, blockId: 'p1' }
  const result = await service.dispatch({ action: 'translate', ...input }, allow)
  assert.equal(result.inlines[0].text, '你好')
  await assert.rejects(service.dispatch({ action: 'speech', ...input, language: 'fr' }, allow), { code: 'unsupported_language' })
  const audio = await service.dispatch({ action: 'speech', ...input, language: 'zh' }, allow)
  assert.equal(Buffer.from(audio.waves[0], 'base64').toString(), 'fake fixture bytes')
  assert.deepEqual(words, [['你好。', 'zh', 'stella']])
  assert.equal((await service.dispatch({ action: 'audio_stats', sessionId: 'reader' }, allow)).unavailable, true)
})

test('original-view narration distinguishes model errors from TTS errors without leaking provider text', async () => {
  const { ctx } = fakeHarness()
  const leaked = 'test-key-or-provider-message'
  let modelFailure, script = 'Valid spoken words.', status = 401, ttsCalls = 0
  const get = ctx.get
  ctx.get = key => key === 'llm' ? {
    async *stream() {
      if (modelFailure) { yield { type: 'finish', reason: { kind: 'error', failure: modelFailure } }; return }
      yield { type: 'text-delta', text: script }
      yield { type: 'finish', reason: { kind: 'stop' } }
    },
  } : get(key)
  const tts = createDeepSeekTts({ retries: 0, fetch: async () => {
    ttsCalls++
    if (status === 200) return new Response('not audio', { headers: { 'content-type': 'text/plain' } })
    if (status === 0) throw new Error(leaked, { cause: { code: 'ECONNRESET' } })
    return new Response(leaked, { status })
  } })
  const service = createReaderService(ctx, {}, { fetchPaper: async () => fixture, tts })
  const sessionId = 'reader'
  await service.dispatch({ action: 'paper', paper: fixture.id, sessionId }, allow)
  const speak = () => service.dispatch({ action: 'speech', sessionId, paperId: fixture.id, blockId: 'p1' }, allow)
  const check = code => assert.rejects(speak(), error => error.code === code && !error.message.includes(leaked))
  for (const [code, wanted] of [['AUTH', 'narration_auth'], ['RATE_LIMIT', 'narration_busy'], ['QUOTA', 'narration_quota'], ['TIMEOUT', 'narration_timeout'], ['UNKNOWN', 'narration_failed']]) {
    modelFailure = { code, message: leaked }
    await check(wanted)
  }
  modelFailure = undefined
  script = '# Not plain narration'
  await check('narration_output')
  assert.equal(ttsCalls, 0)
  script = '```text\nValid spoken words.\n```'
  for (const [response, wanted] of [[401, 'tts_auth'], [403, 'tts_forbidden'], [402, 'tts_balance'], [400, 'tts_input'], [429, 'tts_busy'], [503, 'tts_busy'], [504, 'tts_timeout'], [200, 'tts_audio_format'], [302, 'tts_network'], [0, 'tts_network']]) {
    status = response
    await check(wanted)
  }
  assert.equal(ttsCalls, 10)
})

test('clearing translations stops stalled workspace jobs and regenerates without stale results', async t => {
  const { ctx } = await cacheHarness(t)
  let started, finish, modelSignal, current = 'old translation', calls = 0
  const pending = new Promise(resolve => { started = resolve })
  const service = createReaderService(ctx, {}, {
    fetchPaper: async () => fixture,
    generate: async (_ctx, { signal, prompt }) => {
      calls++
      if (prompt.includes('"text":"Hello"') && current === 'stall') {
        modelSignal = signal
        started()
        return new Promise(resolve => { finish = resolve })
      }
      return current
    },
  })
  const sessionId = 'reader'
  await service.dispatch({ action: 'paper', paper: fixture.id, sessionId }, allow)
  const translate = (blockId) => service.dispatch({ action: 'translate', sessionId, paperId: fixture.id, blockId }, allow)
  assert.equal((await translate('paper:title')).inlines[0].text, 'old translation')
  assert.equal((await translate('paper:title')).inlines[0].text, 'old translation')
  assert.equal(calls, 1)
  current = 'stall'
  const rejected = assert.rejects(translate('p1'), { code: 'translation_reset' })
  await pending
  // The prompt layout also publishes its language-compatible index.
  assert.deepEqual(await service.dispatch({ action: 'clear_translations', sessionId }, allow), { removed: 2, persisted: true })
  await rejected
  assert.equal(modelSignal.aborted, true)
  current = 'fresh translation'
  assert.equal((await translate('p1')).inlines[0].text, 'fresh translation')
  finish('obsolete result')
  assert.equal((await translate('p1')).inlines[0].text, 'fresh translation')
  assert.equal((await translate('paper:title')).inlines[0].text, 'fresh translation')
  assert.equal(calls, 4)
})

test('only browser state is reset without a writable workspace', async () => {
  const { ctx } = fakeHarness()
  const service = createReaderService(ctx, {})
  assert.deepEqual(await service.dispatch({ action: 'clear_translations', sessionId: 'reader' }, allow), { removed: 0, persisted: false })
  await assert.rejects(service.dispatch({ action: 'clear_translations', sessionId: 'standard' }, allow), { code: 'no_reader_session' })
})

test('foreground work precedes queued preload and canceled loads are not executed', async () => {
  const queue = new WorkQueue(1)
  const order = []
  let unblock
  const running = queue.run(() => new Promise(resolve => { unblock = resolve }), allow)
  await Promise.resolve()
  const canceled = new AbortController()
  const dropped = queue.run(() => order.push('dropped'), canceled.signal, true)
  const pending = queue.run(() => order.push('preload'), allow, true)
  const priority = queue.run(() => order.push('current'), allow)
  canceled.abort()
  await assert.rejects(dropped, { name: 'AbortError' })
  unblock()
  await Promise.all([running, pending, priority])
  assert.deepEqual(order, ['current', 'preload'])
})

test('preset tool pins paper state at admitted steps and rejects other sessions', async () => {
  const { ctx, reader } = fakeHarness()
  const state = new ReaderState()
  state.open('reader', fixture)
  state.update('reader', { paperId: fixture.id })
  let hook, tool
  Object.assign(ctx, {
    arxivReader: { state }, on: (_event, fn) => { hook = fn }, effect: fn => fn(), tools: { register: value => { tool = value } },
  })
  applyTools(ctx)
  const decision = { kind: 'enter', messages: [] }
  assert.equal(await hook({ agent: reader, turn: 1, step: 1, signal: allow }, async () => decision), decision)
  assert.equal(JSON.parse((await tool.execute({}, { agent: reader, signal: allow })).result).id, fixture.id)
  state.open('reader', other)
  state.update('reader', { paperId: other.id })
  await hook({ agent: reader, turn: 1, step: 2, signal: allow }, async () => decision)
  assert.equal(JSON.parse((await tool.execute({}, { agent: reader, signal: allow })).result).id, fixture.id)
  await hook({ agent: reader, turn: 2, step: 3, signal: allow }, async () => decision)
  assert.equal(state.inspect('reader', 2, {}).id, other.id)
  await assert.rejects(tool.execute({}, { agent: ctx.agents.get('standard'), signal: allow }), /require an arXiv reader/)
})

test('paper tool enforces bounds outside the DSH 0.4 schema subset', async () => {
  const { ctx, reader } = fakeHarness()
  let tool
  applyTools({ ...ctx, arxivReader: { state: new ReaderState() }, on() {}, effect: fn => fn(), tools: { register: value => { tool = value } } })
  const query = args => tool.execute(args, { agent: reader, signal: allow })
  assert.doesNotMatch(JSON.stringify(tool.parameters), /"(maxLength|minimum|maximum)":/)
  await query({ offset: 100000, limit: 12, paperId: 'a'.repeat(200) })
  for (const args of [{ offset: -1 }, { offset: 100001 }, { limit: 0 }, { limit: 13 }, { limit: 1.5 },
    ...['paperId', 'sectionId', 'blockId'].map(key => ({ [key]: 'a'.repeat(201) }))]) {
    await assert.rejects(query(args), /Invalid paper query/)
  }
})

test('HTTP route requires authenticated owner and script-only requests and releases on unload', async () => {
  const { ctx } = fakeHarness()
  let route, service, dispose, unregistered = false
  const get = ctx.get
  ctx.get = key => key === 'llm' ? { async *stream() {
    yield { type: 'finish', reason: { kind: 'error', failure: { code: 'AUTH', message: 'private-provider-data' } } }
  } } : get(key)
  Object.assign(ctx, {
    provide(_key, value) { service = value }, on() {}, effect: fn => { dispose = fn() },
    webServer: { register(value) { route = value; return () => { unregistered = true } } },
  })
  applyHost(ctx)
  assert.equal(route.auth, 'required')
  const req = (headers = {}, data = { action: 'settings' }) => ({
    method: 'POST', headers, async *iterator() { yield Buffer.from(JSON.stringify(data)) },
  })
  const res = () => Object.assign(new EventEmitter(), { writeHead(status) { this.status = status; return this }, end(body) { this.body = JSON.parse(body); this.writableEnded = true } })
  const owner = { principal: { kind: 'owner' }, signal: allow }
  const headers = { 'content-type': 'application/json', 'x-dsh-arxiv-reader': '1' }
  for (const [peer, supplied, expected] of [[null, headers, 403], [owner, { ...headers, 'sec-fetch-site': 'cross-site' }, 405], [owner, headers, 200]]) {
    const response = res()
    await route.handler(req(supplied), response, peer)
    assert.equal(response.status, expected)
    if (expected === 200) assert.equal(response.body.settings.voice, 'stella')
  }
  service.state.open('reader', fixture)
  const speechResponse = res()
  await route.handler(req(headers, { action: 'speech', sessionId: 'reader', paperId: fixture.id, blockId: 'p1' }), speechResponse, owner)
  assert.equal(speechResponse.status, 502)
  assert.deepEqual(speechResponse.body, { error: { code: 'narration_auth', message: 'The narration model rejected authentication.' } })
  dispose()
  assert.equal(unregistered, true)
})

async function cacheHarness(t) {
  const temp = await mkdtemp(path.join(process.cwd(), '.reader-cache-test-'))
  t.after(() => rm(temp, { recursive: true, force: true }))
  const dir = await realpath(temp)
  const { ctx, reader } = fakeHarness()
  const workspace = { id: 'work', defaultEnvironmentId: 'env' }
  ctx.workspaceRegistry.resolveBySession = id => id === reader.id ? workspace : undefined
  ctx.workspaceRegistry.environments = { mainDirectory: id => id === 'env' ? dir : undefined }
  const policy = { workspaceRoot: dir, mode: 'workspace-write' }
  const originalGet = ctx.get
  ctx.get = key => key === 'sandboxPolicy' ? { resolve: () => policy } : originalGet(key)
  return { ctx, reader, dir, policy }
}

test('0.4 cache tracks the main environment directory and requires a current write grant', async t => {
  const { ctx, reader, dir, policy } = await cacheHarness(t)
  const { dir: second } = await cacheHarness(t)
  let root = dir
  ctx.workspaceRegistry.environments.mainDirectory = id => {
    if (id !== 'env' || !root) throw new Error('Missing environment')
    return root
  }
  let calls = 0
  const service = createReaderService(ctx, {}, { generate: async () => `translation ${++calls}` })
  service.state.open(reader.id, fixture)
  const request = action => service.dispatch({ action, sessionId: reader.id, paperId: fixture.id, blockId: 'p1' }, allow)
  const text = async () => (await request('translate')).inlines[0].text
  assert.equal(await text(), 'translation 1')
  root = second
  assert.equal((await request('translation_stats')).unavailable, true)
  assert.equal(await text(), 'translation 2')
  assert.deepEqual(await readdir(second), [])
  policy.additionalWritableRoots = [second]
  assert.equal(await text(), 'translation 3')
  assert.equal(await text(), 'translation 3')
  policy.mode = 'read-only'
  assert.equal((await request('audio_stats')).unavailable, true)
  assert.equal((await request('clear_translations')).persisted, false)
  policy.mode = 'danger-full-access'
  assert.equal(await text(), 'translation 3')
  assert.equal((await request('clear_translations')).persisted, true)
  root = dir
  assert.equal(await text(), 'translation 1') // Clearing the new root left the old one untouched.
  root = null
  assert.equal((await request('translation_stats')).unavailable, true)
  assert.equal(await text(), 'translation 4')
})

const languageLabel = (language) => {
  const name = new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' }).of(language)
  return name ? `${name} (${language})` : language
}

test('translation cache settings validate, default and reject unknown keys', () => {
  const defaults = validateSettings({})
  assert.equal(defaults.translationCacheEnabled, true)
  assert.equal(defaults.translationCacheStorage, 'both')
  assert.equal(defaults.translationCacheMatch, 'prompt')
  assert.equal(defaults.translationCacheMiB, 64)
  assert.equal(defaults.translationCacheTtlDays, 0)
  assert.equal(defaults.translationPrefetchSections, 1)
  const merged = validateSettings({ voice: 'tide' })
  assert.equal(merged.voice, 'tide')
  assert.equal(merged.translationCacheEnabled, true)
  assert.equal(merged.translationPrefetchSections, 1)
  for (const value of [11, -1, 1.5, '1', null]) {
    assert.throws(() => validateSettings({ translationPrefetchSections: value }), /prefetch/)
  }
  assert.equal(validateSettings({ translationPrefetchSections: 0 }).translationPrefetchSections, 0)
  assert.equal(validateSettings({ translationPrefetchSections: 3 }).translationPrefetchSections, 3)
  assert.equal(validateSettings({ translationPrefetchSections: 10 }).translationPrefetchSections, 10)
  for (const patch of [
    { translationCacheEnabled: 'yes' }, { translationCacheStorage: 'disk' }, { translationCacheMatch: 'model' },
    { translationCacheMiB: 3 }, { translationCacheMiB: 1025 }, { translationCacheTtlDays: -1 }, { translationCacheTtlDays: 366 },
    { translationCacheMiB: 4.5 }, { unknownCacheOption: true },
  ]) {
    assert.throws(() => validateSettings(patch), /translation cache|Unknown/)
  }
  assert.equal(validateSettings({ translationCacheStorage: 'workspace', translationCacheMatch: 'strict', translationCacheMiB: 1024, translationCacheTtlDays: 365 }).translationCacheMatch, 'strict')
})

test('cached translations batch-hit without model calls and force regenerates', async t => {
  const { ctx, dir } = await cacheHarness(t)
  let calls = 0
  const service = createReaderService(ctx, { translationCacheMatch: 'prompt' }, {
    fetchPaper: async () => cachePaper,
    generate: async () => { calls++; return `译${calls}` },
  })
  const sessionId = 'reader'
  await service.dispatch({ action: 'paper', paper: cachePaper.id, sessionId }, allow)
  const translate = (blockId, extra = {}) => service.dispatch({ action: 'translate', sessionId, paperId: cachePaper.id, blockId, ...extra }, allow)
  assert.equal((await translate('paper:title')).inlines[0].text, '译1')
  assert.equal((await translate('cp1')).inlines[0].text, '译2')
  assert.equal(calls, 2)
  const info = await service.dispatch({ action: 'cached_translations', sessionId, paperId: cachePaper.id, language: 'zh' }, allow)
  assert.equal(calls, 2)
  assert.equal(info.workspaceAvailable, true)
  assert.equal(info.cacheEnabled, true)
  assert.equal(info.storage, 'both')
  assert.match(info.cacheSignature, /^[0-9a-f]{64}$/)
  const blocks = new Map(info.blocks.map(({ id, block }) => [id, block]))
  assert.equal(blocks.get('paper:title').inlines[0].text, '译1')
  assert.equal(blocks.get('cp1').inlines[0].text, '译2')
  assert.equal(info.cachedCount, 2)
  assert.equal(info.cachedCount, info.blocks.length)
  assert.ok(info.totalCount > 2)
  // A table is cached only when the caption and every translated cell resolved.
  const stats = await service.dispatch({ action: 'translation_stats', sessionId }, allow)
  assert.equal(stats.unavailable, false)
  assert.equal(stats.limitBytes, 64 * 1024 * 1024)
  assert.equal(stats.entries, 4)
  assert.ok(stats.bytes > 0)
  assert.equal(stats.papers, 1)
  assert.equal((await service.dispatch({ action: 'cached_translations', sessionId, paperId: cachePaper.id, language: 'zh' }, allow)).cachedCount, 2)
})

test('translation match modes decide whether a model switch reuses the cache', async t => {
  for (const [match, expected] of [['prompt', 1], ['language', 1], ['strict', 2]]) {
    const { ctx, reader } = await cacheHarness(t)
    let calls = 0
    const service = createReaderService(ctx, { translationCacheMatch: match }, {
      fetchPaper: async () => fixture,
      generate: async () => { calls++; return `译${calls}` },
    })
    const sessionId = 'reader'
    await service.dispatch({ action: 'paper', paper: fixture.id, sessionId }, allow)
    const translate = () => service.dispatch({ action: 'translate', sessionId, paperId: fixture.id, blockId: 'paper:title' }, allow)
    assert.equal((await translate()).inlines[0].text, '译1')
    reader.model.current = () => ({ provider: 'fixture', model: 'm2' })
    assert.equal((await translate()).inlines[0].text, match === 'strict' ? '译2' : '译1')
    assert.equal(calls, expected)
  }
})

test('translation cache reads prompt and exact layouts across services', async t => {
  const { ctx } = await cacheHarness(t)
  let calls = 0
  const build = (settings) => createReaderService(ctx, settings, {
    fetchPaper: async () => fixture,
    generate: async () => { calls++; return `译${calls}` },
  })
  const sessionId = 'reader'
  const exact = build({ translationCacheMatch: 'strict' })
  await exact.dispatch({ action: 'paper', paper: fixture.id, sessionId }, allow)
  assert.equal((await exact.dispatch({ action: 'translate', sessionId, paperId: fixture.id, blockId: 'paper:title' }, allow)).inlines[0].text, '译1')
  // A looser mode still reads the previous version 2 entry for the same request.
  const compatible = build({ translationCacheMatch: 'language' })
  await compatible.dispatch({ action: 'paper', paper: fixture.id, sessionId }, allow)
  assert.equal((await compatible.dispatch({ action: 'translate', sessionId, paperId: fixture.id, blockId: 'paper:title' }, allow)).inlines[0].text, '译1')
  assert.equal(calls, 1)
  const prompt = build({ translationCacheMatch: 'prompt', translationPrompt: 'Prefer short sentences.' })
  await prompt.dispatch({ action: 'paper', paper: fixture.id, sessionId }, allow)
  assert.equal((await prompt.dispatch({ action: 'translate', sessionId, paperId: fixture.id, blockId: 'paper:title' }, allow)).inlines[0].text, '译2')
  // A changed prompt generates anew under the prompt layout.
  const changed = build({ translationCacheMatch: 'prompt', translationPrompt: 'Use formal wording.' })
  await changed.dispatch({ action: 'paper', paper: fixture.id, sessionId }, allow)
  assert.equal((await changed.dispatch({ action: 'translate', sessionId, paperId: fixture.id, blockId: 'paper:title' }, allow)).inlines[0].text, '译3')
  // The language layout ignores the prompt and reuses the shared index.
  const language = build({ translationCacheMatch: 'language', translationPrompt: 'Anything at all.' })
  await language.dispatch({ action: 'paper', paper: fixture.id, sessionId }, allow)
  assert.equal((await language.dispatch({ action: 'translate', sessionId, paperId: fixture.id, blockId: 'paper:title' }, allow)).inlines[0].text, '译3')
  assert.equal(calls, 3)
})

test('force translation bypasses and then overwrites the workspace cache', async t => {
  const { ctx } = await cacheHarness(t)
  let calls = 0, response = 'first'
  const service = createReaderService(ctx, {}, {
    fetchPaper: async () => fixture,
    generate: async () => { calls++; return response },
  })
  const sessionId = 'reader'
  await service.dispatch({ action: 'paper', paper: fixture.id, sessionId }, allow)
  const translate = (force) => service.dispatch({ action: 'translate', sessionId, paperId: fixture.id, blockId: 'paper:title', force }, allow)
  assert.equal((await translate()).inlines[0].text, 'first')
  response = 'second'
  assert.equal((await translate(true)).inlines[0].text, 'second')
  assert.equal(calls, 2)
  assert.equal((await translate()).inlines[0].text, 'second')
  assert.equal(calls, 2)
})

test('partial table translations are not reported as cached blocks', async t => {
  const { ctx, dir } = await cacheHarness(t)
  const service = createReaderService(ctx, {}, { fetchPaper: async () => cachePaper, generate: async () => 'generated' })
  const sessionId = 'reader'
  await service.dispatch({ action: 'paper', paper: cachePaper.id, sessionId }, allow)
  const cache = createMediaCache({ workspaceRoot: dir })
  const table = cachePaper.sections[0].blocks[1]
  const write = async (tokens, value) => {
    const plan = translationPlan({ tokens, targetLanguage: languageLabel('zh'), route: { provider: 'fixture', model: 'm' }, prompt: undefined, cacheIdentity: [cachePaper.id, table.id], cacheMatch: 'prompt' })
    assert.equal(await cache.write('translation', plan.keys[0], value, { group: cachePaper.id }), true)
  }
  await write(table.caption, '译caption')
  await write(table.rows[0][0].inlines, '译head')
  const partial = await service.dispatch({ action: 'cached_translations', sessionId, paperId: cachePaper.id, language: 'zh' }, allow)
  assert.equal(partial.blocks.some(({ id }) => id === table.id), false)
  await write(table.rows[1][0].inlines, '译cell')
  const full = await service.dispatch({ action: 'cached_translations', sessionId, paperId: cachePaper.id, language: 'zh' }, allow)
  const { block } = full.blocks.find(({ id }) => id === table.id)
  assert.equal(block.caption[0].text, '译caption')
  assert.equal(block.rows[0][0].inlines[0].text, '译head')
  assert.equal(block.rows[1][0].inlines[0].text, '译cell')
})

test('clearing one paper keeps the other paper cached', async t => {
  const { ctx } = await cacheHarness(t)
  let calls = 0
  const service = createReaderService(ctx, {}, {
    fetchPaper: async id => (id === otherCached.id ? otherCached : cachePaper),
    generate: async () => { calls++; return `译${calls}` },
  })
  const sessionId = 'reader'
  await service.dispatch({ action: 'paper', paper: cachePaper.id, sessionId }, allow)
  await service.dispatch({ action: 'translate', sessionId, paperId: cachePaper.id, blockId: 'paper:title' }, allow)
  await service.dispatch({ action: 'paper', paper: otherCached.id, sessionId }, allow)
  await service.dispatch({ action: 'translate', sessionId, paperId: otherCached.id, blockId: 'paper:title' }, allow)
  const before = await service.dispatch({ action: 'translation_stats', sessionId }, allow)
  assert.equal(before.papers, 2)
  assert.equal(before.entries, 4)
  assert.deepEqual(await service.dispatch({ action: 'clear_translations', sessionId, paperId: cachePaper.id }, allow), { removed: 2, persisted: true })
  const after = await service.dispatch({ action: 'translation_stats', sessionId }, allow)
  assert.equal(after.entries, 2)
  assert.equal(after.papers, 1)
  const cleared = await service.dispatch({ action: 'cached_translations', sessionId, paperId: cachePaper.id, language: 'zh' }, allow)
  assert.equal(cleared.cachedCount, 0)
  const kept = await service.dispatch({ action: 'cached_translations', sessionId, paperId: otherCached.id, language: 'zh' }, allow)
  assert.equal(kept.cachedCount, 1)
  await service.dispatch({ action: 'clear_translations', sessionId }, allow)
  assert.equal((await service.dispatch({ action: 'translation_stats', sessionId }, allow)).entries, 0)
})

test('disabled or browser-only translation cache never touches workspace files', async t => {
  for (const settings of [{ translationCacheEnabled: false }, { translationCacheStorage: 'browser' }]) {
    const { ctx, dir } = await cacheHarness(t)
    let calls = 0
    const service = createReaderService(ctx, settings, {
      fetchPaper: async () => fixture,
      generate: async () => { calls++; return `译${calls}` },
    })
    const sessionId = 'reader'
    await service.dispatch({ action: 'paper', paper: fixture.id, sessionId }, allow)
    assert.equal((await service.dispatch({ action: 'translate', sessionId, paperId: fixture.id, blockId: 'paper:title' }, allow)).inlines[0].text, '译1')
    await assert.rejects(readdir(path.join(dir, '.dsh-arxiv-reader', 'translation')), { code: 'ENOENT' })
    const info = await service.dispatch({ action: 'cached_translations', sessionId, paperId: fixture.id, language: 'zh' }, allow)
    assert.equal(info.workspaceAvailable, false)
    assert.equal(info.cachedCount, 0)
    assert.match(info.cacheSignature, /^[0-9a-f]{64}$/)
    const stats = await service.dispatch({ action: 'translation_stats', sessionId }, allow)
    assert.equal(stats.unavailable, true)
    assert.equal(stats.bytes, 0)
    assert.equal(stats.limitBytes, 64 * 1024 * 1024)
  }
})

const illustrated = parsePaperHtml(`<article><h1>Graphics</h1><figure id="f1">
  <object type="image/svg+xml" data="chart.svg"></object><figcaption>Plot.</figcaption></figure>
  <ul><li><table><tr><td><a href="#f1"><em><img src="icon.svg"></em></a></td></tr></table></li></ul></article>`, fixture.id)
const imageInput = { action: 'image', sessionId: 'reader', paperId: illustrated.id, src: `${illustrated.htmlUrl}/chart.svg` }
const graphic = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>')
const imageResponse = () => new Response(graphic, { headers: { 'content-type': 'image/svg+xml' } })

test('images are scoped to the open paper, including nested cells, even without a writable workspace', async () => {
  const { ctx } = fakeHarness()
  const calls = []
  const service = createReaderService(ctx, {}, { fetchImage: async src => { calls.push(src); return imageResponse() } })
  const image = overrides => service.dispatch({ ...imageInput, ...overrides }, allow)
  await assert.rejects(image(), { code: 'no_image' })
  service.state.open('reader', illustrated)
  for (const src of ['https://example.invalid/x.svg', `${fixture.htmlUrl}/other.svg`, `${fixture.htmlUrl}/../fake.svg`,
    'https://arxiv.org/html/2401.01234v1/chart.svg', 'https://arxiv.org/html/2402.11111v2/chart.svg', '', null]) {
    await assert.rejects(image({ src }), { code: 'no_image' })
  }
  await assert.rejects(image({ sessionId: 'standard' }), { code: 'no_reader_session' })
  assert.equal(calls.length, 0)
  const icon = `${fixture.htmlUrl}/icon.svg`
  assert.deepEqual(await image({ src: icon }), { mime: 'image/svg+xml', bytes: graphic })
  assert.deepEqual(await image(), { mime: 'image/svg+xml', bytes: graphic })
  assert.deepEqual(calls, [icon, imageInput.src])
  service.state.close('reader', fixture.id)
  await assert.rejects(image(), { code: 'no_image' })
})

test('image requests coalesce, survive reopen offline and replace damaged files on retry', async t => {
  const { ctx, dir } = await cacheHarness(t)
  let downloads = 0, offline = false
  const open = () => {
    const service = createReaderService(ctx, {}, { fetchImage: async src => {
      assert.equal(src, imageInput.src)
      downloads++
      if (offline) throw new Error('offline')
      return imageResponse()
    } })
    service.state.open('reader', illustrated)
    return (force = false) => service.dispatch({ ...imageInput, force }, allow)
  }
  const first = open()
  const [a, b] = await Promise.all([first(), first()])
  assert.deepEqual(a, b)
  assert.equal(downloads, 1)
  const folder = path.join(dir, '.dsh-arxiv-reader', 'image')
  const files = await readdir(folder)
  assert.equal(files.length, 1)
  assert.match(files[0], /^[0-9a-f]{64}\.bin$/u)
  offline = true
  const next = open()
  assert.deepEqual(await next(), a)
  assert.equal(downloads, 1)
  await assert.rejects(next(true), { code: 'network_error' })
  assert.deepEqual(await next(), a) // Failed refresh did not overwrite a valid entry.
  await writeFile(path.join(folder, files[0]), '<html>not an image</html>')
  offline = false
  assert.deepEqual(await next(), a)
  assert.equal(downloads, 3)
  assert.deepEqual(await next(true), a)
  assert.equal(downloads, 4)
  assert.deepEqual(await open()(), a)
  assert.equal(downloads, 4)
})

test('image HTTP responses use authenticated POST, correct MIME, nosniff and raw bytes', async t => {
  const { ctx, dir } = await cacheHarness(t)
  t.mock.method(globalThis, 'fetch', () => assert.fail('expected a local cache hit'))
  let service, route
  Object.assign(ctx, {
    provide(_name, value) { service = value }, on() {}, effect(fn) { t.after(fn()) },
    webServer: { register(value) { route = value; return () => {} } },
  })
  applyHost(ctx)
  service.state.open('reader', illustrated)
  const cache = createMediaCache({ workspaceRoot: dir })
  await cache.write('image', [1, imageInput.src], graphic)
  for (const kind of ['guest', 'owner']) {
    const response = Object.assign(new EventEmitter(), {
      writeHead(status, headers) { Object.assign(this, { status, headers }); return this },
      end(body) { this.body = body; this.writableEnded = true },
    })
    await route.handler({ method: 'POST', headers: { 'content-type': 'application/json', 'x-dsh-arxiv-reader': '1' },
      async *iterator() { yield Buffer.from(JSON.stringify(imageInput)) },
    }, response, { principal: { kind }, signal: allow })
    if (kind === 'guest') { assert.equal(response.status, 403); continue }
    assert.equal(response.status, 200)
    assert.equal(response.headers['content-type'], 'image/svg+xml')
    assert.equal(response.headers['x-content-type-options'], 'nosniff')
    assert.match(response.headers['content-security-policy'], /sandbox/)
    assert.deepEqual(response.body, graphic)
  }
})

const cachedPaperHtml = '<!doctype html><html><body><article class="ltx_document"><h1 class="ltx_title_document">Cached paper</h1><p>Body text.</p></article></body></html>'

test('downloaded paper HTML is cached and reused without another request', async t => {
  const { ctx, dir } = await cacheHarness(t)
  const id = '2401.09999v1'
  let fetches = 0
  const service = createReaderService(ctx, {}, {
    fetchPaperHtml: async (requested) => {
      fetches++
      assert.equal(requested, id)
      return { html: cachedPaperHtml, ref: normalizeArxivInput(id) }
    },
  })
  const sessionId = 'reader'
  const open = () => service.dispatch({ action: 'paper', paper: id, sessionId }, allow)
  assert.equal((await open()).title, 'Cached paper')
  assert.equal(fetches, 1)
  service.state.close(sessionId, id)
  assert.equal((await open()).title, 'Cached paper')
  assert.equal(fetches, 1)
  const paperDir = path.join(dir, '.dsh-arxiv-reader', 'paper')
  const files = await readdir(paperDir)
  assert.equal(files.length, 1)
  // A damaged cache entry is ignored and replaced by a fresh download.
  await writeFile(path.join(paperDir, files[0]), 'not gzip')
  service.state.close(sessionId, id)
  assert.equal((await open()).title, 'Cached paper')
  assert.equal(fetches, 2)
})

test('resolving an unversioned ID also seeds the versioned paper cache', async t => {
  const { ctx, dir } = await cacheHarness(t)
  const versioned = '2401.09999v2'
  let fetches = 0
  const service = createReaderService(ctx, {}, {
    fetchPaperHtml: async (requested) => {
      fetches++
      assert.ok(requested === '2401.09999' || requested === versioned)
      return { html: cachedPaperHtml, ref: normalizeArxivInput(versioned) }
    },
  })
  const sessionId = 'reader'
  assert.equal((await service.dispatch({ action: 'paper', paper: '2401.09999', sessionId }, allow)).id, versioned)
  assert.equal(fetches, 1)
  service.state.close(sessionId, versioned)
  assert.equal((await service.dispatch({ action: 'paper', paper: versioned, sessionId }, allow)).id, versioned)
  assert.equal(fetches, 1)
  assert.equal((await readdir(path.join(dir, '.dsh-arxiv-reader', 'paper'))).length, 2)
})

test('paper HTML is fetched again when no writable workspace exists', async () => {
  const { ctx } = fakeHarness()
  const id = '2401.09999v1'
  let fetches = 0
  const service = createReaderService(ctx, {}, {
    fetchPaperHtml: async () => {
      fetches++
      return { html: cachedPaperHtml, ref: normalizeArxivInput(id) }
    },
  })
  assert.equal((await service.dispatch({ action: 'paper', paper: id, sessionId: 'reader' }, allow)).title, 'Cached paper')
  service.state.close('reader', id)
  assert.equal((await service.dispatch({ action: 'paper', paper: id, sessionId: 'reader' }, allow)).title, 'Cached paper')
  assert.equal(fetches, 2)
})
