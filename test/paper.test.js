import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchPaper, normalizeArxivInput, PaperError, parsePaperHtml } from '../paper.js';

const ID = '2401.01234';
const VERSION = `${ID}v2`;
const HTML_URL = `https://arxiv.org/html/${ID}`;
const FIXTURE = `<!doctype html><html><head>
  <title>arXiv | Wrapper title</title><base href="https://example.net/">
</head><body><header>Site banner</header><nav>Global navigation</nav>
<article class="ltx_document">
  <h1 class="ltx_title_document">A&nbsp; Study of <em>Things</em> &amp; More</h1>
  <div class="ltx_authors">Ada &amp; Lin</div>
  <div class="ltx_abstract" id="abstract1"><h6 class="ltx_title_abstract">Abstract</h6><p>First finding.</p></div>
  <section id="S1"><h2 id="heading1">1   Introduction</h2>
    <div class="ltx_para" id="S1.p1"><p>Read <strong>bold</strong> and <i>italics</i> with
       <a href="#heading1">a section link</a>, <a href="https://example.org/work?a=1&amp;b=2">a source</a>,
       <a href="/abs/1706.03762">an arXiv reference</a>, and
       <a href="jav&#x61;script:bad()">plain text</a>.<br>Next line.</p></div>
    <p>Inline <math display="inline" alttext="x^2" onclick="EVIL_ATTRIBUTE"><msup><mi>x</mi><mn>2</mn></msup></math>.</p>
    <table class="ltx_equation ltx_eqn_table" id="E1"><tr>
      <td class="ltx_eqn_cell"><math display="block"><semantics><mfrac linethickness="2px" style="EVIL_STYLE"><mi xlink:href="https://evil.example/">a</mi><mi>b</mi></mfrac><annotation encoding="application/x-tex">a/b</annotation><annotation-xml encoding="text/html"><script>EVIL_MATH_SCRIPT</script><span>EVIL_ANNOTATION</span></annotation-xml></semantics></math></td>
      <td class="ltx_tag_equation">(1)</td></tr></table>
    <figure class="ltx_figure" id="S1.F1" onclick="EVIL_ATTRIBUTE">
       <img src="${VERSION}/figures/work%20flow.png" srcset="https://evil.example/tracking.png 2x" alt="Workflow">
       <img src="figures/result.webp" onerror="EVIL_ATTRIBUTE"><img src="https://arxiv.org/html/${VERSION}/images/second.png">
       <img src="https://evil.example/wrong.png"><img src="https://arxiv.org/static/not-a-paper.svg">
       <img src="/html/2402.00001v1/other-paper.png"><img src="/html/${VERSION}/bad%252fimg.png">
       <img src="data:image/svg+xml,bad"><svg><text>EVIL_SVG</text></svg>
       <figcaption>Figure 1: <em>Workflow</em> with <a href="#E1">Equation 1</a>.</figcaption>
    </figure>
    <ol start="2"><li>First item<ul><li>Nested item.</li></ul></li><li>Another item.</li></ol>
    <figure class="ltx_table" id="T1"><table><tr><th>Label</th><th colspan="2">Score</th></tr><tr><td>Model</td><td>42</td><td>43</td></tr></table><figcaption>Table 1.</figcaption></figure>
    <blockquote><p>Line one.</p><p>Line two.</p></blockquote><pre>  a\n    b</pre>
    <section id="S1.SS1"><h3>1.1 Result</h3><p>Conclusion.</p></section>
  </section>
  <script>EVIL_SCRIPT</script><style>EVIL_CSS</style><iframe>EVIL_FRAME</iframe><noscript>EVIL_NOSCRIPT</noscript>
  <p hidden>EVIL_HIDDEN</p><nav>EVIL_NAV</nav>
</article><footer>Site footer</footer></body></html>`;

const hasCode = (code) => (error) => error instanceof PaperError && error.code === code;
const htmlResponse = (body = FIXTURE, init = {}) => new Response(body, { ...init, headers: { 'content-type': 'text/html; charset=utf-8', ...init.headers } });
const redirect = (location, status = 302) => new Response(null, { status, headers: { location } });
const tokens = (inlines) => inlines.flatMap((item) => [item, ...(item.children ? tokens(item.children) : [])]);

function fakeFetch(...responses) {
  const calls = [];
  return {
    calls,
    fetch: async (url, options) => {
      calls.push({ url, options });
      assert.ok(responses.length, 'unexpected fetch');
      const next = responses.shift();
      if (next instanceof Error) throw next;
      return next;
    },
  };
}

