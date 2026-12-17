import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExplodedModel } from '../components/explode/explodeParts.js';
import {
  buildMailtoHref,
  composeFollowUpMessage,
  MAX_MAILTO_LENGTH,
  rankUnresolvedQuestions,
} from './followUpComposer.js';

test('rankUnresolvedQuestions includes ONLY open/vague/partial items, ranks universal core ahead of domain slots, and omits confirmed fields', () => {
  const model = buildExplodedModel({
    rawText: 'Need a modern ecommerce store with Stripe.',
    selectedTypes: ['ecommerce'],
    baselineAnswers: {
      budget: '₹50,000',
    },
  });

  const ranked = rankUnresolvedQuestions(model);
  assert.ok(ranked.length > 0);
  // Confirmed items (budget, payment_gateway) must NOT appear in unresolved questions
  assert.equal(ranked.some((q) => q.id === 'part-base-budget'), false);
  assert.equal(ranked.some((q) => q.id === 'part-base-payment_gateway'), false);
  // Unresolved items (e.g. timeline, acceptance, catalog_size) MUST appear
  assert.ok(ranked.some((q) => q.id === 'part-base-timeline'));
  assert.ok(ranked.some((q) => q.id === 'part-base-catalog_size'));

  // Universal slots come before ecommerce domain slots
  const timelineIdx = ranked.findIndex((q) => q.id === 'part-base-timeline');
  const catalogIdx = ranked.findIndex((q) => q.id === 'part-base-catalog_size');
  assert.ok(timelineIdx >= 0 && catalogIdx > timelineIdx);
});

test('composeFollowUpMessage formats WhatsApp, Slack, and Email presets with zero invented scope and handles all-resolved briefs', () => {
  const openModel = buildExplodedModel({
    rawText: 'Build a modern website quickly.',
    selectedTypes: ['marketing'],
  });

  const wa = composeFollowUpMessage({ model: openModel, channel: 'whatsapp' });
  assert.equal(wa.channel, 'whatsapp');
  assert.equal(wa.allResolved, false);
  assert.ok(wa.questionCount > 0);
  assert.match(wa.body, /1\.\s+\*/);
  assert.doesNotMatch(wa.body, /\$5,000|\$10,000|Next\.js|Shopify/i);

  const slack = composeFollowUpMessage({ model: openModel, channel: 'slack' });
  assert.equal(slack.channel, 'slack');
  assert.match(slack.body, /Quick follow-up/i);

  const email = composeFollowUpMessage({ model: openModel, channel: 'email' });
  assert.equal(email.channel, 'email');
  assert.match(email.subject, /Marketing Site/i);
  assert.match(email.body, /^Hi,/);
  assert.match(email.body, /Best,$/);

  // When all universal & domain slots + vague words are resolved, questionCount === 0
  const resolvedModel = buildExplodedModel({
    rawText: 'Build a website with Home, About, Contact pages by Oct 15 for $2,000.',
    selectedTypes: [],
    baselineAnswers: {
      scope: 'Home, About, Contact pages',
      timeline: 'Oct 15, 2026',
      content: 'Client provides copy, images, and logo',
      acceptance: '2 revision rounds with founder sign-off',
      budget: '$2,000',
    },
  });
  const done = composeFollowUpMessage({ model: resolvedModel, channel: 'whatsapp' });
  assert.equal(done.allResolved, true);
  assert.equal(done.questionCount, 0);
  assert.match(done.body, /confirmed/i);

  const shortMailto = buildMailtoHref({
    subject: email.subject,
    body: 'Hi,\n\n1. Target launch date?\n\nBest,',
  });
  assert.equal(shortMailto.tooLong, false);
  assert.ok(shortMailto.href.startsWith('mailto:?subject='));

  const longMailto = buildMailtoHref({
    subject: 'Follow-up',
    body: 'x'.repeat(MAX_MAILTO_LENGTH + 50),
  });
  assert.equal(longMailto.tooLong, true);
  assert.equal(longMailto.href, null);
});
