import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSegments } from './segments.js';
import { buildExportText } from './export.js';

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
