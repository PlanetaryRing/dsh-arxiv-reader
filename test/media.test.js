import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, readdir, rm, symlink, link, utimes, lstat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  createMediaCache, translateInline, createSpeakableScript, createDeepSeekTts,
  validateWav, normalizeTtsLanguage, splitTtsText, DEFAULT_AUDIO_CACHE_BYTES, DEFAULT_TRANSLATION_CACHE_BYTES,
  DEEPSEEK_TTS_URL, translationPlan,
} from '../media.js';

const fixtureKey = 'mock-api-key-do-not-log';
const fixtureText = 'Test narration.';
const workspace = fileURLToPath(new URL('../..', import.meta.url));

async function fixture(t) {
  const root = await mkdtemp(path.join(workspace, '.arxiv-media-test-'));
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 4, retryDelay: 20 }));
  return root;
}

function wav(samples = 5, sample = 17) {
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write('RIFF');
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(24000, 24);
  buffer.writeUInt32LE(48000, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) buffer.writeInt16LE(sample, 44 + i * 2);
  return buffer;
}

function streamed(parts, headers = {}) {
  return new Response(new ReadableStream({ start(controller) {
    for (const part of parts) controller.enqueue(part);
    controller.close();
  } }), { headers: { 'Content-Type': 'audio/wav', ...headers } });
}
const inputFields = prompt => JSON.parse(prompt.split('\n\nInput data (JSON):\n').at(-1));
const markerPattern = /\[\[\[ARXIV_\w+_\d+\]\]\]/gu;

function checkReject(promise, re) {
  return assert.rejects(promise, error => {
    assert.match(error.message, re);
    assert.equal(error.message.includes(fixtureKey), false);
    assert.equal(error.message.includes(fixtureText), false);
    return true;
  });
}

test('translation preserves formula, links, citations, and nesting; route and prompt identify cache', async t => {
  const root = await fixture(t);
  const cache = createMediaCache({ workspaceRoot: root });
  const math = { type: 'math', display: false, text: 'x^2', mathml: { tag: 'math', children: ['x'] } };
  const cite = { type: 'citation', citeKey: 'paper A' };
  const link = { type: 'link', href: 'https://example.invalid', children: [{ type: 'text', text: 'original link' }] };
  const tokens = [{ type: 'text', text: ' Before ' }, math, { type: 'em', children: [{ type: 'text', text: ' Emphasis ' }, cite] },
    link, { type: 'break' }, { type: 'text', text: ' After ' }];
  const route = { model: 'm', provider: 'p' };
  let generations = 0;
  async function generate({ prompt, route: selected, signal }) {
    generations++;
    assert.equal(signal?.aborted, false);
    assert.deepEqual(selected, route);
    assert.doesNotMatch(prompt, /example\.invalid|x\^2|paper A|original link/);
    const input = inputFields(prompt);
    assert.equal(input.targetLanguage, 'fr');
    return input.text.replace('Before', 'Avant').replace('Emphasis', 'Accentuation').replace('After', 'Après');
  }
  const options = { tokens, targetLanguage: 'fr', route, generate, cache, prompt: 'Use standard terminology.' };
  const [first, second] = await Promise.all([translateInline(options), translateInline(options)]);
  const expected = [{ type: 'text', text: ' Avant ' }, math, { type: 'em', children: [{ type: 'text', text: ' Accentuation ' }, cite] },
    link, { type: 'break' }, { type: 'text', text: ' Après ' }];
  assert.deepEqual(first, expected);
  assert.deepEqual(second, expected);
  assert.notEqual(first[1], math);
  assert.equal(generations, 1);
  const fresh = createMediaCache({ workspaceRoot: root });
  assert.deepEqual(await translateInline({ ...options, cache: fresh, route: { provider: 'p', model: 'm' } }), expected);
  assert.equal(generations, 1);
  await translateInline({ ...options, prompt: 'Use short sentences.' });
  assert.equal(generations, 2);
  await translateInline({ ...options, route: { model: 'm2', provider: 'p' }, generate: async ({ prompt }) => { generations++; return inputFields(prompt).text; } });
  assert.equal(generations, 3);
});

