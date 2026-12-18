import test from 'node:test';
import assert from 'node:assert/strict';
import { makeExtractor } from '../src/extractors/index.js';
import { makeProjectTypeDetector } from '../src/lib/detectProjectType.js';
import { makeCustomSlotSuggester } from '../src/lib/suggestCustomSlots.js';
import { resolveGroqKeys } from '../src/lib/groqKeys.js';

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

test('resolveGroqKeys supports GROQ_API_KEY + GROQ_API_KEY_2 + GROQ_API_KEY_3 and comma-separated lists', () => {
  assert.deepEqual(
    resolveGroqKeys({}, { GROQ_API_KEY: 'k1', GROQ_API_KEY_2: 'k2', GROQ_API_KEY_3: 'k3' }),
    ['k1', 'k2', 'k3']
  );
  assert.deepEqual(
    resolveGroqKeys({}, { GROQ_API_KEY: 'k1, k2, k1', GROQ_API_KEY_2: 'k3' }),
    ['k1', 'k2', 'k3']
  );
});

test('3 Groq keys rotate on 429 rate limits before falling over to Gemini, and remember cooled-down keys', async () => {
  const seenKeys = [];
  let gemCalled = false;
  route(
    async (init) => {
      const key = String(init.headers?.Authorization || '').replace(/^Bearer\s+/i, '');
      seenKeys.push(key);
      if (key === 'g1' || key === 'g2') {
        return { ok: false, status: 429, headers: { get: () => '60' }, json: async () => ({}) };
      }
      return groqOk(goodItems);
    },
    async () => {
      gemCalled = true;
      return gemOk(goodItems);
    }
  );

  const extract = makeExtractor({
    groqKeys: ['g1', 'g2', 'g3'],
    groqModel: 'gm',
    geminiKey: 'k',
    geminiModel: 'km',
    timeoutMs: 80,
  });

  // First call hits g1 (429) -> g2 (429) -> g3 (200), Gemini not called
  const r1 = await extract('Build a website');
  assert.equal(r1.provider, 'groq');
  assert.equal(gemCalled, false);
  assert.deepEqual(seenKeys, ['g1', 'g2', 'g3']);
  assert.equal(r1.warnings.length, 2);

  // Second call goes straight to healthy key g3 without hitting cooled-down g1/g2 first
  seenKeys.length = 0;
  const r2 = await extract('Build a website');
  assert.equal(r2.provider, 'groq');
  assert.deepEqual(seenKeys, ['g3']);

  // All 3 Groq keys fail -> falls back cleanly to Gemini
  route(
    async (init) => {
      const key = String(init.headers?.Authorization || '').replace(/^Bearer\s+/i, '');
      seenKeys.push(key);
      return { ok: false, status: 429, json: async () => ({}) };
    },
    async () => {
      gemCalled = true;
      return gemOk(goodItems);
    }
  );
  seenKeys.length = 0;
  const r3 = await extract('Build a website');
  assert.equal(r3.provider, 'gemini');
  assert.equal(gemCalled, true);
  assert.equal(seenKeys.length, 3);
});

test('detectProjectType and suggestCustomSlots also fail over across 3 Groq keys on 429', async () => {
  const detectorCalls = [];
  const suggesterCalls = [];
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body || '{}');
    const key = String(init.headers?.Authorization || '').replace(/^Bearer\s+/i, '');
    if (String(body.messages?.[1]?.content || '').includes('custom_project_type')) {
      suggesterCalls.push(key);
      if (key !== 'g3') return { ok: false, status: 429, json: async () => ({}) };
      return {
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  slots: [
                    { id: 'slot_a', label: 'Browser targets', question: 'Which browsers?', risk: 3, baselineArea: 'scope', hints: ['chrome'], chips: ['Chrome', 'Firefox'] },
                    { id: 'slot_b', label: 'Store listing', question: 'Public or private?', risk: 2, baselineArea: 'acceptance', hints: ['store'], chips: ['Public', 'Private'] },
                  ],
                }),
              },
            },
          ],
        }),
      };
    }
    detectorCalls.push(key);
    if (key === 'g1') return { ok: false, status: 429, json: async () => ({}) };
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ types: ['webapp'], confidence: 'high' }) } }],
      }),
    };
  };

  const detect = makeProjectTypeDetector({ groqKeys: ['g1', 'g2', 'g3'], useCache: false, timeoutMs: 80 });
  const detRes = await detect('Build a SaaS dashboard');
  assert.deepEqual(detRes.types, ['webapp']);
  assert.deepEqual(detectorCalls, ['g1', 'g2']);

  const suggest = makeCustomSlotSuggester({ groqKeys: ['g1', 'g2', 'g3'], useCache: false, timeoutMs: 80 });
  const slotsRes = await suggest('Build a browser extension', 'Chrome Extension');
  assert.equal(slotsRes.length, 2);
  assert.deepEqual(suggesterCalls, ['g1', 'g2', 'g3']);
});
