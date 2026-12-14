import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fetchPaperImage, imageMime, MAX_IMAGE_BYTES } from '../paper-image.js'

const url = 'https://arxiv.org/html/2401.01234v2/figures/plot.png'
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64')
const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AP7//2Q==', 'base64')
const svg = content => Buffer.from(`<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">${content}</svg>`)
const response = (body, mime = 'image/png', headers = {}) => new Response(body, { headers: { 'content-type': mime, ...headers } })
const fetchOne = (result, options) => fetchPaperImage(url, { fetch: async () => result, ...options })

test('imageMime recognizes supported containers and rejects empty, truncated or non-image data', () => {
  const samples = [
    ['image/png', png],
    ['image/jpeg', jpeg],
    ['image/gif', Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64')],
    ['image/webp', Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64')],
    ['image/avif', Buffer.from('00000018667479706d69663100000000617669666d6966310000000c6d65746100000000', 'hex')],
  ]
  for (const [mime, bytes] of samples) {
    assert.equal(imageMime(bytes), mime, mime)
    assert.equal(imageMime(bytes.subarray(0, 12)), null)
    assert.equal(imageMime(svg(`<image href="data:${mime};base64,${bytes.toString('base64')}"/>`)), 'image/svg+xml', mime)
  }
  for (const bad of [null, {}, 'svg', Buffer.alloc(0), Buffer.from('<html>error</html>'), png.subarray(0, -1)]) assert.equal(imageMime(bad), null)
})

test('AgentDojo-style SVG preserves mixed PNG and JPEG payloads with wrapped Base64', async () => {
  const wrap = bytes => bytes.toString('base64').match(/.{1,23}/gu).join('\r\n  \t')
  const image = svg(`<defs><path id="font_1"/></defs><use xlink:href="#font_1"/>
    <image xlink:href="data:image/png;base64,\n${wrap(png)}"/>
    <image xlink:href="data:image/jpeg;base64,\n${wrap(jpeg)}"/>
    <image href = 'data:image/JPG;BASE64, ${wrap(jpeg)} '/>`)
  assert.equal(imageMime(image), 'image/svg+xml')
  assert.deepEqual(await fetchOne(response(image, 'image/svg+xml')), image)
})

test('SVG accepts generator comments and escaped labels, and checks actual embedded bitmap types', () => {
  const chart = Buffer.from('<!-- exporter -->\n<svg xmlns="http://www.w3.org/2000/svg"><title>A &amp; B &#x2192; C</title></svg>')
  assert.equal(imageMime(chart), 'image/svg+xml')
  assert.equal(imageMime(svg('<use data-text="\\" xlink:href="#backslash"/>')), 'image/svg+xml')
  for (const [type, data] of [
    ['png', jpeg.toString('base64')], ['jpeg', png.toString('base64')], ['png', 'iVBORw0KGgo='],
    ['jpeg', 'not Base64!'], ['png', svg('<path/>').toString('base64')], ['svg+xml', svg('<path/>').toString('base64')],
  ]) assert.equal(imageMime(svg(`<image href="data:image/${type};base64,\n${data}"/>`)), null, type)
})

test('passive SVG supports arXiv glyph references, clipping and PNG data without active content', async () => {
  const image = svg(`<defs><path id="font_0_1" d="M0 0"/></defs><g clip-path="url(#clip_0)"><use xlink:href="#font_0_1"/><image href="data:image/png;base64,${png.toString('base64')}"/></g>`)
  assert.equal(imageMime(image), 'image/svg+xml')
  assert.equal(imageMime(svg('<use data-text="&#x1d461;" xlink:href="#font_9_1872"/><use data-text="&amp;" xlink:href="#font_4_2"/>')), 'image/svg+xml')
  assert.deepEqual(await fetchOne(response(image, 'image/svg+xml; charset=utf-8')), image)
  for (const content of [
    '<script>alert(1)</script>', '<s:script/>', '<g onload = "x()"/>', '<foreignObject/>', '<set attributeName="href"/>',
    '<image xlink:href="//example.org/evil.png"/>', '<use href="https://example.org/#id"/>', '<a href="javascript:x()"/>',
    '<use data-text="&#x2794;" xlink:href="&#104;ttps://example.org/"/>',
    '<image href="data:image/svg+xml;base64,PHN2Zy8+"/>', '<text>&xxe;</text>', '<use href="&#35;id"/>',
    '<style>@import "https://example.org"</style>', '<rect fill="url(https://example.org)"/>', '<g xml:base="https://example.org/"/>',
  ]) assert.equal(imageMime(svg(content)), null, content)
  for (const bad of ['<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///bad">]><svg/>', '<?xml-stylesheet href="evil"?><svg/>', '<svg>', '<html><svg/></html>']) {
    assert.equal(imageMime(Buffer.from(bad)), null)
  }
})

test('fetchPaperImage accepts only exact canonical URLs and checks response identity and type', async () => {
  const result = await fetchPaperImage(url, { fetch: async (src, opts) => {
    assert.equal(src, url); assert.equal(opts.redirect, 'manual'); assert.equal(opts.credentials, 'omit')
    assert.ok(opts.signal instanceof AbortSignal)
    return response(png)
  } })
  assert.ok(Buffer.isBuffer(result)); assert.deepEqual(result, png)
  for (const src of ['http://arxiv.org/html/a.png', 'https://arxiv.org.example.com/html/a.png', 'https://u@arxiv.org/html/a.png',
    'https://arxiv.org/pdf/a.png', 'https://arxiv.org/html/../a.png', 'https://arxiv.org/html/%2Ffoo.png', url + '?x', url + '#x']) {
    await assert.rejects(fetchPaperImage(src, { fetch: () => assert.fail('unexpected request') }), { code: 'invalid_input' })
  }
  const redirected = Object.defineProperty(response(png), 'redirected', { value: true })
  const swapped = Object.defineProperty(response(png), 'url', { value: url + 'x' })
  for (const bad of [redirected, swapped, new Response(null, { status: 302, headers: { location: url } }), response('bad'),
    response(png, 'text/html'), response(png, 'image/jpeg'), response(png, 'image/png', { 'content-length': '1' })]) {
    await assert.rejects(fetchOne(bad), { code: 'network_error' })
  }
})

test('fetchPaperImage limits declared and streamed bytes, canceling unfinished response bodies', async () => {
  assert.equal(MAX_IMAGE_BYTES, 12 * 1024 * 1024)
  for (const declared of [true, false]) {
    let canceled = false
    const stream = new ReadableStream({
      start(controller) { if (!declared) { controller.enqueue(Buffer.alloc(MAX_IMAGE_BYTES)); controller.enqueue(png) } },
      cancel() { canceled = true },
    })
    await assert.rejects(fetchOne(response(stream, 'image/png', declared ? { 'content-length': `${MAX_IMAGE_BYTES + 1}` } : {})), { code: 'too_large' })
    assert.equal(canceled, true)
  }
})

test('progress keeps a slow download alive, but empty chunks and trickle feeds cannot hold a slot forever', async () => {
  function slowImage(empty = false) {
    let offset = 0
    return response(new ReadableStream({
      async pull(controller) {
        await new Promise(resolve => setTimeout(resolve, 25))
        if (!controller.desiredSize) return
        controller.enqueue(empty ? new Uint8Array() : png.subarray(offset, offset + 8))
        offset += 8
        if (offset >= png.length) controller.close()
      },
    }))
  }
  assert.deepEqual(await fetchOne(slowImage(), { timeoutMs: 100 }), png)
  await assert.rejects(fetchOne(slowImage(true), { timeoutMs: 100 }), { code: 'timeout' })
  await assert.rejects(fetchOne(slowImage(), { timeoutMs: 100, totalMs: 150 }), { code: 'timeout' })
})

test('timeouts span fetch and stalled reads; caller cancellation retains the original reason', async () => {
  await assert.rejects(fetchPaperImage(url, { fetch: () => new Promise(() => {}), timeoutMs: 10 }), { code: 'timeout' })
  let canceled = false
  await assert.rejects(fetchOne(response(new ReadableStream({ cancel() { canceled = true } })), { timeoutMs: 10 }), { code: 'timeout' })
  assert.equal(canceled, true)
  const controller = new AbortController(), reason = new Error('left the reader')
  const pending = fetchPaperImage(url, { signal: controller.signal, fetch: () => new Promise(() => {}) })
  controller.abort(reason)
  await assert.rejects(pending, error => error === reason)
  await assert.rejects(fetchPaperImage(url, { signal: controller.signal, fetch: () => assert.fail('unexpected request') }), error => error === reason)
})
