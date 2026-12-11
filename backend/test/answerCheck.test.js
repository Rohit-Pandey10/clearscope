import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyAnswer } from '../src/lib/answerCheck.js';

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
