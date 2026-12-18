import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { fallbackExtract } from '../src/extractors/fallback.js';
import vercelApp from '../src/vercel.js';

const extract = async (t) => ({ items: fallbackExtract(t), mode: 'fallback', provider: 'rules', model: null, warnings: [] });
let server, base;
test.before(async () => { server = createApp({ extract }).listen(0); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
const post = (path, body, headers = {}) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

test('health', async () => { assert.equal((await (await fetch(base + '/api/health')).json()).ok, true); });
test('analyze happy path', async () => {
  const res = await post('/api/analyze', { text: 'Build a modern website quickly.' }, { 'x-forwarded-for': '198.51.100.1' });
  assert.equal(res.status, 200);
  const j = await res.json(); assert.ok(j.items.length && j.questions.length && j.brief.sections.length);
});
test('empty, junk, invalid get 422 and oversized input (>4000 chars) gets 400', async () => {
  for (const [text, code, expectedStatus] of [
    ['', 'empty', 422],
    ['   ', 'empty', 422],
    ['??? !!! ...', 'not_actionable', 422],
    ['a'.repeat(4500), 'too_long', 400],
    [42, 'invalid_input', 422],
  ]) {
    const res = await post('/api/analyze', { text }, { 'x-forwarded-for': '198.51.100.2' });
    assert.equal(res.status, expectedStatus);
    assert.equal((await res.json()).error.code, code);
  }
});
test('HTML in the message is returned as plain text data, not interpreted', async () => {
  const j = await (await post('/api/analyze', { text: 'Build <script>alert(1)</script> a website for my shop' }, { 'x-forwarded-for': '198.51.100.3' })).json();
  assert.ok(j.source.includes('<script>'));
});
test('bad JSON and drafts-disabled are handled', async () => {
  const bad = await fetch(base + '/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.4' }, body: '{nope' });
  assert.equal(bad.status, 400);
  assert.equal((await post('/api/drafts', { payload: {} })).status, 503);
});
test('rate limit allows 10/min and returns 429 with Retry-After on 11th and 12th requests', async () => {
  const statuses = [];
  const bodies = [];
  const retryHeaders = [];
  for (let i = 0; i < 12; i++) {
    const res = await post('/api/analyze', { text: 'Build a website for my shop' }, { 'x-forwarded-for': '198.51.100.99' });
    statuses.push(res.status);
    retryHeaders.push(res.headers.get('retry-after'));
    bodies.push(await res.json());
  }
  assert.deepEqual(statuses.slice(0, 10), Array(10).fill(200));
  assert.equal(statuses[10], 429);
  assert.equal(statuses[11], 429);
  assert.equal(bodies[10].error?.code, 'rate_limited');
  assert.match(bodies[10].error?.message || '', /Too many requests/i);
  assert.ok(Number.isInteger(bodies[10].retryAfter) && bodies[10].retryAfter >= 1);
  assert.equal(retryHeaders[10], String(bodies[10].retryAfter));
  assert.equal(bodies[11].error?.code, 'rate_limited');
  assert.ok(Number.isInteger(bodies[11].retryAfter) && bodies[11].retryAfter >= 1);
});

test('staticDir serves frontend SPA while preserving /api 404 JSON', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'clearscope-static-'));
  writeFileSync(join(dir, 'index.html'), '<!doctype html><html><body>ClearScope UI</body></html>');
  const staticServer = createApp({ extract, staticDir: dir }).listen(0);
  const url = `http://127.0.0.1:${staticServer.address().port}`;
  try {
    const page = await fetch(url + '/some/route');
    assert.equal(page.status, 200);
    assert.match(await page.text(), /ClearScope UI/);
    const missingApi = await fetch(url + '/api/missing');
    assert.equal(missingApi.status, 404);
    assert.equal((await missingApi.json()).error.code, 'not_found');
  } finally {
    staticServer.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('vercel express entrypoint serves /api/health and /api/analyze with proxy headers', async () => {
  const srv = createServer(vercelApp).listen(0);
  const url = `http://127.0.0.1:${srv.address().port}`;
  try {
    const h = await fetch(url + '/api/health', { headers: { 'x-forwarded-for': '203.0.113.1' } });
    assert.equal(h.status, 200);
    assert.equal((await h.json()).ok, true);

    const a = await fetch(url + '/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.1' },
      body: JSON.stringify({ text: 'Build a modern website quickly.' }),
    });
    assert.equal(a.status, 200);
    const body = await a.json();
    assert.ok(body.items.length > 0 && body.questions.length > 0);
  } finally {
    srv.close();
  }
});

test('intro 3 sample prompts are cached in DB on /api/analyze while non-samples, custom types, and /api/rescan still hit LLM', async () => {
  let extractCalls = 0;
  let detectCalls = 0;
  const llmExtract = async (t) => {
    extractCalls += 1;
    return { items: fallbackExtract(t), questions: [], mode: 'llm', provider: 'groq', model: 'gm', warnings: [] };
  };
  const llmDetect = async () => {
    detectCalls += 1;
    return { types: ['webapp'], confidence: 'high' };
  };

  const srv = createApp({ extract: llmExtract, detect: llmDetect }).listen(0);
  const url = `http://127.0.0.1:${srv.address().port}`;
  const send = (path, body, ip = '198.51.100.77') =>
    fetch(url + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
      body: JSON.stringify(body),
    });

  try {
    const sample1 = 'Build a modern trading website quickly.';
    const sample2 =
      'Bhai mujhe ek simple sa website chahiye cafe ke liye, menu aur contact form ke saath. Budget Rs 15000 hai, jaldi chahiye.';
    const sample3 = 'Need an online store that converts fast.';

    // 1) First call for each of the 3 samples runs LLM once and stores in DB
    for (const s of [sample1, sample2, sample3]) {
      const res = await send('/api/analyze', { text: s }, '198.51.100.71');
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.meta.mode, 'llm');
      assert.equal(data.meta.cacheHit, undefined);
    }
    assert.equal(extractCalls, 3);
    assert.equal(detectCalls, 3);

    // 2) Repeat calls for all 3 samples serve from DB cache with 0 new LLM calls
    for (const s of [sample1, sample2, sample3]) {
      const res = await send('/api/analyze', { text: s }, '198.51.100.72');
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.meta.cacheHit, true);
      assert.equal(data.meta.cacheScope, 'intro-sample');
    }
    assert.equal(extractCalls, 3);
    assert.equal(detectCalls, 3);

    // 3) Pasting a client reply on a cached sample (/api/rescan) ALWAYS goes to the LLM
    const rescanRes = await send(
      '/api/rescan',
      {
        replyText: 'Launch by Oct 15 with $3,000 budget.',
        turn: 1,
        openSlots: [{ id: 'budget', key: 'budget', label: 'Budget', group: 'universal', status: 'MISSING' }],
        openWords: [],
      },
      '198.51.100.73'
    );
    assert.equal(rescanRes.status, 200);
    assert.equal(extractCalls, 4);

    // 4) Non-sample custom prompt is NEVER cached in DB -> hits LLM every time
    await send('/api/analyze', { text: 'Build a bespoke veterinary clinic portal.' }, '198.51.100.74');
    await send('/api/analyze', { text: 'Build a bespoke veterinary clinic portal.' }, '198.51.100.74');
    assert.equal(extractCalls, 6);

    // 5) Adding a customProjectType on a sample prompt bypasses sample cache -> hits LLM
    await send('/api/analyze', { text: sample1, customProjectType: 'Chrome Extension' }, '198.51.100.75');
    assert.equal(extractCalls, 7);
  } finally {
    srv.close();
  }
});
