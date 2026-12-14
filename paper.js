import { parse } from 'parse5';

const ORIGIN = 'https://arxiv.org';
const MAX_INPUT = 180;
const DEFAULT_BYTES = 8 * 1024 * 1024;
const MAX_BYTES = 16 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const MAX_DEPTH = 96;
const MAX_NODES = 250_000;
const HTML_NS = 'http://www.w3.org/1999/xhtml';
const MATH_NS = 'http://www.w3.org/1998/Math/MathML';
const CONTROLS = /[\u0000-\u001f\u007f\\]/u;
const ID = /^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,199}$/u;
const MONTH = '(?:0[1-9]|1[0-2])';
const MODERN = new RegExp(`^([0-9]{2}${MONTH}\\.[0-9]{4,5})(v[1-9][0-9]*)?$`, 'u');
const LEGACY = new RegExp(`^([a-z][a-z0-9]*(?:-[a-z0-9]+)*)(?:\\.([A-Za-z]{2}))?\\/([0-9]{2}${MONTH}[0-9]{3})(v[1-9][0-9]*)?$`, 'u');

export class PaperError extends Error {
  constructor(code, message, options) {
    super(message, options);
    this.name = 'PaperError';
    this.code = code;
  }
}

function splitId(value) {
  const modern = MODERN.exec(value);
  if (modern) return { base: modern[1], version: modern[2] ?? '' };
  const legacy = LEGACY.exec(value);
  if (!legacy) return null;
  const [, archive, subject, number, version = ''] = legacy;
  return { base: `${archive}${subject ? `.${subject.toUpperCase()}` : ''}/${number}`, version };
}

function reference(parts) {
  const id = parts.base + parts.version;
  return { id, absUrl: `${ORIGIN}/abs/${id}`, htmlUrl: `${ORIGIN}/html/${id}` };
}

