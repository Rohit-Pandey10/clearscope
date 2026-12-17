import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { rescanReply, sanitizeReply, splitReplyClauses } from '../src/rescan.js';
import { BUDGET_RE, hasAffirmativeAcceptance } from '../src/lib/baseline.js';
import { verifyAnswer } from '../src/lib/answerCheck.js';
import { createApp } from '../src/app.js';
import { makeExtractor } from '../src/extractors/index.js';

function assertAllCitationsVerbatim(result) {
  for (const list of [result.promotions, result.partial, result.rejected]) {
    for (const entry of list) {
      assert.ok(entry.citation, 'expected citation on entry');
      assert.equal(
        result.replyText.slice(entry.citation.start, entry.citation.end),
        entry.citation.quote,
        `citation quote mismatch for ${entry.targetKey}: "${entry.citation.quote}"`
      );
    }
  }
}

test('sanitizeReply allows concise factual replies like "Oct 15, ₹25k" and rejects empty/junk', () => {
  assert.equal(sanitizeReply('  Oct 15, ₹25k  '), 'Oct 15, ₹25k');
  assert.throws(() => sanitizeReply(''), { code: 'empty' });
  assert.throws(() => sanitizeReply('   '), { code: 'empty' });
  assert.throws(() => sanitizeReply('!!!'), { code: 'not_actionable' });
  assert.throws(() => sanitizeReply(123), { code: 'invalid_input' });
});

test('rescanReply promotes multiple universal slots from one WhatsApp reply with exact offsets and clarity diff', async () => {
  const replyText =
    'Sure! We need Home, Menu, and Contact pages. Launch by Oct 15, budget is ₹40,000. I will provide all content, copy, images, and logo. 2 revision rounds with Rahul signing off.';

  const res = await rescanReply({
    replyText,
    turn: 1,
    projectTypes: [],
    openSlots: [
      { id: 'scope', key: 'scope', label: 'Deliverable scope', status: 'MISSING' },
      { id: 'timeline', key: 'timeline', label: 'Timeline / deadline', status: 'MISSING' },
      { id: 'content', key: 'content', label: 'Content & asset ownership', status: 'MISSING' },
      { id: 'acceptance', key: 'acceptance', label: 'Definition of done', status: 'MISSING' },
      { id: 'budget', key: 'budget', label: 'Budget & constraints', status: 'MISSING' },
    ],
    openWords: [
      { id: 'w1', answerKey: 'v-quickly', label: 'quickly', category: 'TIMELINE', baselineKey: 'timeline', status: 'VAGUE' },
    ],
    totalBaselineCount: 5,
    clearBaselineCount: 0,
    totalWordCount: 1,
    clearWordCount: 0,
  });

  assertAllCitationsVerbatim(res);
  const promotedKeys = new Set(res.promotions.map((p) => `${p.targetType}:${p.targetKey}`));
  assert.ok(promotedKeys.has('baseline:scope'), 'scope should promote');
  assert.ok(promotedKeys.has('baseline:timeline'), 'timeline should promote');
  assert.ok(promotedKeys.has('baseline:budget'), 'budget should promote');
  assert.ok(promotedKeys.has('baseline:content'), 'content should promote');
  assert.ok(promotedKeys.has('baseline:acceptance'), 'acceptance should promote');
  assert.ok(promotedKeys.has('word:v-quickly'), 'linked vague word should cascade-promote');

  assert.equal(res.diff.beforeClarity, 0);
  assert.equal(res.diff.afterClarity, 100);
  assert.equal(res.diff.delta, 100);
  assert.equal(res.sourceLabel, 'Client reply #1');
});

