import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createReaderService, validateSettings, WorkQueue } from '../service.js'
import { ReaderState } from '../reader-state.js'
import { apply as applyTools } from '../reader-tools.js'
import { apply as applyHost } from '../index.js'
import { createDeepSeekTts } from '../media.js'
import { EventEmitter } from 'node:events'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import path from 'node:path'

const fixture = {
  id: '2401.01234v2', title: 'First paper', absUrl: 'https://arxiv.org/abs/2401.01234v2', htmlUrl: 'https://arxiv.org/html/2401.01234v2',
  sections: [{ id: 's1', level: 1, title: 'Context', blocks: [{ id: 'p1', type: 'paragraph', inlines: [{ type: 'text', text: 'Hello' }] }] }],
}
const other = { ...fixture, id: '2401.01235v1', title: 'Second paper' }
const allow = new AbortController().signal

function fakeHarness() {
  const reader = { id: 'reader', session: { preset: 'arxiv-reader' }, model: { current: () => ({ provider: 'fixture', model: 'm' }) } }
  const standard = { id: 'standard', session: { preset: 'standard' } }
  const agents = new Map([[reader.id, reader], [standard.id, standard]])
  const ctx = {
    agents: { get: id => agents.get(id), turnBoundaryOf: () => ({ lastTurn: 1 }) },
    agentPresets: { presetForSession: session => session.preset },
    workspaceRegistry: { list: () => [] },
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
  const temp = await mkdtemp(path.join(process.cwd(), '.reader-clear-test-'))
  t.after(() => rm(temp, { recursive: true, force: true }))
  const dir = await realpath(temp)
  const { ctx } = fakeHarness()
  ctx.workspaceRegistry.list = () => [{ path: dir, sessionIds: ['reader'] }]
  const originalGet = ctx.get
  ctx.get = key => key === 'sandboxPolicy' ? { resolve: () => ({ workspaceRoot: dir, mode: 'workspace-write' }) } : originalGet(key)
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
  assert.deepEqual(await service.dispatch({ action: 'clear_translations', sessionId }, allow), { removed: 1, persisted: true })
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
