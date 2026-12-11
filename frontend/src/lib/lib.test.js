import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSegments } from './segments.js';
import { buildExportText } from './export.js';
import { analyzeLandingLocally } from './landingAnalyzer.js';

test('segments reassemble to the original text and mark exact spans', () => {
  const source = 'Build a modern website quickly.';
  const items = [{ id: 'i1', start: 8, end: 14 }, { id: 'i2', start: 15, end: 22 }, { id: 'i3', start: 23, end: 30 }];
  const segs = buildSegments(source, items);
  assert.equal(segs.map((s) => s.text).join(''), source);
  assert.deepEqual(segs.filter((s) => s.item).map((s) => s.text), ['modern', 'website', 'quickly']);
});
test('overlapping spans are skipped, not duplicated', () => {
  const source = 'quick turnaround please';
  const segs = buildSegments(source, [{ id: 'a', start: 0, end: 16 }, { id: 'b', start: 0, end: 5 }]);
  assert.equal(segs.map((s) => s.text).join(''), source);
  assert.equal(segs.filter((s) => s.item).length, 1);
});
test('export uses edited values and ranks questions', () => {
  const result = { brief: { sections: [{ key: 'scope', label: 'Scope', status: 'covered', value: 'website' }, { key: 'budget', label: 'Budget', status: 'missing', value: 'To be confirmed' }], otherConfirmed: [] }, items: [] };
  const txt = buildExportText({ source: 'Build a website', result, briefValues: { scope: 'a 5-page website' }, checklist: [{ text: 'Home page', done: true }], questions: [{ text: 'Budget?' }] });
  assert.match(txt, /Scope \[Confirmed\]: a 5-page website/);
  assert.match(txt, /Budget \[Missing\]: To be confirmed/);
  assert.match(txt, /\[x\] Home page/);
  assert.match(txt, /1\. Budget\?/);
});
test('landingAnalyzer handles all 4 required test messages + unknown fallback dynamically', () => {
  // 1. Modern trading website quickly
  const r1 = analyzeLandingLocally('Build a modern trading website quickly.');
  assert.deepEqual(
    r1.classifications.map((c) => [c.word.toLowerCase(), c.badge]),
    [
      ['modern', 'VAGUE · AESTHETIC'],
      ['website', 'CLEAR · DELIVERABLE'],
      ['quickly', 'VAGUE · TIMELINE'],
    ]
  );
  assert.equal(r1.questions.length, 2);
  assert.equal(r1.clarityPct, 20);

  // 2. Hinglish cafe brief (capped at 6 boxes, Rs 15000 clear budget, jaldi vague timeline)
  const r2 = analyzeLandingLocally(
    'Bhai mujhe ek simple sa website chahiye cafe ke liye, menu aur contact form ke saath. Budget Rs 15000 hai, jaldi chahiye.'
  );
  assert.equal(r2.classifications.length, 6);
  assert.ok(r2.classifications.some((c) => c.word.toLowerCase() === 'simple sa' && c.badge === 'VAGUE · AESTHETIC'));
  assert.ok(r2.classifications.some((c) => c.word === 'Rs 15000' && c.badge === 'CLEAR · BUDGET'));
  assert.ok(r2.classifications.some((c) => c.word.toLowerCase() === 'jaldi' && c.badge === 'VAGUE · TIMELINE'));
  assert.equal(r2.clarityPct, 40); // Scope + Budget Clear

  // 3. Online store with concrete date and budget -> 3/5 Clear = 60%, 0 vague questions
  const r3 = analyzeLandingLocally(
    'We need an online store with checkout and a contact form, live by 20 December. Budget is $500.'
  );
  assert.equal(r3.questions.length, 0);
  assert.equal(r3.clarityPct, 60);

  // 4. Single word "website" -> 1 box, 1/5 Clear = 20%
  const r4 = analyzeLandingLocally('website');
  assert.equal(r4.classifications.length, 1);
  assert.equal(r4.classifications[0].badge, 'CLEAR · DELIVERABLE');
  assert.equal(r4.clarityPct, 20);

  // 5. Fallback for unrecognized input -> single VAGUE · SCOPE box
  const r5 = analyzeLandingLocally('alpha beta gamma');
  assert.equal(r5.classifications.length, 1);
  assert.equal(r5.classifications[0].badge, 'VAGUE · SCOPE');
  assert.equal(r5.questions.length, 1);
});
