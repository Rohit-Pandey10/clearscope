import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/analyze.js';
import { createApp } from '../src/app.js';
import { fallbackExtract } from '../src/extractors/fallback.js';
import { buildSystemPrompt } from '../src/extractors/prompt.js';
import {
  ALL_SLOTS,
  TYPE_SLOTS,
  UNIVERSAL_SLOTS,
  VALID_PROJECT_TYPES,
  getSlotsForTypes,
} from '../src/lib/slots.js';
import {
  CLASSIFICATION_SYSTEM_PROMPT,
  clearDetectionCache,
  makeProjectTypeDetector,
  validateDetectionOutput,
} from '../src/lib/detectProjectType.js';
import {
  buildFallbackCustomSlots,
  sanitizeCustomProjectType,
  validateCustomSlotsOutput,
} from '../src/lib/suggestCustomSlots.js';
import {
  FALLBACK_CLIENT_ID,
  RATE_LIMIT_PER_DAY,
  RATE_LIMIT_PER_MINUTE,
  createMemorySlidingLimiter,
  getClientIp,
} from '../src/middleware/rateLimit.js';
import * as frontendSlots from '../../frontend/src/lib/slots.js';

const rules = async (text, opts) => ({
  items: fallbackExtract(text, opts?.slots),
  questions: [],
  mode: 'fallback',
  provider: 'rules',
  model: null,
  warnings: [],
});

test('slot schema preserves 5 universal IDs, defines 3-5 slots per type, and keeps required fields', () => {
  assert.deepEqual(
    UNIVERSAL_SLOTS.map((s) => s.id),
    ['scope', 'timeline', 'content', 'acceptance', 'budget']
  );

  for (const type of VALID_PROJECT_TYPES) {
    const list = TYPE_SLOTS[type];
    assert.ok(Array.isArray(list), `missing TYPE_SLOTS.${type}`);
    assert.ok(list.length >= 3 && list.length <= 5, `expected 3-5 slots for ${type}, got ${list.length}`);
  }

  const seenIds = new Set();
  for (const slot of ALL_SLOTS) {
    assert.equal(typeof slot.id, 'string');
    assert.ok(slot.id.length > 0 && !seenIds.has(slot.id), `duplicate or empty slot id: ${slot.id}`);
    seenIds.add(slot.id);
    assert.equal(typeof slot.label, 'string');
    assert.equal(typeof slot.question, 'string');
    assert.ok(slot.question.endsWith('?'), `question should be a polite question: ${slot.id}`);
    assert.ok(['universal', 'marketing', 'webapp', 'ecommerce', 'mobile'].includes(slot.group));
    assert.ok(Number.isInteger(slot.risk) && slot.risk >= 1 && slot.risk <= 3);
    assert.ok(Array.isArray(slot.hints) && slot.hints.length > 0);
  }
});

test('backend and frontend slots.js stay in exact parity and contain no keyword scorer', () => {
  const summarize = (slots) =>
    slots.map(({ id, label, question, group, risk }) => ({ id, label, question, group, risk }));
  assert.deepEqual(summarize(ALL_SLOTS), summarize(frontendSlots.ALL_SLOTS));
  assert.equal('DETECTION_KEYWORDS' in frontendSlots, false);
  assert.equal('detectProjectType' in frontendSlots, false);
});

test('validateDetectionOutput strips code fences, filters allowed types, caps at 2, and falls back safely', () => {
  assert.deepEqual(
    validateDetectionOutput('```json\n{"types":["ecommerce","webapp","mobile","unknown"],"confidence":"high"}\n```'),
    { types: ['ecommerce', 'webapp'], confidence: 'high' }
  );
  assert.deepEqual(
    validateDetectionOutput('{"types":["bogus"],"confidence":"high"}'),
    { types: [], confidence: 'none' }
  );
  assert.deepEqual(
    validateDetectionOutput('{"types":[],"confidence":"low"}'),
    { types: [], confidence: 'none' }
  );
  assert.deepEqual(validateDetectionOutput('not valid json at all'), { types: [], confidence: 'none' });
  assert.deepEqual(validateDetectionOutput(null), { types: [], confidence: 'none' });
});