test('normalizes modern, versioned legacy and strict paper links', () => {
  for (const input of [ID, ` ${ID} `, `https://arxiv.org/abs/${ID}`, HTML_URL, `https://arxiv.org/pdf/${ID}.pdf`]) {
    assert.deepEqual(normalizeArxivInput(input), { id: ID, absUrl: `https://arxiv.org/abs/${ID}`, htmlUrl: HTML_URL });
  }
  assert.equal(normalizeArxivInput('https://arxiv.org/html/2401.1234v10').id, '2401.1234v10');
  assert.equal(normalizeArxivInput('https://arxiv.org/abs/math.GT/0309136v3').id, 'math.GT/0309136v3');
  assert.equal(normalizeArxivInput('https://arxiv.org/pdf/hep-th/9901001v1.pdf').id, 'hep-th/9901001v1');
});

test('strict input never accepts alternate authority, paths, queries, fragments or malformed IDs', () => {
  for (const input of [undefined, '', 'arXiv:2401.01234', '2413.01234', '2401.01234v0', '2401.01234v02',
    '2401.01234v', '\\html\\2401.01234', 'https://arxiv.org:443/abs/2401.01234', 'https://arxiv.org./abs/2401.01234',
    'https://arxiv.org@evil.example/abs/2401.01234', 'https://evil.example@arxiv.org/abs/2401.01234',
    'http://arxiv.org/abs/2401.01234', '//arxiv.org/abs/2401.01234', 'https://export.arxiv.org/abs/2401.01234',
    'https://arxiv.org/abs/%322401.01234', 'https://arxiv.org/abs/../abs/2401.01234',
    'https://arxiv.org/abs/2401.01234?x=1', 'https://arxiv.org/abs/2401.01234#s', 'https://arxiv.org/abs/2401.01234/',
    `2401.01234v${'1'.repeat(200)}`]) {
    assert.throws(() => normalizeArxivInput(input), hasCode('invalid_input'), String(input));
  }
});

test('parses structured sections, text and safe links with deterministic IDs', () => {
  const paper = parsePaperHtml(FIXTURE, `https://arxiv.org/abs/${ID}`);
  assert.equal(paper.title, 'A Study of Things & More');
  assert.deepEqual(paper.sections.map(({ level, title }) => [level, title]), [[0, ''], [1, 'Abstract'], [1, '1 Introduction'], [2, '1.1 Result']]);
  assert.equal(paper.sections[1].id, 'abstract1');
  assert.equal(paper.sections[2].id, 'S1');
  assert.equal(paper.sections[3].id, 'S1.SS1');
  assert.equal(paper.sections[0].blocks[0].inlines[0].text, 'Ada & Lin');
  const paragraph = paper.sections[2].blocks[0];
  assert.equal(paragraph.id, 'S1.p1');
  assert.deepEqual(tokens(paragraph.inlines).filter((i) => i.type === 'link').map((i) => i.href),
    ['#S1', 'https://example.org/work?a=1&b=2', 'https://arxiv.org/abs/1706.03762']);
  assert.deepEqual(tokens(paragraph.inlines).filter((i) => ['strong', 'em', 'break'].includes(i.type)).map((i) => i.type),
    ['strong', 'em', 'break']);
  assert.match(JSON.stringify(paragraph), /plain text/);
  assert.deepEqual(JSON.parse(JSON.stringify(paper)), paper);
  assert.deepEqual(parsePaperHtml(FIXTURE, ID), paper);
});

test('pins the official abstract-link version without trusting a different paper ID', () => {
  const withHeader = FIXTURE.replace('Site banner', `<a aria-label="Back to abstract page" href="/abs/${VERSION}">Abstract page</a>`);
  assert.equal(parsePaperHtml(withHeader, ID).id, VERSION);
  assert.equal(parsePaperHtml(withHeader, `${ID}v1`).id, `${ID}v1`);
  assert.equal(parsePaperHtml(withHeader.replace(`/abs/${VERSION}`, '/abs/2402.00001v9'), ID).id, ID);
});