test('rescanReply natively promotes Improvement 1 E-commerce & Web App domain slots', async () => {
  const replyText =
    'We will use Stripe and Razorpay, around 150 products, flat-rate shipping, and GST inclusive invoices. Launch by Nov 5 with ₹60,000 budget.';

  const res = await rescanReply({
    replyText,
    turn: 1,
    projectTypes: ['ecommerce'],
    openSlots: [
      { id: 'timeline', key: 'timeline', label: 'Timeline / deadline', status: 'MISSING' },
      { id: 'budget', key: 'budget', label: 'Budget & constraints', status: 'MISSING' },
      { id: 'payment_gateway', key: 'payment_gateway', label: 'Payment gateway', group: 'ecommerce', status: 'MISSING' },
      { id: 'catalog_size', key: 'catalog_size', label: 'Catalog size & variants', group: 'ecommerce', status: 'MISSING' },
      { id: 'shipping_rules', key: 'shipping_rules', label: 'Shipping & fulfillment rules', group: 'ecommerce', status: 'MISSING' },
      { id: 'tax_rules', key: 'tax_rules', label: 'Tax & invoicing rules', group: 'ecommerce', status: 'MISSING' },
    ],
    totalBaselineCount: 9,
    clearBaselineCount: 1,
    totalWordCount: 2,
    clearWordCount: 1,
  });

  assertAllCitationsVerbatim(res);
  const promotedSlotIds = new Set(
    res.promotions.filter((p) => p.targetType === 'baseline').map((p) => p.slotId)
  );
  assert.ok(promotedSlotIds.has('payment_gateway'));
  assert.ok(promotedSlotIds.has('catalog_size'));
  assert.ok(promotedSlotIds.has('shipping_rules'));
  assert.ok(promotedSlotIds.has('tax_rules'));
  assert.ok(promotedSlotIds.has('timeline'));
  assert.ok(promotedSlotIds.has('budget'));
  assert.ok(res.diff.delta > 0);
});

test('rescanReply rejects vague and non-answers (zero false promotions) and flags partial content answers', async () => {
  const replyText =
    'Timeline is soon, budget idk honestly. I will send the logo and photos, copy later.';

  const res = await rescanReply({
    replyText,
    turn: 2,
    openSlots: [
      { id: 'timeline', key: 'timeline', label: 'Timeline / deadline', status: 'MISSING' },
      { id: 'budget', key: 'budget', label: 'Budget & constraints', status: 'MISSING' },
      { id: 'content', key: 'content', label: 'Content & asset ownership', status: 'MISSING' },
    ],
    totalBaselineCount: 5,
    clearBaselineCount: 1,
    totalWordCount: 1,
    clearWordCount: 0,
  });

  assertAllCitationsVerbatim(res);
  assert.equal(res.promotions.length, 0, 'vague/partial reply must not promote anything to CLEAR');
  assert.ok(res.partial.some((p) => p.targetKey === 'content'), 'logo + photos without copy should be partial');
  assert.ok(
    res.rejected.some((r) => r.targetKey === 'timeline' || r.targetKey === 'budget'),
    'vague timeline/budget should appear in rejected'
  );
  assert.equal(res.diff.delta, 0);
});

test('rescanReply resolves aesthetic vague words from concrete site references and drops unverified LLM quotes', async () => {
  const fakeExtract = async () => ({
    items: [
      { label: 'Hallucinated date', category: 'date', baseline: 'timeline', status: 'confirmed', quote: 'Dec 31 2099' },
      { label: 'Real date', category: 'date', baseline: 'timeline', status: 'confirmed', quote: 'within 2 weeks' },
    ],
    questions: [],
    mode: 'llm',
    provider: 'mock',
    model: 'mock-1',
    warnings: [],
  });

  const replyText = 'Style like linear.app and stripe.com, and launch within 2 weeks.';
  const res = await rescanReply({
    replyText,
    turn: 1,
    openSlots: [{ id: 'timeline', key: 'timeline', label: 'Timeline / deadline', status: 'MISSING' }],
    openWords: [
      { id: 'w-mod', answerKey: 'v-modern', label: 'modern', category: 'AESTHETIC', baselineKey: null, status: 'VAGUE' },
    ],
    totalBaselineCount: 5,
    clearBaselineCount: 1,
    totalWordCount: 1,
    clearWordCount: 0,
    extract: fakeExtract,
  });

  assertAllCitationsVerbatim(res);
  assert.equal(res.unverified.length, 1, 'hallucinated LLM quote must be dropped into unverified');
  assert.equal(res.unverified[0].quote, 'Dec 31 2099');
  assert.ok(res.promotions.some((p) => p.targetType === 'baseline' && p.targetKey === 'timeline'));
  assert.ok(res.promotions.some((p) => p.targetType === 'word' && p.targetKey === 'v-modern'));
});