test('missing, duplicated, changed, extra or reordered translation placeholders are not cached', async t => {
  const root = await fixture(t);
  const cache = createMediaCache({ workspaceRoot: root });
  const options = { text: 'First [[FORMULA]] then %CITE% finally.', placeholders: ['%CITE%'], targetLanguage: 'en', route: 'r', cache };
  const variants = [
    (text, a) => text.replace(a, ''),
    (text, a) => text.replace(a, a + a),
    (text, a) => text.replace(a, a.replace('ARXIV', 'arxiv')),
    (text, a, b) => text.replace(a, 'SWAP').replace(b, a).replace('SWAP', b),
    text => `${text} [[EXTRA]]`,
    (text, a, b) => `First ${a}${b} finally.`,
  ];
  for (const variant of variants) {
    await checkReject(translateInline({ ...options, generate: async ({ prompt }) => {
      const { text } = inputFields(prompt);
      const [a, b] = text.match(markerPattern);
      return variant(text, a, b);
    } }), /placeholder|boundaries/i);
  }
  assert.deepEqual(await readdir(root), []);
  assert.equal(await translateInline({ ...options, generate: async ({ prompt }) => inputFields(prompt).text }), options.text);
});

test('protected-only inline fragments skip generation; script rejects markup and nontext', async t => {
  const root = await fixture(t);
  const cache = createMediaCache({ workspaceRoot: root });
  const route = 'route-model';
  const tokens = [{ type: 'math', text: 'f(x)', display: false }, { type: 'break' }];
  assert.deepEqual(await translateInline({ tokens, targetLanguage: 'en', route, generate: () => assert.fail('unexpected generation') }), tokens);
  const options = { text: 'The result in Figure 2.', language: 'en', route, cache };
  for (const value of [{ text: 'no' }, ' \n ', '```markdown\n# test\n```', 'https://example.invalid', '\\(x+y\\)']) {
    await assert.rejects(createSpeakableScript({ ...options, generate: () => value }), /invalid|markup/i);
  }
  assert.deepEqual(await readdir(root), []);
  const spoken = 'The result is shown in the second figure.';
  assert.equal(await createSpeakableScript({ ...options, generate: ({ prompt }) => {
    assert.deepEqual(inputFields(prompt), { language: 'en', text: options.text });
    return `\`\`\`text\n${spoken}\n\`\`\``;
  } }), spoken);
  assert.equal(await createSpeakableScript({ ...options, generate() { assert.fail('cached script should be reused'); } }), spoken);
});

test('WAV validation checks complete container, chunk sizes, alignment and required chunks', () => {
  const audio = wav();
  const junk = Buffer.from([74, 85, 78, 75, 1, 0, 0, 0, 255, 0]);
  const withJunk = Buffer.concat([audio.subarray(0, 12), junk, audio.subarray(12)]);
  withJunk.writeUInt32LE(withJunk.length - 8, 4);
  assert.equal(validateWav(audio), true);
  assert.equal(validateWav(withJunk), true);
  assert.equal(validateWav(audio.subarray(0, -2)), false);
  assert.equal(validateWav(Buffer.concat([audio, Buffer.alloc(2)])), false);
  assert.equal(validateWav(wav(0)), false);
  for (const change of [
    b => b.write('NOPE', 36), b => b.writeUInt32LE(100, 40), b => b.writeUInt32LE(3, 40),
    b => b.writeUInt32LE(2, 28), b => b.writeUInt16LE(1, 32), b => b.writeUInt16LE(0, 22),
    b => b.writeUInt16LE(0x99, 20), b => b.writeUInt32LE(0xffffffff, 4),
  ]) {
    const bad = Buffer.from(audio);
    change(bad);
    assert.equal(validateWav(bad), false);
  }
});

test('TTS requests streamed PCM and produces cacheable WAV with final sample sizes', async t => {
  const root = await fixture(t);
  const cache = createMediaCache({ workspaceRoot: root });
  const bytes = wav();
  let calls = 0;
  const synth = createDeepSeekTts({ retries: 0, fetch: async (url, request) => {
    calls++;
    assert.equal(url, DEEPSEEK_TTS_URL);
    assert.equal(url, 'https://api.deepseek.com/v1/tools/tts');
    assert.equal(request.method, 'POST');
    assert.equal(request.redirect, 'manual');
    assert.equal(request.headers.Authorization, `Bearer ${fixtureKey}`);
    assert.equal(request.headers.Accept, 'audio/pcm');
    assert.deepEqual(JSON.parse(request.body), { text: fixtureText, voice_id: 'tide', format: 'pcm', filter_markdown: false });
    const pcm = bytes.subarray(44);
    return streamed([pcm.subarray(0, 1), pcm.subarray(1, 7), pcm.subarray(7)], { 'Content-Type': 'audio/pcm' });
  } });
  const opts = { text: fixtureText, language: 'en-US', apiKey: fixtureKey, voice: 'tide', filterMarkdown: false, cache };
  const [first, second] = await Promise.all([synth(opts), synth(opts)]);
  assert.equal(calls, 1);
  assert.deepEqual(first, bytes);
  assert.deepEqual(second, bytes);
  first.fill(0);
  assert.deepEqual(await synth({ ...opts, language: 'auto' }), bytes);
  assert.equal(calls, 1);
  const files = await readdir(path.join(root, '.dsh-arxiv-reader', 'audio'));
  assert.equal(files.length, 1);
  assert.match(files[0], /^[0-9a-f]{64}\.bin$/);
  const data = await readFile(path.join(root, '.dsh-arxiv-reader', 'audio', files[0]));
  assert.deepEqual(data, bytes);
  assert.deepEqual(await cache.audioStats(), { bytes: bytes.length, limitBytes: DEFAULT_AUDIO_CACHE_BYTES });
});

