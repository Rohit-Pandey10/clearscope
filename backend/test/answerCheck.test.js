import test from 'node:test';
import assert from 'node:assert/strict';
import { validateLogicalConstraints, verifyAnswer } from '../src/lib/answerCheck.js';
import { guardFor } from '../src/lib/baseline.js';

test('rejects non-answers like "idk all that" as unresolved', () => {
  const res = verifyAnswer({ answerText: 'idk all that', baselineKey: 'acceptance' });
  assert.equal(res.status, 'unresolved');
  assert.match(res.reason, /non-answer/i);
});

test('marks "images and all i will provide" as partial for content', () => {
  const res = verifyAnswer({ answerText: 'images and all i will provide', baselineKey: 'content' });
  assert.equal(res.status, 'partial');
  assert.deepEqual(res.confirmedParts, ['images']);
  assert.deepEqual(res.missingParts, ['written copy', 'logo/branding']);
});

test('marks full content ownership as resolved', () => {
  const res = verifyAnswer({
    answerText: 'I will provide the logo and photos, and you write the copy.',
    baselineKey: 'content',
  });
  assert.equal(res.status, 'resolved');
});

test('rejects subjective style swaps like "professional, minimal clean not dead though"', () => {
  const res = verifyAnswer({
    answerText: 'professional, minimal clean not dead though',
    baselineKey: null,
  });
  assert.equal(res.status, 'unresolved');
  assert.match(res.reason, /subjective wording/i);
});

test('accepts style answers with concrete reference sites', () => {
  const res = verifyAnswer({
    answerText: 'Clean layout like linear.app and stripe.com',
    baselineKey: null,
  });
  assert.equal(res.status, 'resolved');
});

test('accepts concrete dates and explicit no-deadline for timeline', () => {
  assert.equal(verifyAnswer({ answerText: 'Launch by May 15', baselineKey: 'timeline' }).status, 'resolved');
  assert.equal(verifyAnswer({ answerText: 'no hard deadline', baselineKey: 'timeline' }).status, 'resolved');
  assert.equal(verifyAnswer({ answerText: 'asap', baselineKey: 'timeline' }).status, 'unresolved');
});

test('flags partial acceptance criteria when only revisions or only signoff is given', () => {
  const revOnly = verifyAnswer({ answerText: '2 rounds of revisions', baselineKey: 'acceptance' });
  assert.equal(revOnly.status, 'partial');

  const both = verifyAnswer({ answerText: '2 revision rounds and founder sign-off', baselineKey: 'acceptance' });
  assert.equal(both.status, 'resolved');
});

test('enforces logical constraints: rejects negative/zero budgets, past/invalid dates, reversed ranges, negative counts, and >100% rates', () => {
  const fixedNow = new Date(2026, 11, 17); // Dec 17, 2026

  // Negative & zero budgets
  for (const badBudget of ['-$500', '$-1,000', 'Rs -5000', '-500', 'minus 200', '$0', 'Rs 0', '$5,000-$1,000', '$10k - $2k']) {
    const res = verifyAnswer({ answerText: badBudget, baselineKey: 'budget', now: fixedNow });
    assert.equal(res.status, 'unresolved', `Expected "${badBudget}" to be rejected`);
    assert.equal(res.constraintViolation, true);
  }

  // Valid budgets and ranges (including spaced hyphen ranges)
  for (const okBudget of ['$2,500', '$1,500-$3,000', '$1,500 - $3,000', 'Rs 15,000–25,000', '₹45,000']) {
    const res = verifyAnswer({ answerText: okBudget, baselineKey: 'budget', now: fixedNow });
    assert.equal(res.status, 'resolved', `Expected "${okBudget}" to be accepted, got: ${res.reason}`);
  }

  // Older/past dates, invalid calendar dates, past relative dates, negative/zero durations
  for (const badDate of [
    'Jan 10, 2020',
    'Oct 15, 2026',
    '2023-05-01',
    '15/03/2022',
    'Feb 30, 2027',
    'Apr 31',
    'yesterday',
    'last week',
    '2 weeks ago',
    '-3 weeks',
    '0 days',
    '500 years',
  ]) {
    const res = verifyAnswer({ answerText: badDate, baselineKey: 'timeline', now: fixedNow });
    assert.equal(res.status, 'unresolved', `Expected "${badDate}" to be rejected`);
    assert.equal(res.constraintViolation, true);
  }

  // Valid future & relative timelines
  for (const okDate of ['Dec 17, 2026', 'Jan 20, 2027', '2027-06-01', 'Within 2 weeks', 'May 15', 'no hard deadline']) {
    const res = verifyAnswer({ answerText: okDate, baselineKey: 'timeline', now: fixedNow });
    assert.equal(res.status, 'resolved', `Expected "${okDate}" to be accepted, got: ${res.reason}`);
  }

  // Counts, percentages, and reversed ranges on domain/general slots
  assert.equal(verifyAnswer({ answerText: '-2 revisions and founder sign-off', baselineKey: 'acceptance', now: fixedNow }).status, 'unresolved');
  assert.equal(verifyAnswer({ answerText: '0 revisions and founder sign-off', baselineKey: 'acceptance', now: fixedNow }).status, 'resolved');
  assert.equal(verifyAnswer({ answerText: '-5 pages', baselineKey: 'page_count', now: fixedNow }).status, 'unresolved');
  assert.equal(verifyAnswer({ answerText: '0 pages', baselineKey: 'page_count', now: fixedNow }).status, 'unresolved');
  assert.equal(verifyAnswer({ answerText: '10-2 pages', baselineKey: 'page_count', now: fixedNow }).status, 'unresolved');
  assert.equal(verifyAnswer({ answerText: '0 products', baselineKey: 'catalog_size', now: fixedNow }).status, 'unresolved');
  assert.equal(verifyAnswer({ answerText: '150% GST', baselineKey: 'tax_rules', now: fixedNow }).status, 'unresolved');
  assert.equal(validateLogicalConstraints({ answerText: '18% GST', baselineKey: 'tax_rules', now: fixedNow }).ok, true);

  // guardFor also blocks illogical quotes extracted from original messages
  assert.equal(guardFor('budget', '-$500').ok, false);
  assert.equal(guardFor('timeline', 'Jan 10, 2020').ok, false);
});