test('LLM detectProjectType classifies, caches by normalized hash, skips LLM on chip click, and falls back on errors/timeouts', async () => {
  clearDetectionCache();
  let llmCalls = 0;
  let lastSystemPrompt = '';

  const origFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    llmCalls += 1;
    const body = JSON.parse(init.body);
    lastSystemPrompt = body.messages?.[0]?.content || '';
    const userMsg = body.messages?.[1]?.content || '';
    let reply = { types: [], confidence: 'low' };
    if (/trading/i.test(userMsg)) reply = { types: ['webapp'], confidence: 'high' };
    else if (/amazon|clothing/i.test(userMsg)) reply = { types: ['ecommerce'], confidence: 'high' };
    else if (/law firm|landing page/i.test(userMsg)) reply = { types: ['marketing'], confidence: 'high' };
    else if (/ios|android/i.test(userMsg)) reply = { types: ['mobile'], confidence: 'high' };
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify(reply) } }] }),
    };
  };

  try {
    const detect = makeProjectTypeDetector({
      groqKey: 'test-key',
      groqClassifierModel: 'llama-3.1-8b-instant',
      groqModel: 'llama-3.1-8b-instant',
      timeoutMs: 5000,
    });

    // 1) Trading website -> webapp
    const trading = await detect('Build a modern trading website quickly');
    assert.deepEqual(trading, { types: ['webapp'], confidence: 'high' });
    assert.equal(lastSystemPrompt, CLASSIFICATION_SYSTEM_PROMPT);
    assert.equal(llmCalls, 1);

    // 2) Same message (different case/whitespace) hits SHA-256 cache -> NO extra LLM call
    const cachedTrading = await detect('  BUILD a   modern trading website quickly  ');
    assert.deepEqual(cachedTrading, { types: ['webapp'], confidence: 'high' });
    assert.equal(llmCalls, 1);

    // 3) Amazon clothing brand -> ecommerce
    assert.deepEqual(
      await detect('Hey, I want a website like Amazon but for my clothing brand. People should be able to order and pay easily.'),
      { types: ['ecommerce'], confidence: 'high' }
    );

    // 4) Law firm landing page -> marketing
    assert.deepEqual(
      await detect('Need a landing page for my law firm'),
      { types: ['marketing'], confidence: 'high' }
    );

    // 5) iOS & Android booking app -> mobile
    assert.deepEqual(
      await detect('We want an iOS and Android app for booking'),
      { types: ['mobile'], confidence: 'high' }
    );

    // 6) Gibberish -> empty types, confidence 'none'
    assert.deepEqual(
      await detect('asdfghjkl zxcvbnm qwertyuiop'),
      { types: [], confidence: 'none' }
    );

    // 7) Clicking a chip passes explicit projectTypes: analyze() reuses cached detection without calling LLM again
    const callsBeforeChip = llmCalls;
    const switched = await analyze('Need a landing page for my law firm', {
      extract: rules,
      detect,
      projectTypes: ['ecommerce'],
    });
    assert.equal(llmCalls, callsBeforeChip, 'chip override must NOT re-run LLM detection');
    assert.deepEqual(switched.detectedTypes, ['marketing']);
    assert.deepEqual(switched.selectedTypes, ['ecommerce']);
    for (const id of ['payment_gateway', 'catalog_size', 'shipping_rules', 'tax_rules']) {
      assert.equal(switched.brief.sections.find((s) => s.id === id)?.value, 'To be confirmed');
    }

    // 7b) Explicit empty projectTypes: [] overrides detected marketing back to 5 universal slots only without re-calling LLM
    const universalOnly = await analyze('Need a landing page for my law firm', {
      extract: rules,
      detect,
      projectTypes: [],
    });
    assert.equal(llmCalls, callsBeforeChip, 'explicit projectTypes: [] must NOT re-run LLM detection');
    assert.deepEqual(universalOnly.detectedTypes, ['marketing']);
    assert.deepEqual(universalOnly.selectedTypes, []);
    assert.equal(universalOnly.baseline.length, 5);

    // 8) Timeout / network error never throws and falls back cleanly
    globalThis.fetch = async () => { throw new Error('network error'); };
    const failRes = await detect('Brand new uncached message that fails');
    assert.deepEqual(failRes, { types: [], confidence: 'none' });
  } finally {
    globalThis.fetch = origFetch;
    clearDetectionCache();
  }
});

