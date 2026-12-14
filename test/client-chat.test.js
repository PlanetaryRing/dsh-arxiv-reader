import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

// The browser bundle has no module exports. Expose just its non-UI helpers in
// this test realm, without rendering a component or opening a real DSH chat.
const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
const plain = value => JSON.parse(JSON.stringify(value))
function harness() {
  const log = [], stored = new Map(), nav = new AbortController()
  let client
  const scope = {
    window: { __ModuleLoader__: { load: definition => { client = definition } } }, AbortSignal,
    localStorage: { getItem: key => stored.get(key), setItem: (key, value) => stored.set(key, value) },
    fetch: async (url, init) => {
      assert.equal(url, '/dsh-arxiv-reader/v1')
      log.push(JSON.parse(init.body))
      return { ok: true, json: async () => ({ ok: true }) }
    },
  }
  vm.runInNewContext(source.replace('factory(require) {', '$& globalThis.helpers = { readerChats, loadTabs };'), scope)
  const plugin = client.factory(() => ({ Component: class {} }))
  const items = [{ workspaceId: 'wrong', sessionIds: [] }, { workspaceId: 'work', sessionIds: ['original'] }]
  const session = { openState: 'open', blank: true }
  const ctx = {
    workspaces: { list: { getSnapshot: () => ({ phase: 'ready', items }) } },
    sessions: {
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

test('ungrouped chats keep the directory and handoff works when storage is disabled', async () => {
  const { items, scope, start, chats, log, view } = harness()
  items.length = 0
  delete scope.localStorage
  view.translated = false
  await start()
  assert.deepEqual(log[0], { cwd: '/test', agentPreset: 'arxiv-reader' })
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

test('old tab records and malformed bookmarks restore with safe defaults', () => {
  const { scope, stored } = harness()
  stored.set('dsh.arxiv-tabs.original', JSON.stringify({ ids: ['a', 'b'], active: 'b' }))
  assert.deepEqual(plain(scope.helpers.loadTabs('original')), {
    ids: ['a', 'b'], active: 'b', width: 60, rate: 1, translated: false, positions: {}, playback: {},
  })
  stored.set('dsh.arxiv-tabs.fresh', '{')
  assert.equal(scope.helpers.loadTabs('fresh').active, null)
})