/** Accept a paper identifier or a literal, unadorned arxiv.org paper URL. */
export function normalizeArxivInput(input) {
  const value = typeof input === 'string' && input.length <= MAX_INPUT ? input.trim() : '';
  const link = /^https:\/\/arxiv\.org\/(abs|html|pdf)\/([^?#\s]+)$/u.exec(value);
  const parts = splitId(link ? (link[1] === 'pdf' ? link[2].replace(/\.pdf$/u, '') : link[2]) : value);
  if (!parts) throw new PaperError('invalid_input', 'Enter an arXiv ID or an HTTPS arxiv.org paper link.');
  return reference(parts);
}

function samePaper(from, to) {
  return from.base === to.base && (!from.version || from.version === to.version);
}

function locationTarget(value, current) {
  if (typeof value !== 'string' || value.length > MAX_INPUT || CONTROLS.test(value)) return null;
  const url = /^(?:\/[^/]|https:\/\/arxiv\.org\/)/u.test(value)
    ? value.startsWith('/') ? ORIGIN + value : value
    : '';
  const match = /^https:\/\/arxiv\.org\/(abs|html|pdf)\/([^?#\s]+)$/u.exec(url);
  if (!match) return null;
  const parts = splitId(match[1] === 'pdf' ? match[2].replace(/\.pdf$/u, '') : match[2]);
  if (!parts || parts.base !== current.base) return null;
  // An abs/PDF fallback is evidence that the requested HTML is unavailable. Never request it.
  if (match[1] !== 'html') return current.version && parts.version && current.version !== parts.version
    ? null : { unavailable: true };
  if (!samePaper(current, parts)) return null;
  return { parts };
}

function discard(body) {
  try { body?.cancel()?.catch(() => {}); } catch { /* Already closed or locked. */ }
}

async function readBody(response, maxBytes, budget, signal) {
  const length = response.headers.get('content-length');
  if (length && /^[0-9]+$/u.test(length) && Number(length) > maxBytes) {
    discard(response.body);
    throw new PaperError('too_large', 'The arXiv HTML exceeds the download limit.');
  }
  if (!response.body?.getReader) {
    throw new PaperError('network_error', 'arXiv did not return a readable HTML response.');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const chunks = [];
  let size = 0;
  let done = false;
  try {
    while (!signal.aborted) {
      const result = await budget(reader.read());
      if (result.done) {
        done = true;
        chunks.push(decoder.decode());
        return chunks.join('');
      }
      size += result.value.byteLength;
      if (size > maxBytes) throw new PaperError('too_large', 'The arXiv HTML exceeds the download limit.');
      chunks.push(decoder.decode(result.value, { stream: true }));
    }
    throw signal.reason;
  } finally {
    if (!done) discard(reader);
    reader.releaseLock();
  }
}

/** Download only the canonical HTML for this ID; the timeout covers redirects and the streamed download. */
export async function fetchPaperHtml(input, { fetch: fetcher = globalThis.fetch, timeoutMs = 15_000, maxBytes = DEFAULT_BYTES, signal } = {}) {
  const normalized = normalizeArxivInput(input);
  if (typeof fetcher !== 'function' || !Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60_000
      || !Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > MAX_BYTES
      || (signal !== undefined && !(signal instanceof AbortSignal))) {
    throw new TypeError('fetchPaper requires a fetch function, timeoutMs from 1 to 60000, maxBytes from 1 to 16777216, and an optional AbortSignal.');
  }
  signal?.throwIfAborted();
  let parts = splitId(normalized.id);
  const controller = new AbortController();
  const requestSignal = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
  const budget = async (promise) => {
    let onAbort;
    const expired = new Promise((_, reject) => {
      onAbort = () => reject(requestSignal.reason);
      if (requestSignal.aborted) onAbort();
      else requestSignal.addEventListener('abort', onAbort, { once: true });
    });
    try { return await Promise.race([promise, expired]); }
    finally { requestSignal.removeEventListener('abort', onAbort); }
  };
  const timer = setTimeout(() => controller.abort(new PaperError('timeout', 'The arXiv HTML request timed out.')), timeoutMs);
  let html;
  let finalRef;
  try {
    const visited = new Set();
    for (let redirects = 0; ; redirects++) {
      const current = reference(parts);
      if (visited.has(current.htmlUrl)) throw new PaperError('network_error', 'arXiv returned a redirect loop.');
      visited.add(current.htmlUrl);
      const response = await budget(Promise.resolve().then(() => {
        requestSignal.throwIfAborted();
        return fetcher(current.htmlUrl, {
          redirect: 'manual',
          signal: requestSignal,
          headers: { accept: 'text/html, application/xhtml+xml' },
        });
      }).then((result) => {
        if (requestSignal.aborted) discard(result?.body);
        return result;
      }));
      if (response.redirected || (response.url && response.url !== current.htmlUrl)) {
        discard(response.body);
        throw new PaperError('network_error', 'The fetch implementation did not respect the canonical arXiv URL.');
      }
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        discard(response.body);
        const target = locationTarget(response.headers.get('location'), parts);
        if (target?.unavailable) throw new PaperError('html_unavailable', 'arXiv does not provide HTML for this paper.');
        if (!target || redirects >= MAX_REDIRECTS) throw new PaperError('network_error', 'arXiv returned an unsupported redirect.');
        parts = target.parts;
        continue;
      }
      if (response.status === 404 || response.status === 410) {
        discard(response.body);
        throw new PaperError('html_unavailable', 'arXiv does not provide HTML for this paper.');
      }
      if (response.status !== 200) {
        discard(response.body);
        throw new PaperError('network_error', `arXiv returned HTTP ${Number.isInteger(response.status) ? response.status : 'error'}.`);
      }
      const contentType = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
      if (contentType !== 'text/html' && contentType !== 'application/xhtml+xml') {
        discard(response.body);
        throw new PaperError('html_unavailable', 'arXiv did not return an HTML paper.');
      }
      html = await readBody(response, maxBytes, budget, requestSignal);
      requestSignal.throwIfAborted();
      finalRef = current;
      break;
    }
  } catch (error) {
    requestSignal.throwIfAborted();
    if (error instanceof PaperError) throw error;
    throw new PaperError('network_error', 'Could not download the arXiv HTML.', { cause: error });
  } finally {
    clearTimeout(timer);
  }
  return { html, ref: finalRef };
}

/** Fetch and parse one arXiv paper. */
export async function fetchPaper(input, options = {}) {
  const { html, ref } = await fetchPaperHtml(input, options);
  return parsePaperHtml(html, ref);
}

const tag = (node) => node?.tagName;
const kids = (node) => node?.childNodes ?? [];
const attr = (node, name) => node?.attrs?.find((item) => !item.namespace && item.name === name)?.value ?? '';
const css = (node, name) => attr(node, 'class').split(/\s+/u).includes(name);
const text = (value) => value.replace(/\s+/gu, ' ').trim();

const SKIP = new Set(['script', 'style', 'template', 'noscript', 'iframe', 'frame', 'frameset', 'embed', 'object',
  'form', 'textarea', 'input', 'button', 'select', 'option', 'link', 'meta', 'base', 'canvas', 'audio', 'video', 'nav']);
const WRAPPERS = new Set(['article', 'main', 'section', 'aside', 'header', 'footer', 'div', 'address', 'details', 'summary', 'center', 'dd', 'dt']);
const BLOCK_TAGS = new Set(['p', 'figure', 'figcaption', 'table', 'ol', 'ul', 'pre', 'blockquote', 'dl']);
const IMAGE_TAGS = new Set(['img', 'object', 'picture']);
const INTERNAL_CHROME = new Set(['ltx_page_header', 'ltx_page_footer', 'ltx_page_navbar', 'ltx_page_logo', 'ltx_page_menu', 'ltx_TOC', 'ltx_tag_item']);
// Only content walkers can see an SVG object, and only as an image leaf. Its
// fallback DOM must not contribute headings, captions, links or a second image.
const svgObject = node => tag(node) === 'object' && node.namespaceURI === HTML_NS
  && attr(node, 'type').trim().toLowerCase() === 'image/svg+xml';
const ignored = (node, allowImage = false) => Boolean(tag(node)) && ((SKIP.has(tag(node)) && !(allowImage && svgObject(node)))
  || (node.namespaceURI !== HTML_NS && node.namespaceURI !== MATH_NS)
  || attr(node, 'class').split(/\s+/u).some((name) => INTERNAL_CHROME.has(name)) || node.attrs?.some((a) => a.name === 'hidden')
  || attr(node, 'aria-hidden').trim().toLowerCase() === 'true'
  || /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*hidden)\s*(?:!important\s*)?(?:;|$)/iu.test(attr(node, 'style')));

// Walk iteratively; only the raw node-count pass (prune === null) descends into objects.
function* descendants(root, prune = ignored) {
  const stack = [kids(root)[Symbol.iterator]()];
  while (stack.length) {
    const next = stack.at(-1).next();
    if (next.done) { stack.pop(); continue; }
    const node = next.value;
    if (prune?.(node)) continue;
    yield node;
    if (prune && tag(node) === 'object') continue;
    const nodes = kids(node);
    if (nodes.length) stack.push(nodes[Symbol.iterator]());
  }
}

function first(root, predicate, prune) {
  for (const node of descendants(root, prune)) if (predicate(node)) return node;
  return undefined;
}

function readableText(node) {
  let value = '';
  for (const item of descendants(node, (child) => ignored(child) || ['annotation', 'annotation-xml'].includes(tag(child)))) {
    if (item.nodeName === '#text') value += item.value;
  }
  return value;
}

function fragment(value) {
  try {
    const decoded = decodeURIComponent(value);
    return decoded.length > 0 && decoded.length <= 200 && !CONTROLS.test(decoded) ? `#${encodeURIComponent(decoded)}` : '';
  } catch { return ''; }
}

function linkHref(value, ref) {
  if (!value || value.length > 4096 || CONTROLS.test(value)) return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('#')) return fragment(trimmed.slice(1));
  try {
    const url = new URL(trimmed, ref.htmlUrl);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
    if (url.origin === ORIGIN && url.pathname === `/html/${ref.id}` && !url.search && url.hash) return fragment(url.hash.slice(1));
    return url.href;
  } catch { return ''; }
}

const RESOURCE_PATH = /^\/html\/((?:[a-z][a-z0-9.-]*\/)?[0-9][0-9.v]*)\/(.+)$/iu;

export function imageSource(value, ref) {
  if (typeof value !== 'string' || !value || value.length > 4096 || CONTROLS.test(value)) return '';
  const trimmed = value.trim();
  if (!trimmed || /[?#]/u.test(trimmed) || (trimmed.includes(':') && !trimmed.startsWith(`${ORIGIN}/`))) return '';
  try {
    const cleanRelative = trimmed.replace(/^(?:\.\/)+/u, '');
    // Reject traversal before URL normalizes away literal or encoded dot segments.
    if (cleanRelative.startsWith('//') || /(?:^|\/)(?:\.|%2e){1,2}(?:\/|$)/iu.test(cleanRelative)) return '';
    const prefixedResource = !cleanRelative.startsWith('/') && RESOURCE_PATH.exec(`/html/${cleanRelative}`);
    // Real arXiv pages use src="2401.01234v2/figures/name.png", including on an unversioned page.
    const url = prefixedResource && splitId(prefixedResource[1])
      ? new URL(`/html/${cleanRelative}`, ORIGIN)
      : new URL(trimmed, `${ORIGIN}/html/${ref.id}/`);
    if (url.origin !== ORIGIN || url.username || url.password || url.search || url.hash) return '';
    const match = RESOURCE_PATH.exec(url.pathname);
    const sourcePaper = match && splitId(match[1]);
    if (!sourcePaper || !samePaper(splitId(ref.id), sourcePaper)) return '';
    const segments = match[2].split('/').map(decodeURIComponent);
    if (segments.some((part) => !part || part === '.' || part === '..' || CONTROLS.test(part) || /[/#?%]/u.test(part))) return '';
    return /\.(?:png|jpe?g|webp|gif|svg|avif)$/iu.test(segments.at(-1)) ? url.href : '';
  } catch { return ''; }
}

function imageData(node, ref) {
  const object = svgObject(node);
  const src = imageSource(attr(node, object ? 'data' : 'src'), ref);
  if (!src || (object && !/\.svg$/iu.test(src))) return null;
  let alt = attr(node, 'alt') || attr(node, 'aria-label') || attr(node, 'title');
  if (object && !alt) {
    const fallback = first(node, child => tag(child) === 'img' && attr(child, 'alt'));
    alt = attr(fallback, 'alt') || readableText(node);
  }
  const image = { src, alt: text(alt).slice(0, 1024) };
  for (const key of ['width', 'height']) {
    const match = /^([1-9][0-9]{0,4})(?:px)?$/iu.exec(attr(node, key).trim());
    if (match) image[key] = Number(match[1]);
  }
  return image;
}

const MATH_TAGS = new Set(['math', 'mrow', 'mi', 'mn', 'mo', 'mtext', 'ms', 'mspace', 'msqrt', 'mroot', 'mfrac',
  'msub', 'msup', 'msubsup', 'munder', 'mover', 'munderover', 'mtable', 'mtr', 'mlabeledtr', 'mtd', 'menclose',
  'mstyle', 'mphantom', 'mpadded', 'mmultiscripts', 'mprescripts', 'none', 'semantics', 'mfenced', 'merror']);
const booleanMath = /^(?:true|false)$/u;
const dimensionMath = /^(?:[+-]?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)(?:em|ex|px|pt|pc|cm|mm|in|%)?|thinmathspace|mediummathspace|thickmathspace|infinity)$/u;
const MATH_ATTRS = new Map([
  ['display', /^(?:inline|block)$/u], ['mathvariant', /^(?:normal|bold|italic|bold-italic|double-struck|bold-fraktur|script|bold-script|fraktur|sans-serif|bold-sans-serif|sans-serif-italic|sans-serif-bold-italic|monospace|initial|tailed|looped|stretched)$/u],
  ['displaystyle', booleanMath], ['stretchy', booleanMath], ['fence', booleanMath], ['separator', booleanMath],
  ['symmetric', booleanMath], ['largeop', booleanMath], ['movablelimits', booleanMath], ['accent', booleanMath], ['accentunder', booleanMath],
  ['lspace', dimensionMath], ['rspace', dimensionMath], ['width', dimensionMath], ['height', dimensionMath], ['depth', dimensionMath],
  ['minsize', dimensionMath], ['maxsize', dimensionMath], ['mathsize', dimensionMath], ['linethickness', dimensionMath],
  ['scriptlevel', /^[+-]?[0-9]{1,2}$/u], ['rowspan', /^[1-9][0-9]{0,2}$/u], ['columnspan', /^[1-9][0-9]{0,2}$/u],
  ['columnalign', /^(?:left|center|right)(?: (?:left|center|right))*$/u],
  ['rowalign', /^(?:top|bottom|center|baseline|axis)(?: (?:top|bottom|center|baseline|axis))*$/u],
  ['notation', /^(?:longdiv|actuarial|radical|box|roundedbox|circle|left|right|top|bottom|updiagonalstrike|downdiagonalstrike|verticalstrike|horizontalstrike)(?: (?:longdiv|actuarial|radical|box|roundedbox|circle|left|right|top|bottom|updiagonalstrike|downdiagonalstrike|verticalstrike|horizontalstrike))*$/u],
  ['open', /^[^<>&\u0000-\u001f]{0,16}$/u], ['close', /^[^<>&\u0000-\u001f]{0,16}$/u], ['separators', /^[^<>&\u0000-\u001f]{0,16}$/u],
]);

function mathTree(node, depth = 0) {
  if (depth > MAX_DEPTH) throw new PaperError('invalid_html', 'The arXiv paper contains excessively nested markup.');
  if (node.nodeName === '#text') return node.value;
  if (node.namespaceURI !== MATH_NS || !MATH_TAGS.has(tag(node))) return null;
  const attrs = {};
  for (const { name, value, namespace } of node.attrs) {
    if (!namespace && value.length <= 96 && MATH_ATTRS.get(name)?.test(value)) attrs[name] = value;
  }
  return { tag: tag(node), attrs, children: kids(node).map((child) => mathTree(child, depth + 1)).filter((child) => child !== null) };
}

function mathValue(node, display = attr(node, 'display') === 'block') {
  const annotation = first(node, (child) => child.namespaceURI === MATH_NS && tag(child) === 'annotation'
    && /^(?:application\/(?:x-)?tex|TeX)$/iu.test(attr(child, 'encoding')),
  (child) => ignored(child) || tag(child) === 'annotation-xml');
  const value = attr(node, 'alttext') || (annotation && readableText(annotation)) || readableText(node);
  return { type: 'math', display, text: text(value).slice(0, 16_384), mathml: mathTree(node) };
}

const INLINE_TAGS = new Map([['em', 'em'], ['i', 'em'], ['strong', 'strong'], ['b', 'strong'],
  ['code', 'code'], ['kbd', 'code'], ['samp', 'code'], ['sub', 'sub'], ['sup', 'sup']]);

function inlineClass(node) {
  if (css(node, 'ltx_font_bold')) return 'strong';
  if (css(node, 'ltx_font_italic') || css(node, 'ltx_font_slanted')) return 'em';
  if (css(node, 'ltx_font_typewriter')) return 'code';
  return null;
}

function addInline(node, output, ref, depth = 0, markBlocks = false) {
  if (depth > MAX_DEPTH) throw new PaperError('invalid_html', 'The arXiv paper contains excessively nested markup.');
  if (node.nodeName === '#text') { output.push({ type: 'text', text: node.value }); return; }
  if (ignored(node, true) || !tag(node)) return;
  if (tag(node) === 'math' && node.namespaceURI === MATH_NS) { output.push(mathValue(node)); return; }
  if (node.namespaceURI !== HTML_NS) return;
  if (tag(node) === 'br') { output.push({ type: 'break' }); return; }
  if (tag(node) === 'img' || svgObject(node)) {
    const image = imageData(node, ref);
    if (image) output.push({ type: 'image', ...image });
    else if (tag(node) === 'img' && attr(node, 'alt')) output.push({ type: 'text', text: attr(node, 'alt') });
    return;
  }
  const href = tag(node) === 'a' ? linkHref(attr(node, 'href'), ref) : '';
  const type = href ? 'link' : INLINE_TAGS.get(tag(node)) ?? inlineClass(node);
  const boundary = markBlocks && (tag(node) === 'p' || tag(node) === 'div');
  if (boundary) output.push({ type: 'break' });
  const target = type ? [] : output;
  for (const child of kids(node)) addInline(child, target, ref, depth + 1, markBlocks);
  if (type && target.length) output.push(href ? { type, href, children: target } : { type, children: target });
  if (boundary) output.push({ type: 'break' });
}

function tidyInlines(tokens, preserveWhitespace = false) {
  if (preserveWhitespace) return tokens;
  let onLine = false;
  let space = null;
  let lastBreak = null;
  function walk(items) {
    for (const token of items) {
      if (token.type === 'text') {
        token.text = token.text.replace(/[\t\n\f\r ]+/gu, ' ');
        if (!onLine || space) token.text = token.text.replace(/^ /u, '');
        if (token.text) {
          onLine = true;
          space = token.text.endsWith(' ') ? token : null;
          lastBreak = null;
        }
      } else if (token.type === 'break') {
        if (space) space.text = space.text.slice(0, -1);
        space = null;
        if (!onLine) token.empty = true;
        else lastBreak = token;
        onLine = false;
      } else if (token.children) walk(token.children);
      else { onLine = true; space = null; lastBreak = null; }
    }
  }
  function trim(items) {
    return items.filter((item) => {
      if (item.children) item.children = trim(item.children);
      return !item.empty && (item.type !== 'text' || item.text) && (!item.children || item.children.length);
    });
  }
  walk(tokens);
  if (space) space.text = space.text.slice(0, -1);
  if (lastBreak) lastBreak.empty = true;
  return trim(tokens);
}

function inlinesOf(node, ref, { preserveWhitespace = false, markBlocks = false } = {}) {
  const output = [];
  for (const child of kids(node)) addInline(child, output, ref, 0, markBlocks);
  return tidyInlines(output, preserveWhitespace);
}

function plainInlines(inlines) {
  return inlines.map((item) => item.children ? plainInlines(item.children) : item.text ?? item.alt ?? (item.type === 'break' ? ' ' : '')).join('');
}

function headingLevel(node) {
  return /^h[1-6]$/u.test(tag(node)) ? Math.max(1, Number(tag(node)[1]) - 1) : null;
}

function isAbstract(node) {
  return css(node, 'ltx_abstract') || attr(node, 'role') === 'doc-abstract';
}

function isEquation(node) {
  return css(node, 'ltx_equation') || css(node, 'ltx_equationgroup') || css(node, 'ltx_eqn_table');
}

/** Parse a paper into renderable data. No input HTML, CSS or scripting is returned. */
export function parsePaperHtml(html, input) {
  let ref = normalizeArxivInput(typeof input === 'string' ? input : input?.id);
  if (typeof html !== 'string') throw new PaperError('invalid_html', 'Expected arXiv HTML text.');
  if (Buffer.byteLength(html, 'utf8') > MAX_BYTES) throw new PaperError('too_large', 'The arXiv HTML exceeds the parsing limit.');
  const doc = parse(html, { scriptingEnabled: false });
  const requested = splitId(ref.id);
  if (!requested.version) {
    // The official HTML header links back to the version represented in the
    // article even when the HTML request itself did not redirect.
    const officialLink = first(doc, node => tag(node) === 'a' && attr(node, 'aria-label') === 'Back to abstract page', () => false);
    const href = attr(officialLink, 'href');
    if (href.startsWith('/abs/')) {
      const version = splitId(href.slice('/abs/'.length));
      if (version?.version && samePaper(requested, version)) ref = reference(version);
    }
  }
  let nodeCount = 0;
  for (const node of descendants(doc, null)) {
    if (++nodeCount > MAX_NODES) throw new PaperError('invalid_html', 'The arXiv paper contains too many nodes.');
  }
  const article = first(doc, (node) => tag(node) !== 'body' && css(node, 'ltx_document')) ?? first(doc, (node) => tag(node) === 'article');
  const main = first(doc, (node) => tag(node) === 'main' || attr(node, 'role') === 'main');
  const body = first(doc, (node) => tag(node) === 'body');
  const root = article ?? main ?? body;
  const titleNode = first(root, (node) => css(node, 'ltx_title_document')) ?? first(root, (node) => tag(node) === 'h1');
  const meta = first(doc, (node) => tag(node) === 'meta' && attr(node, 'name').toLowerCase() === 'citation_title', () => false);
  const title = text((titleNode && plainInlines(inlinesOf(titleNode, ref))) || attr(meta, 'content'));
  if (!article && !meta && /(?:html (?:is |version is |rendering is )?(?:not (?:yet )?available|unavailable)|no html (?:version|rendering)(?: is)? available|html conversion (?:failed|not available))/iu.test(text(`${title} ${readableText(root).slice(0, 2048)}`))) {
    throw new PaperError('html_unavailable', 'arXiv does not provide HTML for this paper.');
  }
  if (!title || (!article && !main && !meta && !css(body, 'ltx_document') && !css(titleNode, 'ltx_title_document'))) {
    throw new PaperError('invalid_html', 'The HTML did not contain a recognizable arXiv paper title.');
  }

  const reserved = new Set();
  for (const node of descendants(root, child => ignored(child, true))) if (ID.test(attr(node, 'id'))) reserved.add(attr(node, 'id'));
  const used = new Set();
  const aliases = new Map();
  let sequence = 0;
  function allocate(kind, ...nodes) {
    const sources = nodes.map((node) => attr(node, 'id')).filter((id) => ID.test(id));
    let id = sources.find((source) => !used.has(source) && !aliases.has(source));
    if (!id) {
      do { id = `arxiv-${kind}-${++sequence}`; } while (used.has(id) || reserved.has(id));
    }
    used.add(id);
    for (const source of sources) if (!used.has(source) && !aliases.has(source)) aliases.set(source, id);
    return id;
  }
  const sections = [];
  let current;
  function section(label, level, ...nodes) {
    current = { id: allocate('section', ...nodes), level, title: label, blocks: [] };
    sections.push(current);
  }
  const push = (block) => {
    if (!current) section('', 0);
    current.blocks.push(block);
  };

  function paragraph(node, type = 'paragraph') {
    const inlines = inlinesOf(node, ref, { preserveWhitespace: type === 'pre', markBlocks: type === 'quote' });
    return inlines.length ? { id: allocate(type, node), type, inlines } : null;
  }

  function toFigure(node) {
    const single = tag(node) === 'img' || svgObject(node);
    const isCaption = child => tag(child) === 'figcaption' || css(child, 'ltx_caption');
    const captionNode = single ? undefined : kids(node).find(child => isCaption(child) && !ignored(child)) ?? first(node, isCaption);
    const tableNode = single ? undefined : first(node, (child) => tag(child) === 'table');
    if (tableNode && css(node, 'ltx_table')) return toTable(tableNode, node, captionNode);
    const images = [];
    const content = single ? [node] : descendants(node, child => child === captionNode || ignored(child, true));
    for (const child of content) {
      if (tag(child) !== 'img' && !svgObject(child)) continue;
      const image = imageData(child, ref);
      if (image) images.push(image);
    }
    const caption = captionNode ? inlinesOf(captionNode, ref, { markBlocks: true }) : [];
    if (images.length || caption.length) return { id: allocate('figure', node, captionNode), type: 'figure', images, caption };
    const alt = tag(node) === 'img' ? text(attr(node, 'alt')) : '';
    return alt ? { id: allocate('paragraph', node), type: 'paragraph', inlines: [{ type: 'text', text: alt }] } : null;
  }

  function toTable(node, figureNode, figureCaption) {
    const captionNode = figureCaption ?? kids(node).find((child) => tag(child) === 'caption' && !ignored(child));
    const caption = captionNode ? inlinesOf(captionNode, ref, { markBlocks: true }) : [];
    const rows = [];
    const rowTags = new Set(['thead', 'tbody', 'tfoot']);
    const rowNodes = kids(node).flatMap((child) => ignored(child) ? [] : rowTags.has(tag(child)) ? kids(child) : [child]);
    for (const row of rowNodes) {
      if (tag(row) !== 'tr' || ignored(row)) continue;
      const cells = [];
      for (const cell of kids(row)) {
        if (!['td', 'th'].includes(tag(cell)) || ignored(cell)) continue;
        const item = { header: tag(cell) === 'th', inlines: inlinesOf(cell, ref, { markBlocks: true }) };
        const colspan = attr(cell, 'colspan');
        const rowspan = attr(cell, 'rowspan');
        if (/^[1-9][0-9]{0,2}$/u.test(colspan) && colspan !== '1') item.colspan = Number(colspan);
        if (/^[1-9][0-9]{0,2}$/u.test(rowspan) && rowspan !== '1') item.rowspan = Number(rowspan);
        cells.push(item);
      }
      if (cells.length) rows.push(cells);
    }
    return rows.length || caption.length ? { id: allocate('table', figureNode, node, captionNode), type: 'table', caption, rows } : null;
  }

  function displayMath(node, emit) {
    const maths = tag(node) === 'math' ? [node] : [...descendants(node)].filter((child) => tag(child) === 'math' && child.namespaceURI === MATH_NS);
    if (!maths.length) return false;
    const label = tag(node) === 'math' ? '' : text(readableText(first(node, (child) => css(child, 'ltx_tag_equation')))).slice(0, 100);
    for (const [index, item] of maths.entries()) {
      const block = { id: allocate('math', index === 0 ? node : undefined, item), type: 'math', math: mathValue(item, true) };
      if (index === 0 && label) block.label = label;
      emit(block);
    }
    return true;
  }

  function asList(node, depth) {
    const ordered = tag(node) === 'ol';
    const list = { id: allocate('list', node), type: 'list', ordered, items: [] };
    const start = attr(node, 'start');
    if (ordered && /^[+-]?[0-9]{1,7}$/u.test(start) && Number(start) !== 1) list.start = Number(start);
    for (const li of kids(node)) {
      if (tag(li) !== 'li' || ignored(li)) continue;
      const item = { id: allocate('item', li), blocks: [] };
      flow(li, (block) => item.blocks.push(block), null, depth + 1);
      list.items.push(item);
    }
    return list.items.length ? list : null;
  }

  function flow(container, emit, sectionsAllowed, depth = 0, scope = null) {
    if (depth > MAX_DEPTH) throw new PaperError('invalid_html', 'The arXiv paper contains excessively nested markup.');
    let pending = [];
    let source = container;
    const flush = () => {
      const inlines = tidyInlines(pending);
      pending = [];
      if (inlines.length) {
        emit({ id: allocate('paragraph', source), type: 'paragraph', inlines });
        source = undefined;
      }
    };
    const emitChild = (block) => {
      const id = attr(source, 'id');
      if (ID.test(id) && !used.has(id) && !aliases.has(id)) aliases.set(id, block.id);
      source = undefined;
      emit(block);
    };
    for (const node of kids(container)) {
      if (node === titleNode || ignored(node, true)) continue;
      const name = tag(node);
      const level = headingLevel(node);
      if (level !== null) {
        flush();
        const label = text(plainInlines(inlinesOf(node, ref)));
        if (sectionsAllowed && label) section(label,
          css(node, 'ltx_title_abstract') || isAbstract(scope) ? 1 : level, scope, node);
        else {
          const block = paragraph(node);
          if (block) emit(block);
        }
        continue;
      }
      if (BLOCK_TAGS.has(name) || IMAGE_TAGS.has(name) || WRAPPERS.has(name) || isEquation(node)
          || (name === 'math' && attr(node, 'display') === 'block')) {
        flush();
        let block = null;
        if (!IMAGE_TAGS.has(name) && (isEquation(node) || name === 'math') && displayMath(node, emitChild)) continue;
        if (name === 'figure' || IMAGE_TAGS.has(name) || css(node, 'ltx_figure')) block = toFigure(node);
        else if (name === 'table') block = toTable(node);
        else if (name === 'ul' || name === 'ol') block = asList(node, depth);
        else if (name === 'pre') block = paragraph(node, 'pre');
        else if (name === 'blockquote') block = paragraph(node, 'quote');
        else if (name === 'p' && kids(node).every((child) => !BLOCK_TAGS.has(tag(child)) && !WRAPPERS.has(tag(child))
            && !(tag(child) === 'math' && attr(child, 'display') === 'block'))) {
          // Keep a standalone picture as a figure; only mixed prose needs inline tokens.
          const content = kids(node).filter(child => child.nodeName === '#text' ? child.value.trim() : tag(child) && !ignored(child, true));
          if (content.length === 1 && IMAGE_TAGS.has(tag(content[0]))) block = toFigure(content[0]);
          else {
            const inlines = inlinesOf(node, ref);
            if (inlines.length) block = { id: allocate('paragraph', node, source), type: 'paragraph', inlines };
          }
        } else {
          const newScope = (name === 'section' || isAbstract(node) || /(?:^|\s)ltx_(?:chapter|section|subsection|subsubsection|appendix|bibliography)(?:\s|$)/u.test(attr(node, 'class')))
            ? node : scope;
          if (sectionsAllowed && isAbstract(node) && !kids(node).some((child) => headingLevel(child) !== null)) section('Abstract', 1, node);
          flow(node, emitChild, sectionsAllowed, depth + 1, newScope);
        }
        if (block) emitChild(block);
      } else addInline(node, pending, ref, depth);
    }
    flush();
  }
  flow(root, push, true);

  // Rewrite only known source IDs that were mapped to another emitted ID (e.g. a section heading).
  function rewrite(value) {
    if (!value || typeof value !== 'object') return;
    if (value.type === 'link' && value.href.startsWith('#')) {
      const canonical = aliases.get(decodeURIComponent(value.href.slice(1)));
      if (canonical) value.href = `#${encodeURIComponent(canonical)}`;
    }
    if (Array.isArray(value)) for (const child of value) rewrite(child);
    else for (const [key, item] of Object.entries(value)) if (key !== 'mathml') rewrite(item);
  }
  rewrite(sections);
  return { ...ref, title, sections };
}
