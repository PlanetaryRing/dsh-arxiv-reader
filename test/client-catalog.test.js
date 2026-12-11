import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

// Exercise the installed client loader/slot callback contract, without a browser,
// rendering the settings form, or a reader Host that knows a catalog action.
const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
function settingsCatalogReader(modelCatalog) {
  let client, loadCatalog
  const scope = { window: { __ModuleLoader__: { load: definition => { client = definition } } } }
  vm.runInNewContext(source, scope)
  const plugin = client.factory(() => ({ Component: class {}, createElement(_type, props) {
    if (props?.loadModelCatalog) loadCatalog = props.loadModelCatalog
  } }))
  assert.ok(plugin.inject.includes('remote.session'))
  plugin.apply({
    remote: { session: { modelCatalog } }, locale: { bind: () => key => key }, effect() {},
    slots: {
      inject(name, register) { if (name === 'settings.section') register() },
      register(_spec, entry) { entry({ t: key => key }) },
    },
  })
  return loadCatalog
}

test('settings uses the native session catalog even when the reader Host has no listing action', async () => {
  for (const name of ['@deepseek-ai/dsh-api-remotes', '@deepseek-ai/dsh-api-session-controller']) assert.ok(manifest.dsh.client.inject.includes(name))
  const groups = [{ id: 'provider', name: 'Provider', models: [{ id: 'vendor/one', name: 'One' }] }]
  let calls = 0
  const load = settingsCatalogReader(async (...args) => {
    assert.equal(args.length, 0); calls++
    return { ok: true, value: { groups, failures: [{ id: 'offline', message: 'internal error' }] } }
  })
  const first = await load()
  assert.equal(first.providers[0].models[0].id, 'vendor/one')
  assert.equal(first.failedProviders.join(), 'offline')
  groups[0].models = [{ id: 'two', name: 'Two' }]
  assert.equal((await load()).providers[0].models[0].id, 'two')
  assert.equal(calls, 2)
})

test('native catalog distinguishes no models from transport and provider failures', async () => {
  const load = value => settingsCatalogReader(async () => value)()
  assert.equal((await load({ ok: true, value: { groups: [], failures: [] } })).providers.length, 0)
  await assert.rejects(load({ ok: false, error: { code: 'offline' } }), /model_catalog_failed/)
  await assert.rejects(load({ ok: true, value: { groups: [], failures: [{ id: 'offline' }] } }), /model_catalog_failed/)
})