test('dynamic system prompt includes active domain slot IDs and labels', () => {
  const slots = getSlotsForTypes(['ecommerce']);
  const prompt = buildSystemPrompt(slots);
  for (const id of ['scope', 'budget', 'payment_gateway', 'catalog_size', 'shipping_rules', 'tax_rules']) {
    assert.ok(prompt.includes(`"${id}"`), `expected prompt to include slot "${id}"`);
  }
});

test('domain slots run through the same verbatim quote verifier and plausibility guards', async () => {
  const detectEcom = async () => ({ types: ['ecommerce'], confidence: 'high' });
  const detectMobile = async () => ({ types: ['mobile'], confidence: 'high' });

  const overeagerLlm = async () => ({
    mode: 'llm',
    provider: 'groq',
    model: 'test',
    warnings: [],
    items: [
      { label: 'Deliverable', category: 'deliverable', baseline: 'scope', status: 'confirmed', quote: 'website' },
      { label: 'Hallucinated payment', category: 'feature', baseline: 'payment_gateway', status: 'confirmed', quote: 'Stripe and PayPal' },
      { label: 'Vague payment', category: 'feature', baseline: 'payment_gateway', status: 'confirmed', quote: 'pay easily' },
      { label: 'Vague catalog', category: 'feature', baseline: 'catalog_size', status: 'confirmed', quote: 'like Amazon' },
    ],
  });

  const msg = 'Hey, I want a website like Amazon but for my clothing brand. People should be able to order and pay easily.';
  const r1 = await analyze(msg, { extract: overeagerLlm, detect: detectEcom });
  assert.deepEqual(r1.detectedTypes, ['ecommerce']);
  assert.equal(r1.rejected.length, 1);
  for (const id of ['payment_gateway', 'catalog_size', 'shipping_rules', 'tax_rules']) {
    assert.notEqual(r1.baseline.find((b) => b.id === id).status, 'covered');
    assert.equal(r1.brief.sections.find((s) => s.id === id).value, 'To be confirmed');
  }

  // Real verbatim quote confirms domain slot ("iOS and Android" -> mobile_platforms)
  const r2 = await analyze('We want an iOS and Android app for booking', { extract: rules, detect: detectMobile });
  assert.equal(r2.baseline.find((b) => b.id === 'mobile_platforms').status, 'covered');
  assert.equal(r2.brief.sections.find((s) => s.id === 'mobile_platforms').value, 'iOS and Android');
  assert.equal(r2.brief.sections.find((s) => s.id === 'app_store_publishing').value, 'To be confirmed');
});

