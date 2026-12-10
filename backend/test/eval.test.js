import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze } from '../src/analyze.js';
import { fallbackExtract } from '../src/extractors/fallback.js';
import { scoreCase, aggregate } from '../eval/metrics.js';
import { runBaseline, judge } from '../eval/baseline.js';

const data = JSON.parse(readFileSync(new URL('../eval/dataset.json', import.meta.url), 'utf8'));
const rules = async (t) => ({ items: fallbackExtract(t), mode: 'fallback', provider: 'rules', model: null, warnings: [] });

test('regression gate: on the labeled set, rule mode never confirms what the client did not say', async () => {
  const rows = [];
  for (const c of data.cases) rows.push(scoreCase(await analyze(c.text, { extract: rules }), c.covered));
  const a = aggregate(rows);
  assert.equal(a.falseConfirmedFields, 0);
  assert.equal(a.unsupportedQuotes, 0);
  assert.equal(a.orphanQuestions, 0);
  assert.ok(a.hardMisses <= 2, `too many stated decisions shown as missing: ${a.hardMisses}`);
});

test('scoreCase catches a false confirmation', async () => {
  const lying = async () => ({ mode: 'llm', provider: 'x', model: 'x', warnings: [], items: [{ label: 'b', category: 'constraint', baseline: 'budget', status: 'confirmed', quote: '$500' }] });
  const r = await analyze('Need a website for $500', { extract: lying });
  assert.deepEqual(scoreCase(r, ['scope']).falseConfirmed, ['budget']);
});

test('baseline + judge plumbing parses model replies and counts invented claims', async () => {
  const chat = async (system) => (system.includes('fact-checker')
    ? JSON.stringify({ verdicts: [{ index: 0, verdict: 'supported', why: 'stated' }, { index: 1, verdict: 'invented', why: 'client never said' }, { index: 2, verdict: 'weird' }] })
    : '```json\n{"requirements":["Build a website","Add a blog","SEO"]}\n```');
  const reqs = await runBaseline('Build a website', chat);
  assert.equal(reqs.length, 3);
  const v = await judge('Build a website', reqs, chat);
  assert.deepEqual(v.map((x) => x.verdict), ['supported', 'invented', 'unjudged']);
});
