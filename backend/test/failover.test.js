import test from 'node:test';
import assert from 'node:assert/strict';
import { makeExtractor } from '../src/extractors/index.js';

const cfg = { groqKey: 'g', groqModel: 'gm', geminiKey: 'k', geminiModel: 'km', timeoutMs: 80 };
const goodItems = [{ label: 'Site', category: 'deliverable', baseline: 'scope', status: 'confirmed', quote: 'website' }];
const groqOk = (items) => ({ ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ items }) } }] }) });
const gemOk = (items) => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ items }) }] } }] }) });
const real = globalThis.fetch;
test.afterEach(() => { globalThis.fetch = real; });
const route = (groq, gem) => { globalThis.fetch = async (url, init) => (String(url).includes('groq') ? groq(init) : gem(init)); };

test('Groq answers: Gemini is never called', async () => {
  let gemCalled = false;
  route(async () => groqOk(goodItems), async () => { gemCalled = true; return gemOk(goodItems); });
  const r = await makeExtractor(cfg)('Build a website');
  assert.equal(r.provider, 'groq'); assert.equal(gemCalled, false); assert.equal(r.warnings.length, 0);
});
test('Groq HTTP 500: Gemini takes over and the warning says why', async () => {
  route(async () => ({ ok: false, status: 500, json: async () => ({}) }), async () => gemOk(goodItems));
  const r = await makeExtractor(cfg)('Build a website');
  assert.equal(r.provider, 'gemini'); assert.match(r.warnings[0], /groq unavailable \(HTTP 500\)/);
});
test('Groq rate limit 429: Gemini takes over', async () => {
  route(async () => ({ ok: false, status: 429, json: async () => ({}) }), async () => gemOk(goodItems));
  assert.equal((await makeExtractor(cfg)('x y z')).provider, 'gemini');
});
test('Groq hangs past the timeout: Gemini takes over', async () => {
  route((init) => new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })))), async () => gemOk(goodItems));
  const r = await makeExtractor(cfg)('Build a website');
  assert.equal(r.provider, 'gemini'); assert.match(r.warnings[0], /timeout/);
});
test('Groq returns non-JSON text: Gemini takes over', async () => {
  route(async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: 'Sorry, I cannot do that.' } }] }) }), async () => gemOk(goodItems));
  assert.equal((await makeExtractor(cfg)('Build a website')).provider, 'gemini');
});
test('Groq returns an empty item list: treated as a failure, Gemini takes over', async () => {
  route(async () => groqOk([]), async () => gemOk(goodItems));
  assert.equal((await makeExtractor(cfg)('Build a website')).provider, 'gemini');
});
test('both providers fail: rule-based mode, never an exception', async () => {
  route(async () => { throw new Error('ECONNRESET'); }, async () => ({ ok: false, status: 503, json: async () => ({}) }));
  const r = await makeExtractor(cfg)('Build a modern website quickly.');
  assert.equal(r.mode, 'fallback'); assert.ok(r.items.length > 0); assert.equal(r.warnings.length, 3);
});
test('only Gemini configured: used directly; no keys at all: rules with a clear note', async () => {
  route(async () => { throw new Error('should not be called'); }, async () => gemOk(goodItems));
  assert.equal((await makeExtractor({ ...cfg, groqKey: '' })('Build a website')).provider, 'gemini');
  const none = await makeExtractor({ timeoutMs: 80 })('Build a website');
  assert.equal(none.mode, 'fallback'); assert.match(none.warnings[0], /No model API keys/);
});
test('Gemini reply split across several parts is joined', async () => {
  route(async () => { throw new Error('down'); }, async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"items":[{"label":"s","category":"deliverable",' }, { text: '"baseline":"scope","status":"confirmed","quote":"website"}]}' }] } }] }) }));
  assert.equal((await makeExtractor(cfg)('Build a website')).items[0].quote, 'website');
});