test('TTS rejects empty, truncated and oversized PCM without caching', async t => {
  const root = await fixture(t);
  const cache = createMediaCache({ workspaceRoot: root });
  const mediaType = { 'Content-Type': 'audio/pcm' };
  const bytes = wav(5).subarray(44);
  const cases = [
    { response: () => streamed([], mediaType), kind: 'audio_incomplete' },
    { response: () => streamed([bytes.subarray(0, -1)], mediaType), kind: 'audio_incomplete' },
    { response: () => streamed([bytes.subarray(0, -2)], { ...mediaType, 'Content-Length': String(bytes.length) }), kind: 'audio_incomplete' },
    { response: () => streamed([Buffer.alloc(18)], mediaType), kind: 'audio' },
    { response: () => streamed([bytes], { 'Content-Type': 'application/octet-stream' }), kind: 'audio_format' },
    { response: () => new Response(new ReadableStream({ pull(controller) { controller.error(new Error('midstream abort')); } }), { headers: mediaType }), kind: 'audio_incomplete' },
  ];
  for (const { response, kind } of cases) {
    const synth = createDeepSeekTts({ retries: 0, maxResponseBytes: 60, fetch: async () => response() });
    await assert.rejects(synth({ text: fixtureText, apiKey: fixtureKey, cache }), { kind });
    assert.deepEqual(await readdir(root), []);
  }
});

test('TTS reuses existing valid WAV cache generated by the previous transport', async t => {
  const cache = createMediaCache({ workspaceRoot: await fixture(t) });
  const oldBody = JSON.stringify({ text: fixtureText, voice_id: 'stella', format: 'wav', filter_markdown: true });
  const expected = wav();
  await cache.write('audio', [1, DEEPSEEK_TTS_URL, oldBody], expected);
  const synth = createDeepSeekTts({ fetch: () => assert.fail('valid cached WAV must not be regenerated') });
  assert.deepEqual(await synth({ text: fixtureText, apiKey: fixtureKey, cache }), expected);
});

test('TTS retries transient status, interruption or truncation; rejects permanent errors without caching', async t => {
  const root = await fixture(t);
  const cache = createMediaCache({ workspaceRoot: root });
  const original = wav();
  const opts = { text: fixtureText, apiKey: fixtureKey, cache };
  const cases = [
    { response: () => new Response(fixtureKey, { status: 400 }), attempts: 1, message: /HTTP 400/ },
    { response: () => new Response('', { status: 302, headers: { Location: 'https://example.invalid' } }), attempts: 1, message: /redirect/i },
    { response: () => new Response('not WAV', { headers: { 'Content-Type': 'text/plain' } }), attempts: 1, message: /supported uncompressed audio/ },
    { response: () => streamed([Buffer.alloc(original.length)]), attempts: 1, message: /invalid WAV/ },
    { response: () => streamed([original.subarray(0, -2)]), attempts: 2, message: /truncated/ },
    { response: () => streamed([original.subarray(0, -2)], { 'Content-Length': String(original.length) }), attempts: 2, message: /incomplete/ },
    { response: () => streamed([original], { 'Content-Length': '1000' }), attempts: 1, message: /permitted size/ },
    { response: () => streamed([Buffer.alloc(90)]), attempts: 1, message: /permitted or advertised size/ },
    { response: () => { throw new TypeError(fixtureKey, { cause: { code: 'ERR_TLS_CERT_ALTNAME_INVALID' } }); }, attempts: 1, message: /transport failed/ },
    { response: () => { throw new TypeError(fixtureKey, { cause: { code: 'ECONNRESET' } }); }, attempts: 2, message: /transport failed/ },
    { response: () => new Response(new ReadableStream({ start(controller) { controller.error(new Error(fixtureKey)); } }),
      { headers: { 'Content-Type': 'audio/wav' } }), attempts: 2, message: /interrupted/ },
  ];
  for (const { response, attempts, message } of cases) {
    let calls = 0;
    const synth = createDeepSeekTts({ retries: 1, retryDelayMs: 0, maxResponseBytes: 80, fetch: async () => { calls++; return response(); } });
    await checkReject(synth(opts), message);
    assert.equal(calls, attempts);
    assert.deepEqual(await readdir(root), []);
  }
  let calls = 0;
  const recovery = createDeepSeekTts({ retries: 2, retryDelayMs: 0, fetch: async () => {
    calls++;
    if (calls === 1) return new Response('', { status: 503 });
    if (calls === 2) return new Response('', { status: 429 });
    return streamed([original]);
  } });
  assert.deepEqual(await recovery(opts), original);
  assert.equal(calls, 3);
});