test('rate limiter enforces 10/min and 100/day per x-forwarded-for IP with fallback ID', async () => {
  assert.equal(RATE_LIMIT_PER_MINUTE, 10);
  assert.equal(RATE_LIMIT_PER_DAY, 100);
  assert.equal(getClientIp({ ip: '198.51.100.8', headers: { 'x-forwarded-for': '203.0.113.5, 10.0.0.1' } }), '198.51.100.8');
  assert.equal(getClientIp({ headers: { 'x-forwarded-for': '203.0.113.5, 10.0.0.1' } }), '203.0.113.5');
  assert.equal(getClientIp({ headers: {} }), FALLBACK_CLIENT_ID);

  // Test daily cap (100/day) using advancing clock across minutes
  let now = 1_700_000_000_000;
  const check = createMemorySlidingLimiter({ perMinute: 10, perDay: 100, nowFn: () => now });
  for (let i = 0; i < 100; i++) {
    if (i > 0 && i % 10 === 0) now += 61_000; // advance past 1-minute window
    const res = await check('203.0.113.7');
    assert.equal(res.allowed, true);
  }
  now += 61_000;
  const dayBlocked = await check('203.0.113.7');
  assert.equal(dayBlocked.allowed, false);
  assert.equal(dayBlocked.reason, 'day');
  assert.ok(dayBlocked.retryAfter >= 1);

  // Verify HTTP 400 on > 4000 chars and HTTP 429 on 11th/12th requests
  const detect = async () => ({ types: ['marketing'], confidence: 'high' });
  const srv = createApp({ extract: rules, detect }).listen(0);
  const url = `http://127.0.0.1:${srv.address().port}/api/analyze`;
  try {
    const tooLong = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.20' },
      body: JSON.stringify({ text: 'a'.repeat(4001) }),
    });
    assert.equal(tooLong.status, 400);

    const results = [];
    for (let i = 0; i < 12; i++) {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.21' },
        body: JSON.stringify({ text: 'Need a landing page for my law firm' }),
      });
      results.push({ status: r.status, retryAfterHeader: r.headers.get('retry-after'), body: await r.json() });
    }
    assert.equal(results.slice(0, 10).every((r) => r.status === 200), true);
    assert.equal(results[10].status, 429);
    assert.equal(results[11].status, 429);
    assert.equal(results[10].body.error?.code, 'rate_limited');
    assert.match(results[10].body.error?.message || '', /Too many requests/i);
    assert.ok(results[10].body.retryAfter >= 1);
    assert.equal(results[10].retryAfterHeader, String(results[10].body.retryAfter));
  } finally {
    srv.close();
  }
});

test('custom project type sanitizer, LLM slot validator, fallback, and /api/analyze integration', async () => {
  assert.equal(sanitizeCustomProjectType('  Chrome Extension  '), 'Chrome Extension');
  assert.equal(sanitizeCustomProjectType('<script>'), 'script');
  assert.equal(sanitizeCustomProjectType('!'), '');

  const fallback = buildFallbackCustomSlots('Chrome Extension');
  assert.equal(fallback.length, 3);
  assert.ok(fallback.every((s) => s.group === 'custom' && s.groupHeading === 'Chrome Extension specific'));

  const validated = validateCustomSlotsOutput(
    {
      slots: [
        {
          id: 'target_browsers',
          label: 'Target Browsers',
          shortLabel: 'Browsers',
          question: 'Which browsers should this extension support',
          risk: 3,
          baselineArea: 'scope',
          hints: ['chrome', 'firefox'],
          chips: ['Chrome only', 'Chrome + Firefox'],
        },
        {
          id: 'storage_sync',
          label: 'Storage & Sync',
          shortLabel: 'Storage & Sync',
          question: 'Does it need cloud sync across devices?',
          risk: 2,
          baselineArea: 'scope',
          hints: ['sync', 'local'],
          chips: ['Local storage only', 'Chrome Sync'],
        },
      ],
    },
    'Chrome Extension'
  );
  assert.equal(validated.length, 2);
  assert.equal(validated[0].id, 'custom_target_browsers');
  assert.ok(validated[0].question.endsWith('?'));
  assert.equal(validated[0].group, 'custom');

  // analyze() calls suggestCustomSlots and includes customSlots in baseline & brief
  let calledWith = null;
  const res = await analyze('Build a browser tool that summarizes articles quickly.', {
    extract: rules,
    projectTypes: [],
    customProjectType: 'Chrome Extension',
    suggestCustomSlots: async (msg, customType) => {
      calledWith = { msg, customType };
      return validated;
    },
  });
  assert.equal(calledWith.customType, 'Chrome Extension');
  assert.equal(res.customProjectType, 'Chrome Extension');
  assert.equal(res.customSlots.length, 2);
  assert.ok(res.baseline.some((b) => b.id === 'custom_target_browsers' && b.group === 'custom'));
  assert.ok(res.brief.sections.some((s) => s.id === 'custom_storage_sync'));
});
