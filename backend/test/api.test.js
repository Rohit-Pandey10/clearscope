import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { fallbackExtract } from '../src/extractors/fallback.js';
import vercelHandler from '../../api/index.js';

const extract = async (t) => ({ items: fallbackExtract(t), mode: 'fallback', provider: 'rules', model: null, warnings: [] });
let server, base;
test.before(async () => { server = createApp({ extract }).listen(0); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
const post = (path, body) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('health', async () => { assert.equal((await (await fetch(base + '/api/health')).json()).ok, true); });
test('analyze happy path', async () => {
  const res = await post('/api/analyze', { text: 'Build a modern website quickly.' });
  assert.equal(res.status, 200);
  const j = await res.json(); assert.ok(j.items.length && j.questions.length && j.brief.sections.length);
});
test('empty, junk and oversized input get a clear 422', async () => {
  for (const [text, code] of [['', 'empty'], ['   ', 'empty'], ['??? !!! ...', 'not_actionable'], ['a'.repeat(6000), 'too_long'], [42, 'invalid_input']]) {
    const res = await post('/api/analyze', { text });
    assert.equal(res.status, 422); assert.equal((await res.json()).error.code, code);
  }
});
test('HTML in the message is returned as plain text data, not interpreted', async () => {
  const j = await (await post('/api/analyze', { text: 'Build <script>alert(1)</script> a website for my shop' })).json();
  assert.ok(j.source.includes('<script>'));
});
test('bad JSON and drafts-disabled are handled', async () => {
  const bad = await fetch(base + '/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{nope' });
  assert.equal(bad.status, 400);
  assert.equal((await post('/api/drafts', { payload: {} })).status, 503);
});
test('rate limit kicks in', async () => {
  let last;
  for (let i = 0; i < 25; i++) last = await post('/api/analyze', { text: 'Build a website for my shop' });
  assert.equal(last.status, 429);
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

test('vercel serverless handler serves /api/health and /api/analyze with proxy headers', async () => {
  const srv = createServer((req, res) => vercelHandler(req, res)).listen(0);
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
