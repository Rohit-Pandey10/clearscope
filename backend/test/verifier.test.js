import test from 'node:test';
import assert from 'node:assert/strict';
import { makeVerifier } from '../src/lib/verifier.js';

const src = 'Looking to create a \u201Cprofessional\u201D landing page for my real estate business.\nNeed it  quick   turnaround.';

test('finds an exact quote and returns original offsets', () => {
  const v = makeVerifier(src)('landing page');
  assert.ok(v.ok); assert.equal(src.slice(v.start, v.end), 'landing page');
});
test('tolerates case, curly vs straight quotes, and collapsed whitespace', () => {
  const verify = makeVerifier(src);
  assert.ok(verify('"professional" landing page').ok);
  const w = verify('QUICK TURNAROUND');
  assert.ok(w.ok); assert.equal(w.quote, 'quick   turnaround');
});
test('rejects invented quotes', () => {
  assert.equal(makeVerifier(src)('needs a payment gateway').reason, 'not_found');
});
test('rejects paraphrases and reordered words', () => {
  assert.equal(makeVerifier(src)('turnaround quick').ok, false);
});
test('rejects very short spans and non-word spans', () => {
  const verify = makeVerifier(src);
  assert.equal(verify('a').reason, 'too_short');
  assert.equal(verify('--').reason, 'too_short');
});
test('does not match inside a word', () => {
  assert.equal(makeVerifier('Build a website quickly').verify?.call, undefined);
  assert.equal(makeVerifier('Build a website quickly')('web').ok, false);
  assert.equal(makeVerifier('Build a website quickly')('ebsite').ok, false);
  assert.ok(makeVerifier('Build a website quickly')('website').ok);
});
test('non-string quote is rejected', () => {
  assert.equal(makeVerifier(src)(null).ok, false);
});
test('handles emoji and Hinglish without shifting offsets', () => {
  const s = 'Hi \uD83D\uDE00 mujhe ek website chahiye jaldi';
  const v = makeVerifier(s)('jaldi');
  assert.ok(v.ok); assert.equal(s.slice(v.start, v.end), 'jaldi');
});
