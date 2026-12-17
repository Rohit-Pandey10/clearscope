import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/analyze.js';
import { fallbackExtract } from '../src/extractors/fallback.js';
import { validateQuestions } from '../src/extractors/prompt.js';
import { QUESTION_BANK, finalizeQuestions } from '../src/lib/questions.js';

const rules = async (text) => ({
  items: fallbackExtract(text),
  questions: [],
  mode: 'fallback',
  provider: 'rules',
  model: null,
  warnings: [],
});

function assertEveryQuestionHasLiteralSubstring(source, questions) {
  assert.ok(questions.length > 0, 'expected at least one question');
  for (const q of questions) {
    assert.equal(typeof q.verbatimQuote, 'string', `missing verbatimQuote on ${q.id}`);
    assert.ok(q.verbatimQuote.trim().length > 0, `empty verbatimQuote on ${q.id}`);
    assert.ok(
      source.includes(q.verbatimQuote),
      `verbatimQuote "${q.verbatimQuote}" is not a literal substring of "${source}"`
    );
    if (q.secondaryQuote) {
      assert.ok(
        source.includes(q.secondaryQuote),
        `secondaryQuote "${q.secondaryQuote}" is not a literal substring of "${source}"`
      );
    }
    assert.ok(['scope', 'timeline', 'content', 'acceptance', 'budget'].includes(q.baselineArea));
    assert.ok(['blocking', 'nice_to_know'].includes(q.priority));
    assert.equal(q.text, q.questionText);
  }
}

test('question bank has 4-6 templates for all 5 baseline areas', () => {
  for (const area of ['scope', 'timeline', 'content', 'acceptance', 'budget']) {
    assert.ok(Array.isArray(QUESTION_BANK[area]), `missing bank for ${area}`);
    assert.ok(
      QUESTION_BANK[area].length >= 4 && QUESTION_BANK[area].length <= 6,
      `expected 4-6 templates for ${area}, got ${QUESTION_BANK[area].length}`
    );
  }
});

test('every returned verbatimQuote is a literal substring of input across all 5 detectors', async () => {
  const inputs = [
    'Build a fast, modern, scalable website with some pages and a few forms.',
    'We need login, checkout, blog, etc. and more features and so on.',
    'The team and stakeholders want users to sign in easily.',
    'Launch our store soon, ideally ASAP or by end of month.',
    'Build an online store for my bakery.',
  ];

  for (const input of inputs) {
    const res = await analyze(input, { extract: rules });
    assertEveryQuestionHasLiteralSubstring(res.source, res.questions);
    assert.ok(res.questions.length <= 12);

    // Blocking questions always come before nice_to_know
    const firstNice = res.questions.findIndex((q) => q.priority === 'nice_to_know');
    if (firstNice !== -1) {
      for (let i = firstNice; i < res.questions.length; i++) {
        assert.equal(res.questions[i].priority, 'nice_to_know');
      }
    }
  }
});

test('detects etc./and more, unnamed people, relative dates, unquantified words, and missing numbers', async () => {
  const rEtc = await analyze('Build a website with blog, contact form, etc.', { extract: rules });
  assert.ok(rEtc.questions.some((q) => q.verbatimQuote === 'etc.'));

  const rMore = await analyze('Build a website with pricing, FAQ, and more.', { extract: rules });
  assert.ok(rMore.questions.some((q) => q.verbatimQuote === 'and more'));

  const rSoOn = await analyze('Build a website with gallery, reviews, and so on.', { extract: rules });
  assert.ok(rSoOn.questions.some((q) => q.verbatimQuote === 'and so on'));

  const rPeople = await analyze('Build a portal for users that the team can approve.', { extract: rules });
  assert.ok(rPeople.questions.some((q) => q.verbatimQuote.toLowerCase() === 'the team'));
  assert.ok(rPeople.questions.some((q) => q.verbatimQuote.toLowerCase() === 'users'));

  const rStakeholders = await analyze('Build a dashboard for stakeholders to review monthly.', { extract: rules });
  assert.ok(rStakeholders.questions.some((q) => q.verbatimQuote.toLowerCase() === 'stakeholders'));

  const rEndOfMonth = await analyze('We want this website live by end of month.', { extract: rules });
  assert.ok(rEndOfMonth.questions.some((q) => q.verbatimQuote.toLowerCase() === 'by end of month'));

  const rAsap = await analyze('We want this website live ASAP.', { extract: rules });
  assert.ok(rAsap.questions.some((q) => q.verbatimQuote === 'ASAP'));

  const rSoon = await analyze('We want this website live soon.', { extract: rules });
  assert.ok(rSoon.questions.some((q) => q.verbatimQuote === 'soon'));

  const rScale = await analyze('Create a scalable, simple website with a few pages.', { extract: rules });
  assert.ok(rScale.questions.some((q) => q.verbatimQuote === 'scalable'));
  assert.ok(rScale.questions.some((q) => q.verbatimQuote === 'a few'));
});