test('TTS enforces timeout across headers and streaming, and one canceled waiter does not cancel a shared request', async () => {
  // Keep the test runner alive for the intentionally stalled requests (AbortSignal.timeout is unref-ed).
  const keepAlive = setInterval(() => {}, 200);
  try {
    const timedOut = createDeepSeekTts({ timeoutMs: 10, retries: 0, fetch: () => new Promise(() => {}) });
    await checkReject(timedOut({ text: fixtureText, apiKey: fixtureKey }), /timed out/);
    const stalledStream = createDeepSeekTts({ timeoutMs: 10, retries: 0, fetch: () => new Response(new ReadableStream({
      start(controller) { controller.enqueue(wav().subarray(0, 20)); },
    }), { headers: { 'Content-Type': 'audio/wav' } }) });
    await checkReject(stalledStream({ text: fixtureText, apiKey: fixtureKey }), /timed out/);
  } finally { clearInterval(keepAlive); }
  const controller = new AbortController();
  let calls = 0, finish, requestSignal;
  const synth = createDeepSeekTts({ fetch: (_url, init) => {
    calls++;
    requestSignal = init.signal;
    return new Promise(resolve => { finish = resolve; });
  } });
  const opts = { text: fixtureText, apiKey: fixtureKey };
  const first = synth({ ...opts, signal: controller.signal });
  const rejected = assert.rejects(first, { name: 'AbortError' });
  const second = synth(opts);
  await Promise.resolve();
  await Promise.resolve();
  controller.abort();
  await rejected;
  assert.equal(requestSignal.aborted, false);
  finish(streamed([wav()]));
  assert.deepEqual(await second, wav());
  assert.equal(calls, 1);
});

test('TTS validates requested languages and billed segment sizes', async () => {
  for (const language of ['zh', 'yue', 'en', 'ja', 'ko', 'ms', 'ar', 'id', 'th', 'vi']) assert.equal(normalizeTtsLanguage(language), language);
  assert.equal(normalizeTtsLanguage('zh-Hans-CN'), 'zh');
  assert.equal(normalizeTtsLanguage('AUTO'), undefined);
  assert.throws(() => normalizeTtsLanguage('fr'), /Unsupported/);
  assert.throws(() => normalizeTtsLanguage('en-'), /Unsupported/);
  const input = 'hi 你好! talk 😀 and more';
  const parts = splitTtsText(input, { maxSegmentChars: 6 });
  assert.equal(parts.join(''), input);
  for (const part of parts) assert.ok([...part].reduce((n, char) => n + (/\p{Script=Han}/u.test(char) ? 2 : 1), 0) <= 6);
  assert.deepEqual(splitTtsText(' a中', { maxSegmentChars: 2 }), [' a', '中']);
  const synth = createDeepSeekTts({ maxSegmentChars: 3, fetch: () => assert.fail('invalid requests must not reach fetch') });
  await assert.rejects(synth({ text: '两个', apiKey: fixtureKey }), /segment/i);
  await assert.rejects(synth({ text: 'test', language: 'fr', apiKey: fixtureKey }), /language/i);
  await assert.rejects(synth({ text: 'hi', apiKey: 'key\r\nheader' }), /API key/i);
});