test('retains display math, captions, same-paper images, table spans and list/quote/pre layout', () => {
  const { sections } = parsePaperHtml(FIXTURE, ID);
  const [, paragraph, equation, figure, list, table, quote, pre] = sections[2].blocks;
  const inline = paragraph.inlines.find((item) => item.type === 'math');
  assert.equal(inline.display, false);
  assert.equal(inline.text, 'x^2');
  assert.equal(inline.mathml.children[0].tag, 'msup');
  assert.equal(equation.id, 'E1');
  assert.equal(equation.math.display, true);
  assert.equal(equation.math.text, 'a/b');
  assert.equal(equation.label, '(1)');
  assert.deepEqual(equation.math.mathml.children[0].children[0], {
    tag: 'mfrac', attrs: { linethickness: '2px' }, children: [{ tag: 'mi', attrs: {}, children: ['a'] }, { tag: 'mi', attrs: {}, children: ['b'] }],
  });
  assert.deepEqual(figure.images, [
    { src: `https://arxiv.org/html/${VERSION}/figures/work%20flow.png`, alt: 'Workflow' },
    { src: `https://arxiv.org/html/${ID}/figures/result.webp`, alt: '' },
    { src: `https://arxiv.org/html/${VERSION}/images/second.png`, alt: '' },
  ]);
  assert.equal(figure.caption.find((i) => i.type === 'link').href, '#E1');
  assert.equal(list.start, 2);
  assert.equal(list.items[0].blocks[1].items[0].blocks[0].inlines[0].text, 'Nested item.');
  assert.equal(table.id, 'T1');
  assert.equal(table.rows[0][1].colspan, 2);
  assert.equal(table.rows[1][1].inlines[0].text, '42');
  assert.equal(table.caption[0].text, 'Table 1.');
  assert.deepEqual(quote.inlines, [{ type: 'text', text: 'Line one.' }, { type: 'break' }, { type: 'text', text: 'Line two.' }]);
  assert.equal(pre.inlines[0].text, '  a\n    b');
});

test('drops active markup, attributes, site chrome, credentials, image lookalikes and foreign resources', () => {
  const paper = parsePaperHtml(FIXTURE, VERSION);
  assert.doesNotMatch(JSON.stringify(paper), /EVIL_|site (?:banner|footer)|global navigation|javascript:|evil\.example|srcset|onclick|xlink:/iu);
  const malformed = `<article><h1>Safety</h1><p id="p">A<a href="data:text/html,bad">B</a><a href="https://user@example.org/path">C</a><a href="&#x09;javascript:bad">D</a></p><figure>
    <img src="//arxiv.org/html/${VERSION}/ambiguous.png"><img src="/html/${ID}v1/wrong-version.png">
    <img src="/html/${VERSION}/fig.png?query=1"><img src="/html/${VERSION}/fig.png#fragment">
    <img src="https://arxiv.org.evil.example/html/${VERSION}/lookalike.png"><img src="/html/${VERSION}/%2ftracking.png">
    <img src="/html/${VERSION}/download.html"><figcaption>Caption</figcaption></figure></article>`;
  const blocks = parsePaperHtml(malformed, VERSION).sections[0].blocks;
  assert.deepEqual(blocks[0].inlines.map((item) => item.text), ['A', 'B', 'C', 'D']);
  assert.deepEqual(blocks[1].images, []);
});

test('limits malformed or excessive HTML and recognizes an HTML-unavailable response page', () => {
  assert.throws(() => parsePaperHtml('<title>Oops</title><p>No resource.</p>', ID), hasCode('invalid_html'));
  assert.throws(() => parsePaperHtml('<h1>arXiv</h1><p>HTML is not yet available for this paper.</p>', ID), hasCode('html_unavailable'));
  assert.throws(() => parsePaperHtml(`<article><h1>Title</h1>${'<div>'.repeat(110)}hi`, ID), hasCode('invalid_html'));
  assert.throws(() => parsePaperHtml('x'.repeat(16 * 1024 * 1024 + 1), ID), hasCode('too_large'));
});

test('fetches only canonical HTML, even for a PDF input, and follows a manual version pin', async () => {
  const fake = fakeFetch(redirect(`/html/${VERSION}`), htmlResponse());
  const result = await fetchPaper(`https://arxiv.org/pdf/${ID}.pdf`, fake);
  assert.equal(result.id, VERSION);
  assert.equal(result.htmlUrl, `${HTML_URL}v2`);
  assert.deepEqual(fake.calls.map(({ url }) => url), [HTML_URL, `${HTML_URL}v2`]);
  for (const { options } of fake.calls) {
    assert.equal(options.redirect, 'manual');
    assert.ok(options.signal instanceof AbortSignal);
    assert.match(options.headers.accept, /text\/html/);
  }
});