test('detects contradictions and quotes both conflicting verbatim spans', async () => {
  const text = 'We need a full e-commerce marketplace with admin panel, booking, and payments ASAP.';
  const res = await analyze(text, { extract: rules });
  assertEveryQuestionHasLiteralSubstring(res.source, res.questions);

  const contradiction = res.questions.find((q) => Boolean(q.secondaryQuote));
  assert.ok(contradiction, 'expected a contradiction question');
  assert.equal(contradiction.priority, 'blocking');
  assert.ok(contradiction.questionText.includes(contradiction.verbatimQuote));
  assert.ok(contradiction.questionText.includes(contradiction.secondaryQuote));
});

test('LLM questions: keeps 2-3 verified questions per vague span and drops paraphrased verbatimQuotes', async () => {
  const text = 'Build a modern trading website quickly.';
  const mockLlm = async () => ({
    mode: 'llm',
    provider: 'groq',
    model: 'test-model',
    warnings: [],
    items: [
      { label: 'Vague style', category: 'style', baseline: 'none', status: 'unclear', quote: 'modern' },
      { label: 'Deliverable', category: 'deliverable', baseline: 'scope', status: 'confirmed', quote: 'website' },
      { label: 'Vague timeline', category: 'date', baseline: 'timeline', status: 'unclear', quote: 'quickly' },
    ],
    questions: validateQuestions({
      questions: [
        {
          baselineArea: 'scope',
          verbatimQuote: 'modern',
          questionText: 'For "modern", which 2 trading sites have the clean layout you want?',
          priority: 'blocking',
        },
        {
          baselineArea: 'content',
          verbatimQuote: 'modern',
          questionText: 'When you say "modern", do you already have dark-mode charts or brand colors ready?',
          priority: 'nice_to_know',
        },
        {
          baselineArea: 'timeline',
          verbatimQuote: 'as fast as possible', // NOT a literal substring -> MUST BE DROPPED
          questionText: 'Should be dropped because quote was paraphrased.',
          priority: 'blocking',
        },
        {
          baselineArea: 'budget',
          verbatimQuote: '', // Empty quote -> MUST BE DROPPED
          questionText: 'Should be dropped because quote is empty.',
          priority: 'blocking',
        },
      ],
    }),
  });

  const res = await analyze(text, { extract: mockLlm });
  assertEveryQuestionHasLiteralSubstring(res.source, res.questions);
  assert.ok(res.questions.some((q) => q.questionText.includes('trading sites')));
  assert.ok(res.questions.some((q) => q.questionText.includes('dark-mode charts')));
  assert.ok(!res.questions.some((q) => q.questionText.includes('Should be dropped')));
  assert.ok(res.warnings.some((w) => /lacked a verbatim quote/i.test(w)));
});

test('finalizeQuestions rejects questions without literal verbatimQuote, dedupes near-duplicates, sorts blocking-first, and caps at 12', () => {
  const source = 'Build a modern scalable website soon with some pages.';
  const raw = [
    { baselineArea: 'scope', verbatimQuote: '', questionText: 'No quote — must drop', priority: 'blocking', linkedTo: { type: 'missing', key: 'scope' } },
    { baselineArea: 'scope', verbatimQuote: 'paraphrased quote', questionText: 'Bad quote — must drop', priority: 'blocking', linkedTo: { type: 'missing', key: 'scope' } },
    { baselineArea: 'scope', verbatimQuote: 'modern', questionText: 'Nice to know style detail for modern look?', priority: 'nice_to_know', linkedTo: { type: 'unclear', itemId: 'i1' } },
    { baselineArea: 'timeline', verbatimQuote: 'soon', questionText: 'You mentioned "soon" — what exact date do you want this live by?', priority: 'blocking', linkedTo: { type: 'unclear', itemId: 'i2' } },
    { baselineArea: 'timeline', verbatimQuote: 'soon', questionText: 'You mentioned "soon" — what exact target date do you want this live by?', priority: 'blocking', linkedTo: { type: 'unclear', itemId: 'i2' } },
  ];

  const out = finalizeQuestions(raw, source, { cap: 12 });
  assert.equal(out.length, 2);
  assert.equal(out[0].priority, 'blocking');
  assert.equal(out[1].priority, 'nice_to_know');
  for (const q of out) {
    assert.ok(source.includes(q.verbatimQuote));
  }
});