test('cache evicts least-recently-used audio and only clears audio', async t => {
  const root = await fixture(t);
  const audio = wav();
  const cache = createMediaCache({ workspaceRoot: root, audioMaxBytes: 2 * audio.length });
  await cache.write('translation', 'tr', 'translated');
  await cache.write('script', 'script', 'narration');
  assert.equal(await cache.write('audio', 'first', audio), true);
  assert.equal(await cache.write('audio', 'second', wav(5, 123)), true);
  const audioDir = path.join(root, '.dsh-arxiv-reader', 'audio');
  const old = new Date('2000-01-01T00:00:00Z');
  for (const file of await readdir(audioDir)) await utimes(path.join(audioDir, file), old, old);
  assert.deepEqual(await cache.read('audio', 'first'), audio);
  assert.equal(await cache.write('audio', 'third', wav(5, 456)), true);
  assert.deepEqual(await cache.read('audio', 'first'), audio);
  assert.equal(await cache.read('audio', 'second'), undefined);
  assert.deepEqual(await cache.read('audio', 'third'), wav(5, 456));
  assert.deepEqual(await cache.audioStats(), { bytes: 2 * audio.length, limitBytes: 2 * audio.length });
  assert.equal(await cache.clearAudio(), 2);
  assert.deepEqual(await cache.audioStats(), { bytes: 0, limitBytes: 2 * audio.length });
  assert.equal((await cache.read('translation', 'tr')).toString(), 'translated');
  assert.equal((await cache.read('script', 'script')).toString(), 'narration');
});

test('clearing translations invalidates old waiters and keeps other kinds', async t => {
  const root = await fixture(t);
  const cache = createMediaCache({ workspaceRoot: root });
  assert.equal(await cache.clearTranslations(), 0);
  await cache.write('translation', 'complete', 'old');
  await cache.write('script', 'script', 'narration');
  await cache.write('audio', 'audio', wav());
  let start, release, requestSignal;
  const started = new Promise(resolve => { start = resolve; });
  const generate = signal => {
    requestSignal = signal;
    start();
    return new Promise(resolve => { release = resolve; });
  };
  const first = assert.rejects(cache.getOrCreate('translation', 'stalled', generate), { name: 'AbortError' });
  const second = assert.rejects(cache.getOrCreate('translation', 'stalled', generate), { name: 'AbortError' });
  await started;
  const clearing = cache.clearTranslations();
  const fresh = cache.getOrCreate('translation', 'stalled', async () => 'fresh');
  assert.equal(await clearing, 1);
  await Promise.all([first, second]);
  assert.equal(requestSignal.aborted, true);
  release('stale');
  assert.equal((await fresh).toString(), 'fresh');
  assert.equal((await cache.read('translation', 'stalled')).toString(), 'fresh');
  assert.equal(await cache.read('translation', 'complete'), undefined);
  assert.equal((await cache.read('script', 'script')).toString(), 'narration');
  assert.deepEqual(await cache.read('audio', 'audio'), wav());
});

test('cache rejects root escapes and does not follow link or junction directories or linked files', async t => {
  const root = await fixture(t);
  const out = await fixture(t);
  assert.throws(() => createMediaCache({ workspaceRoot: root, cacheRoot: out }), /within the workspace/);
  assert.throws(() => createMediaCache({ workspaceRoot: root, cacheRoot: '.' }), /within the workspace/);
  assert.throws(() => createMediaCache({ workspaceRoot: root, cacheRoot: '../sub' }), /within the workspace/);
  const sentinel = path.join(out, 'sentinel');
  await writeFile(sentinel, 'outside');
  const alias = path.join(root, 'linked');
  await symlink(out, alias, process.platform === 'win32' ? 'junction' : 'dir');
  const linkedCache = createMediaCache({ workspaceRoot: root, cacheRoot: path.join('linked', 'sub') });
  assert.equal(await linkedCache.write('script', 'k', 'ignored'), false);
  assert.equal(await linkedCache.read('script', 'k'), undefined);
  assert.deepEqual(await readdir(out), ['sentinel']);
  const cache = createMediaCache({ workspaceRoot: root });
  await cache.write('script', 'k', 'normal');
  const scriptDir = path.join(root, '.dsh-arxiv-reader', 'script');
  const [name] = await readdir(scriptDir);
  const file = path.join(scriptDir, name);
  await rm(file);
  let symbolic = true;
  try { await symlink(sentinel, file, 'file'); }
  catch (error) {
    if (process.platform !== 'win32' || !['EPERM', 'EACCES'].includes(error.code)) throw error;
    t.diagnostic('file symlink creation unavailable; testing a hard link and directory junction');
    symbolic = false;
    await link(sentinel, file);
  }
  assert.equal(await cache.read('script', 'k'), undefined);
  assert.equal(await cache.write('script', 'k', 'ignored'), false);
  const st = await lstat(file);
  assert.ok(symbolic ? st.isSymbolicLink() : st.nlink === 2);
  assert.equal(await readFile(sentinel, 'utf8'), 'outside');
});