test('does not fetch disallowed redirects or repeat a visited URL', async () => {
  for (const location of ['https://evil.example/html/2401.01234', '//arxiv.org/html/2401.01234',
    'http://arxiv.org/html/2401.01234', 'https://arxiv.org:443/html/2401.01234', '/html/2402.01234',
    '/html/2401.01234?query=x', '/html/2401.01234#hash', '/api/query', `/html/${ID}`]) {
    const fake = fakeFetch(redirect(location));
    await assert.rejects(fetchPaper(ID, fake), hasCode('network_error'), location);
    assert.equal(fake.calls.length, 1);
  }
  const fake = fakeFetch(redirect(`/html/${ID}v3`));
  await assert.rejects(fetchPaper(VERSION, fake), hasCode('network_error'));
  assert.equal(fake.calls.length, 1);
  const never = fakeFetch();
  await assert.rejects(fetchPaper('https://evil.example/', never), hasCode('invalid_input'));
  assert.equal(never.calls.length, 0);
});

test('distinguishes unavailable HTML from HTTP/server and transport failures', async () => {
  for (const [response, code] of [
    [new Response(null, { status: 404 }), 'html_unavailable'],
    [new Response(null, { status: 410 }), 'html_unavailable'],
    [redirect(`/abs/${VERSION}`), 'html_unavailable'],
    [redirect(`https://arxiv.org/pdf/${VERSION}.pdf`), 'html_unavailable'],
    [new Response('%PDF-1.7', { headers: { 'content-type': 'application/pdf' } }), 'html_unavailable'],
    [new Response(null, { status: 429 }), 'network_error'],
    [new Response(null, { status: 503 }), 'network_error'],
    [new TypeError('offline'), 'network_error'],
  ]) {
    const fake = fakeFetch(response);
    await assert.rejects(fetchPaper(ID, fake), hasCode(code));
    assert.equal(fake.calls.length, 1);
  }
});

test('limits both declared and streamed byte counts and cancels oversized streams', async () => {
  const declared = fakeFetch(htmlResponse('', { headers: { 'content-length': '200' } }));
  await assert.rejects(fetchPaper(ID, { ...declared, maxBytes: 100 }), hasCode('too_large'));
  let canceled = false;
  const stream = new ReadableStream({
    start(controller) { controller.enqueue(new TextEncoder().encode('ééé')); },
    cancel() { canceled = true; },
  });
  await assert.rejects(fetchPaper(ID, { ...fakeFetch(htmlResponse(stream)), maxBytes: 5 }), hasCode('too_large'));
  assert.equal(canceled, true);
});

test('times out both fetch and body read even when injected operations do not honor abort', async () => {
  let signal;
  await assert.rejects(fetchPaper(ID, { timeoutMs: 10, fetch: (_, options) => {
    signal = options.signal;
    return new Promise(() => {});
  } }), hasCode('timeout'));
  assert.equal(signal.aborted, true);
  let canceled = false;
  const stalled = new ReadableStream({ pull() {}, cancel() { canceled = true; } });
  await assert.rejects(fetchPaper(ID, { ...fakeFetch(htmlResponse(stalled)), timeoutMs: 10 }), hasCode('timeout'));
  assert.equal(canceled, true);
});

test('preserves the caller abort reason and cancels the underlying request or body', async () => {
  const reason = new Error('reader switched papers');
  const never = fakeFetch();
  await assert.rejects(fetchPaper(ID, { ...never, signal: AbortSignal.abort(reason) }), (error) => error === reason);
  assert.equal(never.calls.length, 0);

  const controller = new AbortController();
  let observed;
  const pending = fetchPaper(ID, { signal: controller.signal, fetch: (_, { signal }) => {
    observed = signal;
    return new Promise(() => {});
  } });
  await Promise.resolve();
  controller.abort(reason);
  await assert.rejects(pending, (error) => error === reason);
  assert.equal(observed.reason, reason);

  const bodyController = new AbortController();
  let canceled = false;
  const stalled = new ReadableStream({ pull() {}, cancel() { canceled = true; } });
  const reading = fetchPaper(ID, { ...fakeFetch(htmlResponse(stalled)), signal: bodyController.signal });
  await new Promise((resolve) => setImmediate(resolve));
  bodyController.abort(reason);
  await assert.rejects(reading, (error) => error === reason);
  assert.equal(canceled, true);
});
