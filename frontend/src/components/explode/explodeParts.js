import { analyzeLandingLocally, mapApiResultToLanding } from '../../lib/landingAnalyzer.js';
import { verifyAnswer } from '../../lib/answerCheck.js';
import { MAX_TOTAL_PARTS } from './explodeConfig.js';

const BASELINE_META = {
  scope: {
    code: '01',
    missingReason: 'No deliverables or feature list specified',
    vagueReason: 'Deliverables mentioned without clear feature boundaries',
    clearReason: 'Core deliverables and features specified',
    question: 'Which exact pages, screens, or core features must be included in v1?',
    chips: ['Landing + contact form', 'Multi-page + CMS', 'Web app + user login'],
  },
  timeline: {
    code: '02',
    missingReason: 'No target launch date or deadline specified',
    vagueReason: 'Urgency mentioned without a specific date',
    clearReason: 'Target launch date or timeframe confirmed',
    question: 'What exact target date does this need to launch by, and is it a hard deadline?',
    chips: ['Oct 15, 2026', 'Within 2 weeks', 'End of this month'],
  },
  content: {
    code: '03',
    missingReason: 'Unclear who provides copy, photos, and brand assets',
    vagueReason: 'Assets mentioned without clear ownership',
    clearReason: 'Content and asset ownership confirmed',
    question: 'Who is providing the copy, photos, logo, and brand assets — and are they ready?',
    chips: ['Client provides all', 'Need copy & stock assets', 'Logo ready, need copy'],
  },
  acceptance: {
    code: '04',
    missingReason: 'No sign-off criteria or revision limit defined',
    vagueReason: 'Approval process not clearly defined',
    clearReason: 'Sign-off and revision terms confirmed',
    question: 'How many revision rounds are included and who gives final sign-off?',
    chips: ['2 revision rounds · founder sign-off', '1 round · staging approval', '2 rounds · weekly sign-off'],
  },
  budget: {
    code: '05',
    missingReason: 'No budget range or limit specified',
    vagueReason: 'Cost mentioned without a specific range',
    clearReason: 'Budget range specified',
    question: 'What is the target budget range and does it cover hosting or third-party tools?',
    chips: ['Rs 15,000–25,000', '$1,500–$3,000', '$3,000–$5,000'],
  },
};

function categoryChips(category) {
  switch (category) {
    case 'TIMELINE':
      return ['Oct 15, 2026', 'Within 2 weeks', 'End of month'];
    case 'AESTHETIC':
      return ['linear.app', 'stripe.com', 'vercel.com'];
    case 'BUDGET':
      return ['Rs 15,000–25,000', '$1,500–$3,000', '$3,000–$5,000'];
    case 'CONTENT':
      return ['Client provides all', 'Need copy & photos', 'Client logo + stock'];
    default:
      return ['Landing + contact form', 'Multi-page + CMS', 'Interactive web app'];
  }
}

function vagueReasonFor(category, word) {
  switch (category) {
    case 'TIMELINE':
      return `No specific date given for “${word}”`;
    case 'AESTHETIC':
      return `Subjective style — no visual references for “${word}”`;
    case 'BUDGET':
      return `No budget ceiling stated for “${word}”`;
    case 'CONTENT':
      return 'Asset source and readiness not specified';
    default:
      return `Feature boundaries undefined for “${word}”`;
  }
}

function clearReasonFor(category) {
  switch (category) {
    case 'DELIVERABLE':
      return 'Deliverable clearly specified';
    case 'TIMELINE':
      return 'Specific date or timeframe provided';
    case 'BUDGET':
      return 'Budget amount specified';
    case 'CONTENT':
      return 'Asset or media requirement specified';
    default:
      return 'Specific feature or requirement stated';
  }
}

function baseVaguenessScore(kind, category) {
  if (kind === 'clear') return 0.1;
  switch (category) {
    case 'TIMELINE':
      return 0.9;
    case 'BUDGET':
      return 0.85;
    case 'AESTHETIC':
      return 0.8;
    case 'SCOPE':
      return 0.8;
    case 'CONTENT':
      return 0.75;
    default:
      return 0.7;
  }
}

function fallbackQuestionForWord(word, category) {
  if (category === 'TIMELINE') {
    return `You mentioned “${word}”. What exact launch date are you targeting?`;
  }
  if (category === 'AESTHETIC') {
    return `To make “${word}” concrete, share 2–3 reference sites or styles you like.`;
  }
  if (category === 'BUDGET') {
    return `What is your concrete budget range for “${word}”?`;
  }
  if (category === 'CONTENT') {
    return `Who is providing the copy, photos, and assets for “${word}”?`;
  }
  return `Which exact pages or features should “${word}” include?`;
}

function parseCategoryFromBadge(badge) {
  const parts = String(badge || '').split('·');
  return (parts[1] || 'SCOPE').trim().toUpperCase();
}

/**
 * Builds the full live Exploded Prompt model from raw client text + user answers.
 * 100% reuses ClearScope's existing landingAnalyzer (local + optional API merge).
 */