test('cache ignores corrupted on-disk audio and does not resurrect audio cleared during synthesis', async t => {
  const root = await fixture(t);
  const cache = createMediaCache({ workspaceRoot: root });
  const audio = wav();
  assert.equal(await cache.write('audio', 'bad', audio), true);
  const audioDir = path.join(root, '.dsh-arxiv-reader', 'audio');
  const [file] = await readdir(audioDir);
  await writeFile(path.join(audioDir, file), audio.subarray(0, -2));
  assert.equal(await cache.read('audio', 'bad'), undefined);
  let start, finish;
  const started = new Promise(resolve => { start = resolve; });
  const operation = cache.getOrCreate('audio', 'in progress', () => {
    start();
    return new Promise(resolve => { finish = resolve; });
  });
  await started;
  assert.equal(await cache.clearAudio(), 1);
  finish(audio);
  assert.deepEqual(await operation, audio);
  assert.deepEqual(await readdir(audioDir), []);
  assert.equal(await cache.write('audio', 'broken', audio.subarray(0, -2)), false);
});

test('translation cache enforces its own LRU limit and reports usage', async t => {
  const root = await fixture(t);
  const value = 'x'.repeat(400);
  const cache = createMediaCache({ workspaceRoot: root, translationMaxBytes: 900 });
  await cache.write('translation', 'a', value);
  await cache.write('translation', 'b', value);
  assert.deepEqual(await cache.translationStats(), { bytes: 800, limitBytes: 900, entries: 2, papers: 0 });
  // Refresh "a" so "b" becomes the least recently used entry.
  assert.equal((await cache.read('translation', 'a')).toString(), value);
  await cache.write('translation', 'c', value);
  assert.equal(await cache.read('translation', 'b'), undefined);
  assert.equal((await cache.read('translation', 'a')).toString(), value);
  assert.equal((await cache.read('translation', 'c')).toString(), value);
  assert.deepEqual(await cache.translationStats(), { bytes: 800, limitBytes: 900, entries: 2, papers: 0 });
  assert.deepEqual(await createMediaCache({ workspaceRoot: root }).translationStats(), { bytes: 800, limitBytes: DEFAULT_TRANSLATION_CACHE_BYTES, entries: 2, papers: 0 });
});

test('translation TTL uses the last access time and refreshes it on a hit', async t => {
  const expiredRoot = await fixture(t);
  const expired = createMediaCache({ workspaceRoot: expiredRoot, translationMaxAgeMs: 60_000 });
  await expired.write('translation', 'entry', 'value');
  const expiredDir = path.join(expiredRoot, '.dsh-arxiv-reader', 'translation');
  const [expiredName] = await readdir(expiredDir);
  const old = new Date(Date.now() - 120_000);
  await utimes(path.join(expiredDir, expiredName), old, old);
  assert.equal(await expired.read('translation', 'entry'), undefined);

  const freshRoot = await fixture(t);
  const fresh = createMediaCache({ workspaceRoot: freshRoot, translationMaxAgeMs: 60_000 });
  await fresh.write('translation', 'entry', 'value');
  const freshDir = path.join(freshRoot, '.dsh-arxiv-reader', 'translation');
  const [freshName] = await readdir(freshDir);
  const recent = new Date(Date.now() - 20_000);
  await utimes(path.join(freshDir, freshName), recent, recent);
  assert.equal((await fresh.read('translation', 'entry')).toString(), 'value');
  // The hit refreshes the access stamp, so the entry no longer looks old.
  const refreshed = await lstat(path.join(freshDir, freshName));
  assert.ok(Date.now() - refreshed.mtimeMs < 10_000);

  const eternalRoot = await fixture(t);
  const eternal = createMediaCache({ workspaceRoot: eternalRoot });
  await eternal.write('translation', 'entry', 'value');
  const eternalDir = path.join(eternalRoot, '.dsh-arxiv-reader', 'translation');
  const [eternalName] = await readdir(eternalDir);
  const ancient = new Date('2000-01-01T00:00:00Z');
  await utimes(path.join(eternalDir, eternalName), ancient, ancient);
  assert.equal((await eternal.read('translation', 'entry')).toString(), 'value');
});

