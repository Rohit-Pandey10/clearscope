import { sanitizeInput } from './lib/sanitize.js';
import { makeVerifier } from './lib/verifier.js';
import { guardFor } from './lib/baseline.js';
import { getSlotsForTypes, normalizeProjectTypes } from './lib/slots.js';
import { getCachedDetection } from './lib/detectProjectType.js';
import {
  buildFallbackCustomSlots,
  sanitizeCustomProjectType,
  validateCustomSlotsOutput,
} from './lib/suggestCustomSlots.js';
import { vagueTermIn } from './lib/lexicon.js';
import { normalizeWithMap } from './lib/normalize.js';
import {
  buildQuestionContext,
  detectContradictions,
  detectMissingNumberQuestions,
  finalizeQuestions,
  pickAnchorQuote,
  questionsForMissing,
  questionsForUnclear,
} from './lib/questions.js';

const VERSION = 1;

export async function analyze(
  rawText,
  { extract, detect = null, suggestCustomSlots = null, projectTypes, customProjectType = '' } = {}
) {
  const t0 = Date.now();
  const source = sanitizeInput(rawText);
  const cleanCustomType = sanitizeCustomProjectType(customProjectType);

  // 0) Server-side AI project-type detection with in-memory cache.
  // When the user clicks a chip (explicit projectTypes array), never re-run detection —
  // reuse any cached detection result and only re-run extraction for the chosen slot set.
  const hasExplicitTypes = Array.isArray(projectTypes);
  let projectTypeDetection;
  if (hasExplicitTypes) {
    const cached = typeof detect === 'function'
      ? await detect(source, { cacheOnly: true }).catch(() => null)
      : getCachedDetection(source);
    projectTypeDetection = cached && Array.isArray(cached.types)
      ? cached
      : { types: [], confidence: 'none' };
  } else if (typeof detect === 'function') {
    const rawDetect = await detect(source).catch(() => null);
    projectTypeDetection =
      rawDetect && Array.isArray(rawDetect.types)
        ? { types: normalizeProjectTypes(rawDetect.types).slice(0, 2), confidence: rawDetect.confidence || (rawDetect.types.length ? 'medium' : 'none') }
        : { types: [], confidence: 'none' };
  } else {
    projectTypeDetection = { types: [], confidence: 'none' };
  }

  const selectedTypes = hasExplicitTypes
    ? normalizeProjectTypes(projectTypes)
    : projectTypeDetection.types;

  // 0b) If user added a custom project type, ask LLM (with deterministic fallback) to suggest tailored slots
  let customSlots = [];
  if (cleanCustomType) {
    const rawSuggested =
      typeof suggestCustomSlots === 'function'
        ? await suggestCustomSlots(source, cleanCustomType).catch(() => null)
        : null;
    const validated = Array.isArray(rawSuggested) && rawSuggested.length
      ? validateCustomSlotsOutput({ slots: rawSuggested }, cleanCustomType)
      : [];
    customSlots = validated.length ? validated : buildFallbackCustomSlots(cleanCustomType);
  }

  const baseActiveSlots = getSlotsForTypes(selectedTypes);
  const activeSlots = [...baseActiveSlots, ...customSlots];
  const activeSlotMap = new Map(activeSlots.map((s) => [s.id, s]));

  const ex = await extract(source, {
    slots: activeSlots,
    projectTypes: selectedTypes,
    customProjectType: cleanCustomType || undefined,
  });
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
    const baseline = activeSlotMap.has(it.baseline) ? it.baseline : 'none';
    verified.push({ ...it, baseline, quote: v.quote, start: v.start, end: v.end });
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

  // 3) Dynamic slot gap check (universal + selected project-type slots, no model decides what is missing).
  const baseline = activeSlots.map((slot) => {
    const conf = items.filter((i) => i.baseline === slot.id && i.status === 'confirmed');
    const unc = items.filter((i) => i.baseline === slot.id && i.status === 'unclear');
    const status = conf.length ? 'covered' : unc.length ? 'unclear' : 'missing';
    return {
      id: slot.id,
      key: slot.id,
      label: slot.label,
      shortLabel: slot.shortLabel || slot.label,
      question: slot.question,
      group: slot.group,
      ...(slot.groupHeading ? { groupHeading: slot.groupHeading } : {}),
      ...(Array.isArray(slot.chips) && slot.group === 'custom' ? { chips: slot.chips } : {}),
      risk: slot.risk,
      status,
      itemIds: [...conf, ...unc].map((i) => i.id),
    };
  });

  // 4) Questions: 2-3 distinct questions per vague span + missing baseline/number detectors + contradictions.
  // Every single question MUST reference a literal substring of `source` as `verbatimQuote`.
  const norm = (s) => normalizeWithMap(s).text.trim();
  const llmQuestions = Array.isArray(ex.questions) ? ex.questions : [];
  const ctx = buildQuestionContext(source, items);
  const anchorQuote = pickAnchorQuote(source, items);
  const draft = [];
  const droppedLlmQuestions = [];

  const unclearItems = items.filter((i) => i.status === 'unclear');
  const missingKeys = new Set(baseline.filter((b) => b.status === 'missing').map((b) => b.key));

  // 4a) Validate & ingest LLM-authored questions (strict literal substring check on verbatimQuote)
  const llmCountByUnclearId = new Map();
  const llmCountByMissingKey = new Map();

  for (const q of llmQuestions) {
    const questionText = q.questionText || q.text;
    if (!questionText) continue;

    // Strict literal substring rejection for new-format LLM questions
    if (q.strictQuote) {
      if (!q.verbatimQuote || !source.includes(q.verbatimQuote)) {
        droppedLlmQuestions.push({ quote: q.verbatimQuote, reason: 'not_literal_substring' });
        continue;
      }
    }

    if (q.targetType === 'missing') {
      const key = q.key || q.baselineArea;
      if (!missingKeys.has(key)) continue;
      const vq = q.verbatimQuote && source.includes(q.verbatimQuote) ? q.verbatimQuote : anchorQuote;
      if (!vq || !source.includes(vq)) {
        droppedLlmQuestions.push({ quote: q.verbatimQuote, reason: 'missing_literal_anchor' });
        continue;
      }
      draft.push({
        baselineArea: key,
        verbatimQuote: vq,
        questionText,
        priority: q.priority || 'blocking',
        linkedTo: { type: 'missing', key },
        tier: 2,
      });
      llmCountByMissingKey.set(key, (llmCountByMissingKey.get(key) || 0) + 1);
      continue;
    }

    // Unclear or contradiction LLM question: resolve matching unclear item
    const qQuote = q.verbatimQuote || q.quote || '';
    if (!qQuote) {
      droppedLlmQuestions.push({ quote: qQuote, reason: 'empty_quote' });
      continue;
    }

    let literalQuote = source.includes(qQuote) ? qQuote : null;
    if (!literalQuote && !q.strictQuote) {
      const verifiedQ = verify(qQuote);
      if (verifiedQ.ok && source.includes(verifiedQ.quote)) {
        literalQuote = verifiedQ.quote;
      }
    }
    if (!literalQuote) {
      droppedLlmQuestions.push({ quote: qQuote, reason: 'not_literal_substring' });
      continue;
    }

    const qNorm = norm(literalQuote);
    const matchedItem =
      unclearItems.find((it) => norm(it.quote) === qNorm) ||
      unclearItems.find((it) => norm(it.quote).includes(qNorm) || qNorm.includes(norm(it.quote)));

    if (!matchedItem) {
      // Unlinked quote not in unclear items -> ignore unless it matches a missing baseline area
      if (q.strictQuote && missingKeys.has(q.baselineArea)) {
        draft.push({
          baselineArea: q.baselineArea,
          verbatimQuote: literalQuote,
          questionText,
          priority: q.priority || 'blocking',
          linkedTo: { type: 'missing', key: q.baselineArea },
          tier: 2,
        });
        llmCountByMissingKey.set(q.baselineArea, (llmCountByMissingKey.get(q.baselineArea) || 0) + 1);
      } else {
        droppedLlmQuestions.push({ quote: literalQuote, reason: 'unmatched_target' });
      }
      continue;
    }

    const area = q.baselineArea || (matchedItem.baseline !== 'none' ? matchedItem.baseline : 'scope');
    draft.push({
      baselineArea: area,
      verbatimQuote: literalQuote,
      questionText,
      priority: q.priority || 'blocking',
      linkedTo: { type: 'unclear', itemId: matchedItem.id },
      tier: q.targetType === 'contradiction' ? 0 : 1,
    });
    llmCountByUnclearId.set(matchedItem.id, (llmCountByUnclearId.get(matchedItem.id) || 0) + 1);
  }

  // 4b) Contradiction detector (two conflicting verified quotes -> blocking question quoting both)
  draft.push(...detectContradictions(source, items, ctx));

  // 4c) Unclear spans: ensure 2-3 distinct questions per vague span (topping up with deterministic templates)
  for (const it of unclearItems) {
    const existingCount = llmCountByUnclearId.get(it.id) || 0;
    const fallbackQs = questionsForUnclear(it, ctx, source);
    if (existingCount === 0) {
      draft.push(...fallbackQs);
    } else if (existingCount < 2 && fallbackQs.length > 1) {
      draft.push(fallbackQs[1]);
    }
  }

  // 4d) Missing-number supplement (e.g., page/screen count on unquantified websites/apps)
  draft.push(...detectMissingNumberQuestions(source, items, ctx));

  // 4e) Missing baseline areas: anchor each to an exact literal substring of `source`
  for (const b of baseline) {
    if (b.status === 'missing' && (llmCountByMissingKey.get(b.key) || 0) === 0) {
      if (b.group === 'universal') {
        draft.push(
          ...questionsForMissing(b.key, anchorQuote, ctx, source).map((q) => ({
            ...q,
            slotId: b.id,
            group: b.group,
            risk: b.risk,
          }))
        );
      } else if (anchorQuote && source.includes(anchorQuote)) {
        const slot = activeSlotMap.get(b.key);
        draft.push({
          baselineArea: slot?.baselineArea || 'scope',
          slotId: b.id,
          group: b.group,
          risk: b.risk,
          verbatimQuote: anchorQuote,
          questionText: b.question,
          priority: b.risk >= 3 ? 'blocking' : 'nice_to_know',
          linkedTo: { type: 'missing', key: b.key },
          tier: 2.5,
        });
      }
    }
  }

  // 4f) Finalize: strict literal substring enforcement, near-duplicate removal, blocking-first sort, cap 12
  const questions = finalizeQuestions(draft, source, { cap: 12 });

  // 5) Draft brief + checklist from CONFIRMED facts only.
  const brief = {
    sections: baseline.map((b) => {
      const conf = items.filter((i) => i.baseline === b.key && i.status === 'confirmed');
      return {
        id: b.id,
        key: b.key,
        label: b.label,
        question: b.question,
        group: b.group,
        risk: b.risk,
        status: b.status,
        value: conf.length ? conf.map((i) => i.quote).join('; ') : 'To be confirmed',
        itemIds: conf.map((i) => i.id),
      };
    }),
    otherConfirmed: items
      .filter((i) => i.status === 'confirmed' && i.baseline === 'none')
      .map((i) => ({ itemId: i.id, text: i.quote })),
  };
  const checklist = [
    ...items
      .filter(
        (i) =>
          i.status === 'confirmed' &&
          (['scope', 'content', 'acceptance'].includes(i.baseline) || i.category === 'deliverable')
      )
      .map((i) => ({ id: `c-${i.id}`, text: i.label, kind: 'deliverable', itemId: i.id })),
    ...baseline
      .filter((b) => b.status !== 'covered')
      .map((b) => ({
        id: `c-${b.key}`,
        text: `Resolve with client: ${b.label}`,
        kind: 'open',
        key: b.key,
        group: b.group,
        risk: b.risk,
      })),
  ];

  const warnings = [...ex.warnings];
  if (rejected.length) warnings.push(`${rejected.length} model quote(s) could not be found in the message and were removed.`);
  if (droppedLlmQuestions.length) {
    warnings.push(`${droppedLlmQuestions.length} model question(s) lacked a verbatim quote from the message and were removed.`);
  }

  return {
    version: VERSION,
    source,
    detectedTypes: projectTypeDetection.types,
    selectedTypes,
    customProjectType: cleanCustomType || null,
    customSlots,
    projectTypeDetection,
    items,
    baseline,
    questions,
    brief,
    checklist,
    rejected,
    warnings,
    meta: {
      mode: ex.mode,
      provider: ex.provider,
      model: ex.model,
      ms: Date.now() - t0,
      sourceChars: source.length,
    },
  };
}