export function buildExplodedModel({
  rawText,
  rawApiData = null,
  wordAnswers = {},
  baselineAnswers = {},
}) {
  const cleanText = (rawText || '').trim();
  const effectiveText = cleanText || 'website';

  const analysis =
    rawApiData && rawApiData.source === effectiveText
      ? mapApiResultToLanding(effectiveText, rawApiData, wordAnswers)
      : analyzeLandingLocally(effectiveText, wordAnswers);

  // Map questions by spanId and vagueId for instant lookup
  const questionBySpan = new Map();
  for (const q of analysis.questions) {
    if (q.spanId) questionBySpan.set(q.spanId, q);
  }

  // Cap word parts so total parts (word + 5 baseline) <= MAX_TOTAL_PARTS (12), keeping vague words first
  const maxWordParts = Math.max(1, MAX_TOTAL_PARTS - analysis.baseline.length);
  const rawClassifications = [...analysis.classifications];

  const prioritizedWords = [...rawClassifications]
    .sort((a, b) => {
      const aScore = a.kind === 'vague' ? 0 : 1;
      const bScore = b.kind === 'vague' ? 0 : 1;
      return aScore - bScore;
    })
    .slice(0, maxWordParts);

  // Restore original reading order using index in classifications
  const originalOrderMap = new Map(rawClassifications.map((c, idx) => [c.spanId || c.id, idx]));
  prioritizedWords.sort(
    (a, b) =>
      (originalOrderMap.get(a.spanId || a.id) ?? 0) -
      (originalOrderMap.get(b.spanId || b.id) ?? 0)
  );

  // Build word parts
  const wordParts = prioritizedWords.map((item, idx) => {
    const category = parseCategoryFromBadge(item.badge);
    const linkedQ = questionBySpan.get(item.spanId) || null;
    const answerKey = item.vagueId || item.id;
    const answerText = (wordAnswers[answerKey] || '').trim();
    const effectiveBaselineKey =
      linkedQ?.baseline && linkedQ.baseline !== 'none'
        ? linkedQ.baseline
        : item.baseline && item.baseline !== 'none'
          ? item.baseline
          : category === 'TIMELINE'
            ? 'timeline'
            : category === 'BUDGET'
              ? 'budget'
              : category === 'CONTENT'
                ? 'content'
                : category === 'SCOPE' || category === 'DELIVERABLE'
                  ? 'scope'
                  : null;
    const verification = answerText
      ? verifyAnswer({ answerText, baselineKey: effectiveBaselineKey })
      : null;
    const isAnswered = Boolean(answerText) && verification?.status === 'resolved';
    const originallyVague = item.kind === 'vague';
    const status = originallyVague && !isAnswered ? 'VAGUE' : 'CLEAR';
    const vagueness = isAnswered
      ? 0.0
      : baseVaguenessScore(originallyVague ? 'vague' : 'clear', category);
    const num = String(idx + 1).padStart(2, '0');
    const code = num;

    return {
      id: `part-wrd-${idx}`,
      answerKey,
      code,
      tag: category,
      kind: 'word',
      readingIndex: idx,
      label: item.word,
      category,
      status, // 'VAGUE' | 'CLEAR'
      originallyVague,
      answered: isAnswered,
      answer: answerText,
      verification,
      vagueness,
      baselineKey: effectiveBaselineKey,
      reason: isAnswered
        ? `Clarified: ${answerText}`
        : originallyVague
          ? vagueReasonFor(category, item.word)
          : clearReasonFor(category),
      question:
        linkedQ?.question ||
        (originallyVague
          ? fallbackQuestionForWord(item.word, category)
          : `Any extra detail or constraints to note for “${item.word}”?`),
      chips:
        linkedQ?.chips?.length >= 2
          ? linkedQ.chips.map((c) => c.label).slice(0, 3)
          : categoryChips(category),
    };
  });

  // Build 5 baseline parts (live status combines analysis.baseline + verified wordAnswers + verified baselineAnswers)
  const baselineParts = analysis.baseline.map((b, idx) => {
    const meta = BASELINE_META[b.key] || BASELINE_META.scope;
    const answerText = (baselineAnswers[b.key] || '').trim();
    const verification = answerText
      ? verifyAnswer({ answerText, baselineKey: b.key })
      : null;
    const isAnswered = Boolean(answerText) && verification?.status === 'resolved';

    // Also check if a vague word mapped to this baseline was verified as answered
    const linkedWordAnswered = wordParts.some(
      (w) => w.baselineKey === b.key && w.answered
    );

    const statusUpper =
      isAnswered || linkedWordAnswered || b.status === 'Clear'
        ? 'CLEAR'
        : b.status === 'Vague' || verification?.status === 'partial'
          ? 'VAGUE'
          : 'MISSING';

    const vagueness = statusUpper === 'CLEAR' ? 0.0 : statusUpper === 'VAGUE' ? 0.6 : 1.0;
    const code = meta.code || `0${idx + 1}`;

    return {
      id: `part-base-${b.key}`,
      answerKey: b.key,
      code,
      tag: b.key.toUpperCase(),
      kind: 'baseline',
      readingIndex: 100 + idx,
      label: b.label,
      category: b.key.toUpperCase(),
      status: statusUpper, // 'CLEAR' | 'VAGUE' | 'MISSING'
      originallyVague: b.status !== 'Clear',
      answered: isAnswered || linkedWordAnswered,
      answer: answerText,
      verification,
      vagueness,
      baselineKey: b.key,
      reason: isAnswered
        ? `Confirmed: ${answerText}`
        : statusUpper === 'CLEAR'
          ? meta.clearReason
          : statusUpper === 'VAGUE'
            ? meta.vagueReason
            : meta.missingReason,
      question: meta.question,
      chips: meta.chips,
    };
  });

  // Never repeat a baseline card when an extracted word card already represents that exact baseline area
  // (e.g., "quickly" already covers Timeline; "website" already covers Scope; "Rs 15000" already covers Budget).
  const coveredBaselineKeys = new Set(
    wordParts
      .map((w) => w.baselineKey)
      .filter((key) => Boolean(key) && key !== 'none')
  );
  const visibleBaselineParts = baselineParts.filter(
    (b) => !coveredBaselineKeys.has(b.baselineKey)
  );

  const parts = [...wordParts, ...visibleBaselineParts];

  // Live HUD counters
  const tokenCount = analysis.tokens.filter((t) => t.isWord).length;
  const wordVagueCount = wordParts.filter((p) => p.status === 'VAGUE').length;
  const wordClearCount = wordParts.filter((p) => p.status === 'CLEAR').length;
  const baseClearCount = baselineParts.filter((p) => p.status === 'CLEAR').length;
  const baseMissingCount = visibleBaselineParts.filter((p) => p.status === 'MISSING').length;
  const totalVagueCount = parts.filter((p) => p.status === 'VAGUE').length;
  const totalClearCount = parts.filter((p) => p.status === 'CLEAR').length;

  // Dynamic clarity score (0..100): weighted blend of baseline clarity (65%) + word resolution (35%)
  // so answering ANY vague word or missing baseline immediately moves the vertical gauge.
  const baseRatio = baselineParts.length ? baseClearCount / baselineParts.length : 0;
  const wordRatio = wordParts.length ? wordClearCount / wordParts.length : 1;
  const clarityScore = Math.round((baseRatio * 0.65 + wordRatio * 0.35) * 100);

  // Build dynamic Project Brief (Original Request, Clarified Answers, Baseline Statuses, Open Questions)
  const clarifiedAnswers = [
    ...wordParts
      .filter((w) => w.answered)
      .map((w) => ({
        id: w.id,
        source: `“${w.label}” (${w.category})`,
        answer: w.answer,
      })),
    ...baselineParts
      .filter((b) => b.answered && Boolean(b.answer))
      .map((b) => ({
        id: b.id,
        source: `${b.label} (Baseline)`,
        answer: b.answer,
      })),
  ];

  const openQuestions = [
    ...wordParts
      .filter((w) => w.status === 'VAGUE')
      .map((w) => ({
        id: w.id,
        tag: w.code,
        topic: `“${w.label}” · ${w.category}`,
        question: w.question,
      })),
    ...baselineParts
      .filter((b) => b.status === 'MISSING')
      .map((b) => ({
        id: b.id,
        tag: b.code,
        topic: `${b.label} · MISSING`,
        question: b.question,
      })),
  ];

  const markdownLines = [
    '# Project Brief — ClearScope',
    '',
    `**Clarity Score:** ${clarityScore}% (${baseClearCount}/${baselineParts.length} baseline areas clear · ${totalVagueCount} vague · ${baseMissingCount} missing)`,
    '',
    '## 1. Original Request',
    `> "${analysis.text}"`,
    '',
    '## 2. Clarified Answers',
    ...(clarifiedAnswers.length
      ? clarifiedAnswers.map((a) => `- **${a.source}:** ${a.answer}`)
      : ['- No clarifications recorded yet.']),
    '',
    '## 3. Baseline Statuses',
    ...baselineParts.map(
      (b) => `- **${b.label}** [${b.status}]: ${b.answer || b.reason}`
    ),
    '',
    `## 4. Open Questions (${openQuestions.length})`,
    ...(openQuestions.length
      ? openQuestions.map((q, i) => `${i + 1}. **${q.topic}:** ${q.question}`)
      : ['- All detected ambiguities and baseline gaps are resolved.']),
    '',
    '---',
    '*Generated from ClearScope Exploded Prompt HUD.*',
  ];

  return {
    text: analysis.text,
    analysis,
    wordParts,
    baselineParts,
    parts,
    counts: {
      tokens: tokenCount,
      objects: parts.length,
      vague: totalVagueCount,
      clear: totalClearCount,
      missing: baseMissingCount,
      wordVague: wordVagueCount,
      wordClear: wordClearCount,
      baseClear: baseClearCount,
    },
    clarityScore,
    brief: {
      originalRequest: analysis.text,
      clarifiedAnswers,
      baselineStatuses: baselineParts.map((b) => ({
        id: b.id,
        code: b.code,
        label: b.label,
        status: b.status,
        detail: b.answer || b.reason,
      })),
      openQuestions,
      markdown: markdownLines.join('\n'),
    },
  };
}