test('POST /api/rescan endpoint returns verified promotions and handles invalid inputs', async () => {
  const app = createApp({ extract: makeExtractor({}) });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const okRes = await fetch(`http://127.0.0.1:${port}/api/rescan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        replyText: 'Oct 15, budget ₹25k, Webflow CMS',
        turn: 1,
        projectTypes: ['marketing'],
        openSlots: [
          { id: 'timeline', key: 'timeline', label: 'Timeline', status: 'MISSING' },
          { id: 'budget', key: 'budget', label: 'Budget', status: 'MISSING' },
          { id: 'cms_editing', key: 'cms_editing', label: 'CMS & content editing', group: 'marketing', status: 'MISSING' },
        ],
        totalBaselineCount: 9,
        clearBaselineCount: 1,
        totalWordCount: 1,
        clearWordCount: 0,
      }),
    });
    assert.equal(okRes.status, 200);
    const data = await okRes.json();
    assertAllCitationsVerbatim(data);
    const keys = new Set(data.promotions.map((p) => p.targetKey));
    assert.ok(keys.has('timeline'));
    assert.ok(keys.has('budget'));
    assert.ok(keys.has('cms_editing'));

    const emptyRes = await fetch(`http://127.0.0.1:${port}/api/rescan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ replyText: '   ' }),
    });
    assert.equal(emptyRes.status, 422);

    const tooLongRes = await fetch(`http://127.0.0.1:${port}/api/rescan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ replyText: 'a'.repeat(4001) }),
    });
    assert.equal(tooLongRes.status, 400);
    assert.equal((await tooLongRes.json()).error.code, 'too_long');

    // Separate /api/rescan rate-limit bucket: exhausting /api/analyze does not block /api/rescan
    for (let i = 0; i < 11; i++) {
      await fetch(`http://127.0.0.1:${port}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.77' },
        body: JSON.stringify({ text: 'Build a modern website quickly.' }),
      });
    }
    const rescanAfterAnalyzeLimit = await fetch(`http://127.0.0.1:${port}/api/rescan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.77' },
      body: JSON.stringify({
        replyText: 'Launch by Oct 15, budget ₹25k.',
        openSlots: [{ id: 'timeline', key: 'timeline', label: 'Timeline', status: 'MISSING' }],
      }),
    });
    assert.equal(rescanAfterAnalyzeLimit.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('BUDGET_RE rejects bare "3m" durations, SIGNOFF/ACCEPT reject negated signoff, and splitReplyClauses preserves currency commas & URLs', async () => {
  assert.equal(BUDGET_RE.test('timeline is 3m'), false);
  assert.equal(BUDGET_RE.test('budget for 3m duration'), false);
  assert.equal(BUDGET_RE.test('budget for 3 months'), false);
  assert.equal(BUDGET_RE.test('budget is 3 months'), false);
  assert.equal(BUDGET_RE.test('budget is $3m'), true);
  assert.equal(BUDGET_RE.test('budget ₹25k'), true);

  assert.equal(verifyAnswer({ answerText: '3m', baselineKey: 'budget' }).status, 'unresolved');
  assert.equal(hasAffirmativeAcceptance('not signing off yet'), false);
  assert.equal(hasAffirmativeAcceptance('before signing off we need staging'), false);
  assert.equal(hasAffirmativeAcceptance('Rahul is signing off'), true);

  const accNeg = verifyAnswer({ answerText: 'not signing off yet', baselineKey: 'acceptance' });
  assert.equal(accNeg.status, 'unresolved');
  const accPartial = verifyAnswer({
    answerText: '2 revision rounds, not signing off yet',
    baselineKey: 'acceptance',
  });
  assert.equal(accPartial.status, 'partial');

  const raw = 'Budget is ₹45,000, launch by Oct 15. Style like linear.app. Rs. 25,000 cap.';
  const clauses = splitReplyClauses(raw);
  for (const c of clauses) {
    assert.equal(raw.slice(c.start, c.end), c.text);
  }
  assert.ok(clauses.some((c) => c.text === 'Budget is ₹45,000'));
  assert.ok(clauses.some((c) => c.text === 'Style like linear.app'));
  assert.ok(clauses.some((c) => c.text === 'Rs. 25,000 cap'));

  const negRescan = await rescanReply({
    replyText: 'We are not signing off yet, before signing off we need staging, and budget timeline is 3m.',
    openSlots: [
      { id: 'acceptance', key: 'acceptance', label: 'Definition of done', status: 'MISSING' },
      { id: 'budget', key: 'budget', label: 'Budget & constraints', status: 'MISSING' },
    ],
  });
  assert.equal(negRescan.promotions.length, 0);
  assert.ok(negRescan.rejected.some((r) => r.targetKey === 'acceptance'));
});
