import { createReaderService, ReaderError, validateSettings } from './service.js'
import { PaperError } from './paper.js'

export const inject = ['webServer', 'agents', 'agentPresets', 'workspaceRegistry']
const ROUTE = '/dsh-arxiv-reader/v1'
const REQUEST_LIMIT = 24 * 1024
const LARGE_RESPONSE = 36 * 1024 * 1024

export const Config = {
  '~standard': {
    version: 1,
    vendor: 'dsh-arxiv-reader',
    validate(raw) {
      try { return { value: validateSettings(raw ?? {}) } }
      catch (error) { return { issues: [{ message: error.message }] } }
    },
  },
}
const HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }

function send(res, status, body) {
  if (res.destroyed || res.writableEnded) return
  const json = JSON.stringify(body)
  if (Buffer.byteLength(json) > LARGE_RESPONSE) return send(res, 413, { error: { code: 'too_large', message: 'Reader response exceeded its size limit.' } })
  res.writeHead(status, HEADERS).end(json)
}

async function requestJson(req) {
  const bytes = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > REQUEST_LIMIT) throw new ReaderError('too_large', 'Reader request exceeded its size limit.', 413)
    bytes.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(bytes).toString('utf8')) } catch { throw new ReaderError('invalid_request', 'Expected JSON.') }
}

const RATES = {
  invalid_input: 400, html_unavailable: 404, network_error: 502, timeout: 504, too_large: 413, invalid_html: 422,
}

export function apply(ctx, raw = {}) {
  const service = createReaderService(ctx, raw)
  const lifetime = new AbortController()
  ctx.provide('arxivReader', service)
  ctx.on('agent/disposed', ({ agent }) => service.state.forget(agent.id))
  ctx.effect(() => {
    const unregister = ctx.webServer.register({
      kind: 'exact', path: ROUTE, auth: 'required',
      async handler(req, res, peer) {
        if (peer?.principal.kind !== 'owner') return send(res, 403, { error: { code: 'forbidden', message: 'Owner access required.' } })
        // Script-only same-origin endpoint. A cross-origin page cannot supply
        // this header without preflight, which this route does not enable.
        if (req.method !== 'POST' || req.headers['x-dsh-arxiv-reader'] !== '1' || req.headers['sec-fetch-site'] === 'cross-site' || req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
          return send(res, 405, { error: { code: 'invalid_request', message: 'Expected an arXiv reader JSON request.' } })
        }
        const cancel = new AbortController()
        const onClose = () => { if (!res.writableEnded) cancel.abort() }
        res.once('close', onClose)
        const signal = AbortSignal.any([cancel.signal, lifetime.signal, peer.signal, AbortSignal.timeout(120_000)])
        let input
        try {
          input = await requestJson(req)
          const result = await service.dispatch(input, signal)
          if (input.action === 'image') {
            if (res.destroyed || res.writableEnded) return
            // Binary response only to the same authenticated, script-only POST.
            res.writeHead(200, { ...HEADERS, 'content-type': result.mime, 'content-length': result.bytes.length,
              'content-security-policy': "default-src 'none'; sandbox", 'cross-origin-resource-policy': 'same-origin' }).end(result.bytes)
          } else send(res, 200, result)
        } catch (error) {
          if (cancel.signal.aborted || peer.signal.aborted) return
          if (input?.action === 'speech' && signal.aborted) return send(res, 504, { error: { code: 'speech_timeout', message: 'The audio preparation request timed out or was canceled.' } })
          if (error instanceof ReaderError || error instanceof PaperError) return send(res, error.status ?? RATES[error.code] ?? 400, { error: { code: error.code, message: error.message } })
          // Don't return or log provider exception strings, which may carry
          // credential or request information, including fragments of paper text.
          if (input?.action === 'speech') return send(res, 502, { error: { code: 'speech_failed', message: 'The reader could not prepare audio.' } })
          const code = typeof error?.code === 'string' && /^[a-zA-Z0-9_-]{1,40}$/u.test(error.code) ? error.code : 'reader_error'
          return send(res, signal.aborted ? 504 : 502, { error: { code, message: signal.aborted ? 'The reader request timed out or was canceled.' : 'The reader could not finish the request.' } })
        } finally {
          res.off('close', onClose)
        }
      },
    })
    // Config editing can synchronously unload this generation before its
    // save reply is written. In-flight work is bounded and will settle, but
    // do not abort the config request that caused the teardown.
    return () => { unregister(); lifetime.abort() }
  })
}