test('translation groups isolate papers, clear one group, and read legacy entries', async t => {
  const root = await fixture(t);
  const cache = createMediaCache({ workspaceRoot: root });
  await cache.write('translation', 'legacy', 'old');
  assert.equal((await cache.read('translation', 'legacy', { group: 'paper-a' })).toString(), 'old');
  await cache.write('translation', 'one', 'A1', { group: 'paper-a' });
  await cache.write('translation', 'two', 'B1', { group: 'paper-b' });
  const dir = path.join(root, '.dsh-arxiv-reader', 'translation');
  const names = await readdir(dir);
  assert.equal(names.length, 3);
  for (const name of names) assert.match(name, /^(?:[0-9a-f]{16}-)?[0-9a-f]{64}\.bin$/);
  assert.deepEqual(await cache.translationStats(), { bytes: 7, limitBytes: DEFAULT_TRANSLATION_CACHE_BYTES, entries: 3, papers: 2 });

  let startA, startB, releaseA, releaseB;
  const startedA = new Promise(resolve => { startA = resolve; });
  const startedB = new Promise(resolve => { startB = resolve; });
  const stalledA = assert.rejects(cache.getOrCreate('translation', 'inflight-a', () => {
    startA();
    return new Promise(resolve => { releaseA = resolve; });
  }, { group: 'paper-a' }), { name: 'AbortError' });
  const otherPaper = cache.getOrCreate('translation', 'inflight-b', () => {
    startB();
    return new Promise(resolve => { releaseB = resolve; });
  }, { group: 'paper-b' });
  await startedA;
  await startedB;
  assert.equal(await cache.clearTranslations({ group: 'paper-a' }), 1);
  await stalledA;
  releaseA('stale');
  releaseB('B value');
  assert.equal((await otherPaper).toString(), 'B value');
  assert.equal(await cache.read('translation', 'one', { group: 'paper-a' }), undefined);
  assert.equal((await cache.read('translation', 'two', { group: 'paper-b' })).toString(), 'B1');
  assert.equal((await cache.read('translation', 'inflight-b', { group: 'paper-b' })).toString(), 'B value');
  assert.equal((await cache.read('translation', 'legacy')).toString(), 'old');
});

test('translation cache match modes reuse across routes, prompts and legacy layouts', async t => {
  const root = await fixture(t);
  const cache = createMediaCache({ workspaceRoot: root });
  const routeA = { provider: 'p', model: 'm' };
  const routeB = { provider: 'p', model: 'm2' };
  const targetLanguage = 'Chinese (zh)';
  let calls = 0;
  const generate = async ({ prompt }) => { calls++; return `T${calls} ${inputFields(prompt).text}`; };
  const run = (cacheMatch, overrides = {}) => translateInline({ text: 'Alpha beta', targetLanguage, route: routeA, generate, cache, cacheIdentity: ['p1', 'b1'], cacheMatch, ...overrides });
  assert.equal(translationPlan({ text: 'Alpha beta', targetLanguage, route: routeA }).keys.length, 1);
  assert.equal(translationPlan({ text: 'Alpha beta', targetLanguage, route: routeA, cacheMatch: 'prompt' }).keys.length, 2);
  assert.equal(translationPlan({ text: 'Alpha beta', targetLanguage, route: routeA, cacheMatch: 'language' }).keys.length, 3);
  assert.equal(await run('strict'), 'T1 Alpha beta');
  assert.equal(await run('strict', { route: routeB }), 'T2 Alpha beta');
  // The prompt layout ignores the model route; both requests were generated.
  assert.equal(await run('prompt', { cacheIdentity: ['p2', 'b2'] }), 'T3 Alpha beta');
  assert.equal(await run('prompt', { cacheIdentity: ['p2', 'b2'], route: routeB }), 'T3 Alpha beta');
  assert.equal(calls, 3);
  // The language layout reuses the prompt-layout entry and ignores the prompt.
  assert.equal(await run('language', { cacheIdentity: ['p2', 'b2'], route: routeB }), 'T3 Alpha beta');
  assert.equal(await run('language', { cacheIdentity: ['p1', 'b1'], route: routeB }), 'T2 Alpha beta');
  assert.equal(calls, 3);
  assert.equal(await run('prompt', { cacheIdentity: ['p2', 'b2'], route: routeB, prompt: 'Be brief.' }), 'T4 Alpha beta');
  assert.equal(await run('language', { cacheIdentity: ['p2', 'b2'], route: routeB, prompt: 'Totally different.' }), 'T4 Alpha beta');
  assert.equal(calls, 4);
  // Strict matching reads only its exact layout, so it regenerates.
  assert.equal(await run('strict', { cacheIdentity: ['p2', 'b2'], route: routeB }), 'T5 Alpha beta');
  assert.equal(calls, 5);
});

