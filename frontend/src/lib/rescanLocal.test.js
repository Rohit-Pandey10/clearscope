import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExplodedModel } from '../components/explode/explodeParts.js';
import {
  applyRescanResult,
  buildRescanPayload,
  rescanReplyLocally,
  sliceHighlightedReply,
  splitClauses,
} from './rescanLocal.js';
import { verifyAnswer } from './answerCheck.js';

test('sliceHighlightedReply splits exact offsets without mutating or interpreting HTML', () => {
  const raw = 'Launch by <script>Oct 15</script> please';
  const start = raw.indexOf('<script>');
  const end = raw.indexOf('</script>') + '</script>'.length;
  const parts = sliceHighlightedReply(raw, start, end);
  assert.equal(parts.before + parts.match + parts.after, raw);
  assert.equal(parts.match, '<script>Oct 15</script>');
});

test('rescanReplyLocally promotes universal + E-commerce domain slots and rejects vague deferrals', () => {
  const model = buildExplodedModel({
    rawText: 'Need an online store that converts fast.',
    selectedTypes: ['ecommerce'],
  });

  const replyText =
    'We will use Stripe and Razorpay, around 150 products, flat-rate shipping, GST inclusive. Launch by Oct 15, budget ₹45,000. I will send logo and photos, copy soon.';

  const res = rescanReplyLocally({ replyText, turn: 1, model });

  for (const list of [res.promotions, res.partial, res.rejected]) {
    for (const item of list) {
      assert.equal(
        res.replyText.slice(item.citation.start, item.citation.end),
        item.citation.quote,
        `expected exact slice for ${item.targetKey}`
      );
    }
  }

  const promotedKeys = new Set(res.promotions.map((p) => `${p.targetType}:${p.targetKey}`));
  assert.ok(promotedKeys.has('baseline:payment_gateway'));
  assert.ok(promotedKeys.has('baseline:catalog_size'));
  assert.ok(promotedKeys.has('baseline:shipping_rules'));
  assert.ok(promotedKeys.has('baseline:tax_rules'));
  assert.ok(promotedKeys.has('baseline:timeline'));
  assert.ok(promotedKeys.has('baseline:budget'));
  assert.ok(!promotedKeys.has('baseline:content'), 'partial content with "copy soon" must NOT promote');
  assert.ok(res.partial.some((p) => p.targetKey === 'content'));
  assert.ok(res.diff.afterClarity > res.diff.beforeClarity);
});

test('multi-turn sequential replies accumulate citations and raise clarity across turns', () => {
  const baseModel = buildExplodedModel({
    rawText: 'Build a modern website quickly.',
    selectedTypes: ['marketing'],
  });

  const turn1 = rescanReplyLocally({
    replyText: 'Home, About, and Contact pages on Webflow CMS. Launch by Oct 15, budget ₹30k, style like linear.app.',
    turn: 1,
    model: baseModel,
  });

  const state1 = applyRescanResult({
    rescanResult: turn1,
    wordAnswers: {},
    baselineAnswers: {},
    citations: {},
    replies: [],
  });

  assert.equal(state1.replies.length, 1);
  assert.equal(state1.citations['baseline:timeline'].sourceLabel, 'Client reply #1');
  assert.equal(state1.citations['baseline:cms_editing'].sourceLabel, 'Client reply #1');

  const modelAfterTurn1 = buildExplodedModel({
    rawText: 'Build a modern website quickly.',
    selectedTypes: ['marketing'],
    wordAnswers: state1.wordAnswers,
    baselineAnswers: state1.baselineAnswers,
  });

  const turn2 = rescanReplyLocally({
    replyText: 'I will provide all content, copy, images, and logo. 2 revision rounds with founder sign-off.',
    turn: 2,
    model: modelAfterTurn1,
  });

  const state2 = applyRescanResult({
    rescanResult: turn2,
    ...state1,
  });

  assert.equal(state2.replies.length, 2);
  assert.equal(state2.citations['baseline:content'].sourceLabel, 'Client reply #2');
  assert.equal(state2.citations['baseline:acceptance'].sourceLabel, 'Client reply #2');
  assert.equal(state2.citations['baseline:timeline'].sourceLabel, 'Client reply #1');
  assert.ok(state2.clarityDiff.afterClarity > state2.clarityDiff.beforeClarity);
});

test('buildRescanPayload serializes open slots, open words, and selectedTypes cleanly', () => {
  const model = buildExplodedModel({
    rawText: 'Build a modern website quickly.',
    selectedTypes: ['marketing'],
  });
  const payload = buildRescanPayload({ replyText: 'Oct 15', turn: 1, model });
  assert.deepEqual(payload.projectTypes, ['marketing']);
  assert.ok(payload.openSlots.some((s) => s.key === 'cms_editing'));
  assert.ok(payload.openWords.some((w) => w.label.toLowerCase() === 'modern'));
});

test('splitClauses preserves ₹45,000 / linear.app, explicit empty projectTypes:[] uses 5 slots, and negated signoff / 3m do not falsely promote', () => {
  const raw = 'Budget is ₹45,000, style like linear.app. Not signing off yet.';
  const clauses = splitClauses(raw);
  for (const c of clauses) {
    assert.equal(raw.slice(c.start, c.end), c.text);
  }
  assert.ok(clauses.some((c) => c.text === 'Budget is ₹45,000'));
  assert.ok(clauses.some((c) => c.text === 'style like linear.app'));

  const universalOnly = buildExplodedModel({
    rawText: 'Need an online store that converts fast.',
    selectedTypes: [],
  });
  assert.equal(universalOnly.baselineParts.length, 5);
  assert.deepEqual(universalOnly.selectedTypes, []);

  assert.equal(verifyAnswer({ answerText: '3m', baselineKey: 'budget' }).status, 'unresolved');
  assert.equal(verifyAnswer({ answerText: 'before signing off', baselineKey: 'acceptance' }).status, 'unresolved');

  const negRes = rescanReplyLocally({
    replyText: 'We are not signing off yet and timeline is 3m.',
    turn: 1,
    model: universalOnly,
  });
  assert.equal(negRes.promotions.length, 0);
});
