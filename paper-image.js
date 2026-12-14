import { PaperError } from './paper.js'

export const MAX_IMAGE_BYTES = 12 * 1024 * 1024
const PNG = Buffer.from('89504e470d0a1a0a', 'hex')
const IEND = Buffer.from('0000000049454e44ae426082', 'hex')
const TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'image/svg+xml']

function svgReference(value) {
  if (value.startsWith('#')) return value.length > 1
  // PDF-to-SVG exporters often wrap the data after the comma and every 76
  // characters. Inspect the decoded bitmap, not a particular Base64 prefix.
  const header = /^data:(image\/[\w.+-]+);base64,/iu.exec(value)
  if (!header) return false
  const mime = header[1].toLowerCase()
  const data = value.slice(header[0].length).replace(/\s+/gu, '')
  if (!/^[A-Za-z0-9+/]+={0,2}$/u.test(data)) return false
  return bitmapMime(Buffer.from(data, 'base64')) === (mime === 'image/jpg' ? 'image/jpeg' : mime)
}

// A conservative screen for inert <img> data URLs, not an inline SVG sanitizer.
function passiveSvg(bytes) {
  let svg
  try { svg = new TextDecoder('utf-8', { fatal: true }).decode(bytes).trim() } catch { return false }
  svg = svg.replace(/^<\?xml\s+[^?]*\?>\s*/u, '').replace(/<!--[\s\S]*?-->/gu, '').trim()
  if (!/^<svg(?=[\s/>])[^>]*>/u.test(svg) || !(/<\/svg\s*>$/u.test(svg) || /^<svg[^>]*\/>$/u.test(svg))) return false
  // Only screen markup, not the contents of validated bitmaps or glyph labels.
  // The original bytes are returned unchanged to the browser and cache.
  svg = svg.replace(/\sdata-text=(?:"[^"<>]*"|'[^'<>]*')/gu, ' ')
  let valid = true
  svg = svg.replace(/[\s:](?:href|src)\s*=\s*(?:"([^"<>]*)"|'([^'<>]*)')?/giu, (_, double, single) => {
    valid &&= svgReference((double ?? single ?? '').trim())
    return ' '
  })
  if (!valid) return false
  // Titles and labels can contain ordinary XML character references.
  if (/&(?!(?:amp|lt|gt|apos|quot|#\d+|#x[\da-f]+);)/iu.test(svg)) return false
  if (/<[!?]|\0|\\|@import|xml:base\s*=|\bon[\w-]+\s*=/iu.test(svg)) return false
  if (/<(?:[\w.-]+:)?(?:script|foreignObject|iframe|object|embed|animate\w*|set|discard|handler)\b/iu.test(svg)) return false
  return !/\burl\s*\((?!\s*["']?#[^\s"'()]+["']?\s*\))/iu.test(svg)
}

// Check the container as well as the signature. Pixel decoding stays in the browser.
export function imageMime(bytes) {
  if (!Buffer.isBuffer(bytes) || !bytes.length || bytes.length > MAX_IMAGE_BYTES) return null
  if ([0xef, 9, 10, 13, 32, 60].includes(bytes[0]) && passiveSvg(bytes)) return 'image/svg+xml'
  return bitmapMime(bytes)
}

function bitmapMime(bytes) {
  const n = bytes.length
  if (n > 57 && bytes.subarray(0, 8).equals(PNG) && bytes.readUInt32BE(8) === 13 &&
      bytes.toString('latin1', 12, 16) === 'IHDR' && bytes.readUInt32BE(16) && bytes.readUInt32BE(20) &&
      bytes.includes('IDAT', 37) && bytes.subarray(-12).equals(IEND)) return 'image/png'
  if (n > 24 && bytes.readUInt16BE(0) === 0xffd8 && bytes[2] === 0xff && bytes.readUInt16BE(n - 2) === 0xffd9 &&
      bytes.includes(Buffer.from([0xff, 0xda]), 2)) return 'image/jpeg'
  if (n > 24 && /^GIF8[79]a$/u.test(bytes.toString('latin1', 0, 6)) && bytes.readUInt16LE(6) && bytes.readUInt16LE(8) &&
      bytes.includes(0x2c, 13) && bytes[n - 1] === 0x3b) return 'image/gif'
  if (n >= 26 && bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.readUInt32LE(4) === n - 8 &&
      /^WEBPVP8[ LX]$/u.test(bytes.toString('latin1', 8, 16)) && bytes.readUInt32LE(16) > 0 &&
      bytes.readUInt32LE(16) <= n - 20) return 'image/webp'
  if (n >= 32 && bytes.toString('latin1', 4, 8) === 'ftyp') {
    const end = bytes.readUInt32BE(0)
    if (end >= 16 && end <= n - 8 && bytes.includes('meta', end)) {
      for (let i = 8; i + 4 <= end; i += 4) {
        if (i !== 12 && ['avif', 'avis'].includes(bytes.toString('latin1', i, i + 4))) return 'image/avif'
      }
    }
  }
  return null
}

function allowedUrl(src) {
  if (typeof src !== 'string' || src.length > 4096 || !src.startsWith('https://arxiv.org/html/')) return false
  try {
    const url = new URL(src)
    return url.href === src && !/[?#]/u.test(src) && url.pathname.slice(6).split('/').every(segment =>
      segment && !/[\u0000-\u001f\u007f\\/#?%]/u.test(decodeURIComponent(segment)))
  } catch { return false }
}

// timeoutMs limits inactivity, not the whole transfer. Keep a separate ceiling
// below the reader route's 120 s deadline even for a server trickling bytes.
export async function fetchPaperImage(src, { signal, fetch: fetcher = globalThis.fetch, timeoutMs = 30_000, totalMs = 105_000 } = {}) {
  if (!allowedUrl(src)) throw new PaperError('invalid_input', 'Expected an arXiv HTML image URL.')
  if (typeof fetcher !== 'function' || !Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60_000 ||
      !Number.isSafeInteger(totalMs) || totalMs < 1 || totalMs > 105_000 ||
      (signal !== undefined && !(signal instanceof AbortSignal))) throw new TypeError('Invalid image download options.')
  signal?.throwIfAborted()
  const timer = new AbortController()
  const pending = signal ? AbortSignal.any([signal, timer.signal]) : timer.signal
  const expire = () => timer.abort(new PaperError('timeout', 'The arXiv image request timed out.'))
  const idle = setTimeout(expire, timeoutMs)
  const deadline = setTimeout(expire, totalMs)
  const aborted = Promise.withResolvers()
  const onAbort = () => aborted.reject(pending.reason)
  pending.addEventListener('abort', onAbort, { once: true })
  let reader
  async function download() {
    const response = await fetcher(src, { redirect: 'manual', credentials: 'omit', signal: pending, headers: { accept: TYPES.join(', ') } })
    if (pending.aborted) { response.body?.cancel().catch(() => {}); throw pending.reason }
    idle.refresh()
    reader = response.body?.getReader()
    const mime = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase()
    if (!reader || response.status !== 200 || response.redirected || (response.url && response.url !== src) || !TYPES.includes(mime)) {
      throw new PaperError('network_error', 'arXiv did not return the requested image.')
    }
    const length = response.headers.get('content-length')
    const tooLarge = () => new PaperError('too_large', 'The arXiv image exceeds the download limit.')
    if (Number(length) > MAX_IMAGE_BYTES) throw tooLarge()
    let size = 0
    const chunks = []
    while (true) {
      const { value, done } = await reader.read()
      pending.throwIfAborted()
      if (done) break
      size += value.byteLength
      if (size > MAX_IMAGE_BYTES) throw tooLarge()
      if (value.byteLength) {
        idle.refresh()
        chunks.push(value)
      }
    }
    const bytes = Buffer.concat(chunks, size)
    if ((length !== null && !response.headers.has('content-encoding') && Number(length) !== size) || imageMime(bytes) !== mime) {
      throw new PaperError('network_error', 'Invalid arXiv image data.')
    }
    return bytes
  }
  try { return await Promise.race([download(), aborted.promise]) }
  catch (error) {
    pending.throwIfAborted()
    if (error instanceof PaperError) throw error
    throw new PaperError('network_error', 'Could not download the arXiv image.', { cause: error })
  } finally {
    clearTimeout(idle)
    clearTimeout(deadline)
    pending.removeEventListener('abort', onAbort)
    reader?.cancel().catch(() => {})
    reader?.releaseLock()
  }
}
