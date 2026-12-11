import { sanitizeInput } from './lib/sanitize.js';
import { makeVerifier } from './lib/verifier.js';
import { BASELINE, guardFor } from './lib/baseline.js';
import { vagueTermIn } from './lib/lexicon.js';
import { normalizeWithMap } from './lib/normalize.js';
import { buildQuestionContext, questionForMissing, questionForUnclear } from './lib/questions.js';

const VERSION = 1;

export async function analyze(rawText, { extract }) {
  const t0 = Date.now();
  const source = sanitizeInput(rawText);
  const ex = await extract(source);
  const verify = makeVerifier(source);

  // 1) Deterministic quote verification. Failures are removed (and their slot falls back to Missing).
  const rejected = [];
  const seen = new Set();
  let verified = [];
  for (const it of ex.items) {
    const v = verify(it.quote);
    if (!v.ok) { rejected.push({ label: it.label, quote: it.quote, reason: v.reason }); continue; }
    const key = `${v.start}:${v.end}`;
    if (seen.has(key)) continue;
    seen.add(key);
    verified.push({ ...it, quote: v.quote, start: v.start, end: v.end });
  }

  // 2) Deterministic guards: a "confirmed" item must be concrete and non-vague.
  verified = verified.map((it) => {
    let { status } = it; let reason = null;
    const vague = vagueTermIn(it.quote);
    if (status === 'confirmed' && vague) { status = 'unclear'; reason = `"${vague.term}" is subjective wording.`; }
    if (status === 'confirmed') {
      const g = guardFor(it.baseline, it.quote);
      if (!g.ok) { status = 'unclear'; reason = g.reason; }
    }
    if (status === 'unclear' && !reason) reason = vague ? `"${vague.term}" has no concrete definition yet.` : 'Needs a concrete value from the client.';
    return { ...it, status, reason, vague: vague ? { term: vague.term, kind: vague.kind } : null };
  });
  verified.sort((a, b) => a.start - b.start);
  const items = verified.map((it, i) => ({ id: `i${i + 1}`, ...it }));

  // 3) Baseline gap check (fixed list, no model).
  const baseline = BASELINE.map((b) => {
    const conf = items.filter((i) => i.baseline === b.key && i.status === 'confirmed');
    const unc = items.filter((i) => i.baseline === b.key && i.status === 'unclear');
    const status = conf.length ? 'covered' : unc.length ? 'unclear' : 'missing';
    return { key: b.key, label: b.label, status, itemIds: [...conf, ...unc].map((i) => i.id) };
  });

  // 4) Questions: each one is linked to a verified unclear quote or missing baseline field.
  // Prefer validated LLM-tailored questions for the exact prompt, falling back to context-aware builders.
  const norm = (s) => normalizeWithMap(s).text.trim();
  const llmQuestions = Array.isArray(ex.questions) ? ex.questions : [];
  const ctx = buildQuestionContext(source, items);
  const draft = [];

  for (const b of baseline) {
    if (b.status === 'missing') {
      const def = BASELINE.find((x) => x.key === b.key);
      const llmMatch = llmQuestions.find((q) => q.targetType === 'missing' && q.key === b.key);
      const text = llmMatch?.text || questionForMissing(b.key, ctx);
      draft.push({ text, priority: def.priority, linkedTo: { type: 'missing', key: b.key } });
    }
  }
  for (const it of items.filter((i) => i.status === 'unclear')) {
    const def = BASELINE.find((x) => x.key === it.baseline);
    const itNorm = norm(it.quote);
    const llmMatch = llmQuestions.find(
      (q) => q.targetType === 'unclear' && q.quote && norm(q.quote) === itNorm
    );
    const text = llmMatch?.text || questionForUnclear(it, ctx);
    draft.push({ text, priority: def ? def.priority - 0.5 : 4.5, linkedTo: { type: 'unclear', itemId: it.id } });
  }
  const textsSeen = new Set();
  const questions = draft.sort((a, b) => a.priority - b.priority)
    .filter((q) => (textsSeen.has(q.text) ? false : textsSeen.add(q.text)))
    .slice(0, 12).map((q, i) => ({ id: `q${i + 1}`, text: q.text, priority: i + 1, linkedTo: q.linkedTo }));

  // 5) Draft brief + checklist from CONFIRMED facts only.
  const brief = {
    sections: baseline.map((b) => {
      const conf = items.filter((i) => i.baseline === b.key && i.status === 'confirmed');
      return { key: b.key, label: b.label, status: b.status,
        value: conf.length ? conf.map((i) => i.quote).join('; ') : 'To be confirmed', itemIds: conf.map((i) => i.id) };
    }),
    otherConfirmed: items.filter((i) => i.status === 'confirmed' && i.baseline === 'none').map((i) => ({ itemId: i.id, text: i.quote })),
  };
  const checklist = [
    ...items.filter((i) => i.status === 'confirmed' && (['scope', 'content', 'acceptance'].includes(i.baseline) || i.category === 'deliverable'))
      .map((i) => ({ id: `c-${i.id}`, text: i.label, kind: 'deliverable', itemId: i.id })),
    ...baseline.filter((b) => b.status !== 'covered').map((b) => ({ id: `c-${b.key}`, text: `Resolve with client: ${b.label}`, kind: 'open', key: b.key })),
  ];

  const warnings = [...ex.warnings];
  if (rejected.length) warnings.push(`${rejected.length} model quote(s) could not be found in the message and were removed.`);

  return {
    version: VERSION, source, items, baseline, questions, brief, checklist, rejected, warnings,
    meta: { mode: ex.mode, provider: ex.provider, model: ex.model, ms: Date.now() - t0, sourceChars: source.length },
  };
}
