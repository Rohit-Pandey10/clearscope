import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/analyze.js';
import { fallbackExtract } from '../src/extractors/fallback.js';

const rules = async (text) => ({ items: fallbackExtract(text), mode: 'fallback', provider: 'rules', model: null, warnings: [] });
const run = (text, extract = rules) => analyze(text, { extract });

test('the "modern website quickly" example behaves as documented', async () => {
  const r = await run('Build a modern website quickly.');
  const by = (q) => r.items.find((i) => i.quote.toLowerCase() === q);
  assert.equal(by('website').status, 'confirmed');
  assert.equal(by('modern').status, 'unclear');
  assert.equal(by('quickly').status, 'unclear');
  const base = Object.fromEntries(r.baseline.map((b) => [b.key, b.status]));
  assert.equal(base.scope, 'covered');
  assert.equal(base.timeline, 'unclear');
  assert.equal(base.content, 'missing');
  assert.equal(base.acceptance, 'missing');
  assert.equal(base.budget, 'missing');
});

test('a hallucinated model quote is removed and never shown as confirmed', async () => {
  const lying = async () => ({ mode: 'llm', provider: 'groq', model: 'x', warnings: [], items: [
    { label: 'Deliverable', category: 'deliverable', baseline: 'scope', status: 'confirmed', quote: 'website' },
    { label: 'Payments', category: 'feature', baseline: 'scope', status: 'confirmed', quote: 'Stripe checkout with coupons' },
  ] });
  const r = await run('Build a website for my cafe', lying);
  assert.equal(r.items.length, 1);
  assert.equal(r.rejected.length, 1);
  assert.match(r.warnings.join(' '), /removed/);
  assert.ok(!r.brief.sections.some((s) => s.value.includes('Stripe')));
});

test('a model that marks a vague quote as confirmed is overruled', async () => {
  const sloppy = async () => ({ mode: 'llm', provider: 'groq', model: 'x', warnings: [], items: [
    { label: 'Style', category: 'style', baseline: 'none', status: 'confirmed', quote: 'clean, premium' },
  ] });
  const r = await run('I want a clean, premium landing page', sloppy);
  assert.equal(r.items[0].status, 'unclear');
});

test('guards: "ASAP" cannot be a confirmed timeline, a real date can', async () => {
  const r1 = await run('Need the site ASAP please');
  assert.equal(r1.baseline.find((b) => b.key === 'timeline').status, 'unclear');
  const r2 = await run('Need the website live by 15 January and budget is Rs 20000');
  assert.equal(r2.baseline.find((b) => b.key === 'timeline').status, 'covered');
  assert.equal(r2.baseline.find((b) => b.key === 'budget').status, 'covered');
});

test('every question is linked to an unclear item or a missing baseline field', async () => {
  const r = await run('Looking for a professional landing page for my real estate business, quick turnaround. My logo and Google reviews links go in.');
  assert.ok(r.questions.length > 0);
  for (const q of r.questions) {
    if (q.linkedTo.type === 'unclear') assert.ok(r.items.find((i) => i.id === q.linkedTo.itemId && i.status === 'unclear'));
    else assert.ok(r.baseline.find((b) => b.key === q.linkedTo.key && b.status === 'missing'));
  }
});

test('brief says "To be confirmed" for anything unresolved', async () => {
  const r = await run('Build a modern website quickly.');
  assert.equal(r.brief.sections.find((s) => s.key === 'budget').value, 'To be confirmed');
});

test('Hinglish vague words are flagged', async () => {
  const r = await run('Mujhe ek simple sa website chahiye jaldi');
  const quotes = r.items.filter((i) => i.status === 'unclear').map((i) => i.quote.toLowerCase());
  assert.ok(quotes.includes('jaldi'));
  assert.ok(quotes.includes('simple sa'));
});

test('highlight offsets always point at the quoted text', async () => {
  const r = await run('We need a \u201Cmodern\u201D web   app and a contact form by next friday.');
  for (const i of r.items) assert.equal(r.source.slice(i.start, i.end), i.quote);
});

test('model failure falls back to rules and says so', async () => {
  const { makeExtractor } = await import('../src/extractors/index.js');
  const extract = makeExtractor({ groqKey: 'bad', groqModel: 'm', geminiKey: 'bad', geminiModel: 'm', timeoutMs: 300 });
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('network down'); };
  try {
    const r = await run('Build a modern website quickly.', extract);
    assert.equal(r.meta.mode, 'fallback');
    assert.match(r.warnings.join(' '), /groq unavailable/);
    assert.match(r.warnings.join(' '), /gemini unavailable/);
    assert.ok(r.items.length > 0);
  } finally { globalThis.fetch = origFetch; }
});