test('forced translation overwrites only on success and bypasses coalescing', async t => {
  const root = await fixture(t);
  const cache = createMediaCache({ workspaceRoot: root });
  const base = { text: 'Alpha beta', targetLanguage: 'en', route: 'r', cache, cacheIdentity: ['p1', 'b1'] };
  let calls = 0;
  assert.equal(await translateInline({ ...base, generate: async () => { calls++; return 'first'; } }), 'first');
  assert.equal(await translateInline({ ...base, generate: async () => { calls++; return 'second'; }, force: true }), 'second');
  assert.equal(calls, 2);
  assert.equal(await translateInline({ ...base, generate: () => assert.fail('cached value must be reused') }), 'second');
  // A failed forced generation leaves the previous entry untouched.
  await assert.rejects(translateInline({ ...base, force: true, generate: async () => { throw new Error('model failed'); } }), /Media model generation failed/);
  assert.equal(await translateInline({ ...base, generate: () => assert.fail('previous value must survive') }), 'second');
  const pending = [];
  const slow = () => new Promise(resolve => { pending.push(resolve); });
  const first = translateInline({ ...base, force: true, generate: async () => { await slow(); return 'one'; } });
  const second = translateInline({ ...base, force: true, generate: async () => { await slow(); return 'two'; } });
  while (pending.length < 2) await new Promise(resolve => setImmediate(resolve));
  pending[0]('one');
  pending[1]('two');
  assert.deepEqual((await Promise.all([first, second])).sort(), ['one', 'two']);
});

test('readMany resolves several keys with one scan and falls back to legacy entries', async t => {
  const root = await fixture(t);
  const cache = createMediaCache({ workspaceRoot: root });
  assert.deepEqual(await cache.readMany('translation', []), []);
  assert.deepEqual(await cache.readMany('translation', ['missing']), [undefined]);
  await cache.write('translation', 'grouped', 'A', { group: 'paper-a' });
  await cache.write('translation', 'legacy', 'B');
  const values = await cache.readMany('translation', ['grouped', 'legacy', 'missing'], { group: 'paper-a' });
  assert.deepEqual(values.map(value => value?.toString()), ['A', 'B', undefined]);
  const scoped = await cache.readMany('translation', [{ key: 'legacy', group: 'paper-b' }, { key: 'grouped', group: 'paper-b' }]);
  assert.deepEqual(scoped.map(value => value?.toString()), ['B', undefined]);
});

test('image LRU and per-file limits are independent of paper, translation and audio caches', async t => {
  const root = await fixture(t);
  const cache = createMediaCache({ workspaceRoot: root, imageMaxBytes: 6, imageFileMaxBytes: 3 });
  assert.equal(await cache.write('image', 'too-big', 'abcd'), false);
  await cache.write('paper', 'html', 'cached');
  await cache.write('image', 'a', 'one');
  await cache.write('image', 'b', 'two');
  assert.equal((await cache.read('image', 'a')).toString(), 'one');
  await cache.write('image', 'c', 'new');
  await cache.clearTranslations();
  await cache.clearAudio();
  assert.equal(await cache.read('image', 'b'), undefined);
  assert.equal((await cache.read('image', 'a')).toString(), 'one');
  assert.equal((await cache.read('image', 'c')).toString(), 'new');
  assert.equal((await cache.read('paper', 'html')).toString(), 'cached');
});

test('inline graphics survive translation without exposing image URLs to the model', async () => {
  const image = { type: 'image', src: 'https://arxiv.org/html/2505.09388v1/modelscope-logo.png', alt: 'example', width: 21, height: 12 };
  const tokens = [{ type: 'text', text: 'See ' }, { type: 'strong', children: [image] }];
  const plan = translationPlan({ tokens, targetLanguage: 'zh', route: 'test' });
  assert.doesNotMatch(plan.request, /arxiv\.org|modelscope-logo|example/u);
  assert.deepEqual(plan.restore(plan.template.input.replace('See', '见')), [{ type: 'text', text: '见 ' }, tokens[1]]);
});

test('paper cache entries use their own limits and are evicted least-recently-used', async t => {
  const root = await fixture(t);
  const first = Buffer.from('first paper html');
  const second = Buffer.from('second paper html');
  const cache = createMediaCache({ workspaceRoot: root, paperMaxBytes: first.length + second.length - 1, paperFileMaxBytes: 1024 });
  assert.equal(await cache.write('paper', 'p1', first), true);
  assert.deepEqual(await cache.read('paper', 'p1'), first);
  assert.equal(await cache.write('paper', 'p2', second), true);
  assert.equal(await cache.read('paper', 'p1'), undefined);
  assert.deepEqual(await cache.read('paper', 'p2'), second);
  assert.equal(await cache.write('paper', 'huge', Buffer.alloc(1025)), false);
});

