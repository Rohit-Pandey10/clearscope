import { analyzeLandingLocally, mapApiResultToLanding } from '../../lib/landingAnalyzer.js';
import { verifyAnswer } from '../../lib/answerCheck.js';
import {
  getGroupHeading,
  getSlotById,
  normalizeProjectTypes,
  PROJECT_TYPE_LABELS,
} from '../../lib/slots.js';

const MAX_WORD_PARTS = 6;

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
    chips: ['In 30 days', 'Within 2 weeks', 'End of next month'],
  },
  content: {
    code: '03',
    missingReason: 'Unclear who provides copy, photos, and brand assets',
    vagueReason: 'Assets mentioned without clear ownership',
    clearReason: 'Content and asset ownership confirmed',
    question: 'Who is providing the copy, photos, logo, and brand assets — and are they ready?',
    chips: ['Client provides all', 'Need copy, stock photos & logo', 'Logo ready, need copy & photos'],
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
      return ['In 30 days', 'Within 2 weeks', 'End of next month'];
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

function sameTypeSet(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

/**
 * Builds the full live Exploded Prompt model from raw client text + user answers + project types.
 * 100% reuses ClearScope's existing landingAnalyzer (local + optional API merge).
 */
export function buildExplodedModel({
  rawText,
  rawApiData = null,
  wordAnswers = {},
  baselineAnswers = {},
  selectedTypes = null,
  customProjectType = '',
  customSlots = null,
  citations = {},
  replies = [],
  clarityDiff = null,
}) {
  const cleanText = (rawText || '').trim();
  const effectiveText = cleanText || 'website';
  const cleanCustomType = String(customProjectType || '').trim();

  const apiMatchesText = Boolean(rawApiData && rawApiData.source === effectiveText);
  const projectTypeDetection =
    apiMatchesText && rawApiData.projectTypeDetection
      ? rawApiData.projectTypeDetection
      : apiMatchesText && Array.isArray(rawApiData.detectedTypes)
        ? {
            types: normalizeProjectTypes(rawApiData.detectedTypes),
            confidence: rawApiData.detectedTypes.length ? 'medium' : 'none',
          }
        : { types: [], confidence: 'none' };

  const effectiveTypes = Array.isArray(selectedTypes)
    ? normalizeProjectTypes(selectedTypes)
    : Array.isArray(rawApiData?.selectedTypes)
      ? normalizeProjectTypes(rawApiData.selectedTypes)
      : projectTypeDetection.types;

  const apiCustomType =
    apiMatchesText && typeof rawApiData?.customProjectType === 'string'
      ? rawApiData.customProjectType.trim()
      : '';
  const apiCustomMatches = apiCustomType === cleanCustomType;

  const apiTypesMatch =
    rawApiData &&
    rawApiData.source === effectiveText &&
    apiCustomMatches &&
    (Array.isArray(rawApiData.selectedTypes)
      ? sameTypeSet(normalizeProjectTypes(rawApiData.selectedTypes), effectiveTypes)
      : effectiveTypes.length === 0);

  const analyzerOptions = {
    projectTypes: effectiveTypes,
    customProjectType: cleanCustomType,
    customSlots: Array.isArray(customSlots) ? customSlots : undefined,
  };

  const analysis = apiTypesMatch
    ? mapApiResultToLanding(effectiveText, rawApiData, wordAnswers, analyzerOptions)
    : analyzeLandingLocally(effectiveText, wordAnswers, analyzerOptions);

  // Map questions by spanId and vagueId for instant lookup
  const questionBySpan = new Map();
  for (const q of analysis.questions) {
    if (q.spanId) questionBySpan.set(q.spanId, q);
  }

  // Cap word parts independently so adding project-type slots never starves extracted words
  const rawClassifications = [...analysis.classifications];

  const prioritizedWords = [...rawClassifications]
    .sort((a, b) => {
      const aScore = a.kind === 'vague' ? 0 : 1;
      const bScore = b.kind === 'vague' ? 0 : 1;
      return aScore - bScore;
    })
    .slice(0, MAX_WORD_PARTS);

  // Restore original reading order using index in classifications
  const originalOrderMap = new Map(rawClassifications.map((c, idx) => [c.spanId || c.id, idx]));
  prioritizedWords.sort(
    (a, b) =>
      (originalOrderMap.get(a.spanId || a.id) ?? 0) -
      (originalOrderMap.get(b.spanId || b.id) ?? 0)
  );

  const wordMeta = prioritizedWords.map((item, idx) => {
    const category = parseCategoryFromBadge(item.badge);
    const linkedQ = questionBySpan.get(item.spanId) || null;
    const answerKey = item.vagueId || item.id;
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
    return { item, idx, category, linkedQ, answerKey, effectiveBaselineKey };
  });

  const baselineWordCount = new Map();
  for (const meta of wordMeta) {
    if (!meta.effectiveBaselineKey) continue;
    baselineWordCount.set(
      meta.effectiveBaselineKey,
      (baselineWordCount.get(meta.effectiveBaselineKey) || 0) + 1
    );
  }

  // Build word parts
  const wordParts = wordMeta.map(({ item, idx, category, linkedQ, answerKey, effectiveBaselineKey }) => {
    const directAnswer = (wordAnswers[answerKey] || '').trim();
    const inheritedBaselineAnswer =
      !directAnswer &&
      effectiveBaselineKey &&
      baselineWordCount.get(effectiveBaselineKey) === 1
        ? (baselineAnswers[effectiveBaselineKey] || '').trim()
        : '';
    const answerText = directAnswer || inheritedBaselineAnswer;
    const inheritedFromBaseline = Boolean(!directAnswer && inheritedBaselineAnswer);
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
      inheritedFromBaseline,
      answer: answerText,
      citation:
        citations[`word:${answerKey}`] ||
        (inheritedFromBaseline && effectiveBaselineKey
          ? citations[`baseline:${effectiveBaselineKey}`]
          : null) ||
        null,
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

  // Build dynamic baseline parts (universal + selected project-type + custom LLM-suggested slots)
  const baselineParts = analysis.baseline.map((b, idx) => {
    const slotDef = getSlotById(b.key);
    const meta = BASELINE_META[b.key] || null;
    const group = b.group || slotDef?.group || 'universal';
    const groupHeading =
      group === 'custom'
        ? b.groupHeading || (cleanCustomType ? `${cleanCustomType} specific` : 'Custom specific')
        : getGroupHeading(group);
    const risk = b.risk ?? slotDef?.risk ?? 2;
    const answerText = (baselineAnswers[b.key] || '').trim();
    const verification = answerText
      ? verifyAnswer({ answerText, baselineKey: b.key })
      : null;
    const isAnswered = Boolean(answerText) && verification?.status === 'resolved';

    // Also check if a word mapped to this baseline was verified as answered
    const linkedWords = wordParts.filter(
      (w) => w.baselineKey === b.key && w.answered && !w.inheritedFromBaseline
    );
    const linkedWordAnswered = linkedWords.length > 0;
    const linkedWordAnswer = linkedWords
      .map((w) => w.answer)
      .filter(Boolean)
      .join('; ');
    const effectiveAnswer = isAnswered
      ? answerText
      : linkedWordAnswered
        ? linkedWordAnswer
        : '';

    const statusUpper =
      isAnswered || linkedWordAnswered || b.status === 'Clear'
        ? 'CLEAR'
        : b.status === 'Vague' || verification?.status === 'partial'
          ? 'VAGUE'
          : 'MISSING';

    const vagueness = statusUpper === 'CLEAR' ? 0.0 : statusUpper === 'VAGUE' ? 0.6 : 1.0;
    const code = meta?.code || String(idx + 1).padStart(2, '0');
    const shortTag =
      group === 'universal'
        ? b.key.toUpperCase()
        : group === 'custom'
          ? (cleanCustomType || 'CUSTOM').slice(0, 14).toUpperCase()
          : (PROJECT_TYPE_LABELS[group] || group).toUpperCase();

    return {
      id: `part-base-${b.key}`,
      slotId: b.key,
      answerKey: b.key,
      code,
      tag: shortTag,
      kind: 'baseline',
      group,
      groupHeading,
      risk,
      readingIndex: 100 + idx,
      label: b.label,
      fullLabel: b.fullLabel || slotDef?.label || b.label,
      category: group === 'universal' ? b.key.toUpperCase() : `${shortTag} · ${b.label.toUpperCase()}`,
      status: statusUpper, // 'CLEAR' | 'VAGUE' | 'MISSING'
      originallyVague: b.status !== 'Clear',
      answered: isAnswered || linkedWordAnswered,
      answer: answerText,
      effectiveAnswer,
      citation:
        citations[`baseline:${b.key}`] ||
        wordParts.find((w) => w.baselineKey === b.key && w.citation)?.citation ||
        null,
      confirmedQuote: b.confirmedQuote || null,
      verification,
      vagueness,
      baselineKey: b.key,
      reason: effectiveAnswer
        ? `Confirmed: ${effectiveAnswer}`
        : statusUpper === 'CLEAR'
          ? b.confirmedQuote
            ? `Stated: “${b.confirmedQuote}”`
            : meta?.clearReason || 'Confirmed from client message'
          : statusUpper === 'VAGUE'
            ? meta?.vagueReason || 'Mentioned vaguely — needs a concrete decision'
            : meta?.missingReason || 'To be confirmed — not mentioned in client message',
      question: meta?.question || b.question || slotDef?.question || `Could you confirm ${b.label.toLowerCase()}?`,
      chips: meta?.chips || (Array.isArray(b.chips) && b.chips.length ? b.chips : slotDef?.chips) || [],
    };
  });

  // Group all baseline slots under "Universal", "<Type> specific", and "<Custom> specific" headings
  const groupOrder = ['universal', ...effectiveTypes, ...(cleanCustomType ? ['custom'] : [])];
  const headingForGroup = (group) =>
    group === 'custom'
      ? `${cleanCustomType} specific`
      : getGroupHeading(group);

  const groupedBaseline = groupOrder
    .map((group) => ({
      group,
      heading: headingForGroup(group),
      slots: baselineParts.filter((p) => p.group === group),
    }))
    .filter((g) => g.slots.length > 0);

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

  const groupedVisibleBaseline = groupOrder
    .map((group) => ({
      group,
      heading: headingForGroup(group),
      slots: visibleBaselineParts.filter((p) => p.group === group),
    }))
    .filter((g) => g.slots.length > 0);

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
      .filter((w) => w.answered && !w.inheritedFromBaseline)
      .map((w) => ({
        id: w.id,
        source: `“${w.label}” (${w.category})`,
        answer: w.answer,
        ...(w.citation ? { citation: w.citation } : {}),
      })),
    ...baselineParts
      .filter((b) => b.answered && Boolean(b.answer))
      .map((b) => ({
        id: b.id,
        source: `${b.label} (${b.groupHeading})`,
        answer: b.answer,
        ...(b.citation ? { citation: b.citation } : {}),
      })),
  ];

  const openQuestions = [
    ...wordParts
      .filter((w) => w.status === 'VAGUE')
      .map((w) => ({
        id: w.id,
        tag: w.code,
        group: 'universal',
        topic: `“${w.label}” · ${w.category}`,
        question: w.question,
      })),
    ...baselineParts
      .filter((b) => b.status === 'MISSING')
      .map((b) => ({
        id: b.id,
        tag: b.code,
        group: b.group,
        risk: b.risk,
        topic: `${b.label} · ${b.group === 'universal' ? 'MISSING' : b.groupHeading.toUpperCase()}`,
        question: b.question,
      })),
  ];

  const baselineStatusEntries = baselineParts.map((b) => ({
    id: b.id,
    slotId: b.slotId,
    code: b.code,
    label: b.label,
    group: b.group,
    groupHeading: b.groupHeading,
    risk: b.risk,
    question: b.question,
    status: b.status,
    detail: b.effectiveAnswer || (b.status === 'CLEAR' ? (b.confirmedQuote || b.reason) : 'To be confirmed'),
    ...(b.citation ? { citation: b.citation } : {}),
  }));

  const groupedBaselineStatuses = groupOrder
    .map((group) => ({
      group,
      heading: headingForGroup(group),
      items: baselineStatusEntries.filter((b) => b.group === group),
    }))
    .filter((g) => g.items.length > 0);

  const markdownRequirementLines = [];
  for (const grp of groupedBaselineStatuses) {
    markdownRequirementLines.push(`### ${grp.heading}`);
    for (const b of grp.items) {
      const citeSuffix = b.citation ? ` *(${b.citation.sourceLabel})*` : '';
      markdownRequirementLines.push(`- **${b.label}** [${b.status}]: ${b.detail}${citeSuffix}`);
    }
    markdownRequirementLines.push('');
  }

  const detectedLabel = projectTypeDetection.types.length
    ? projectTypeDetection.types.map((t) => PROJECT_TYPE_LABELS[t] || t).join(', ')
    : 'Universal baseline only';

  const activeTypeLabels = [
    ...effectiveTypes.map((t) => PROJECT_TYPE_LABELS[t] || t),
    ...(cleanCustomType ? [cleanCustomType] : []),
  ];

  const markdownLines = [
    '# Project Brief — ClearScope',
    '',
    `**Clarity Score:** ${clarityScore}% (${baseClearCount}/${baselineParts.length} checklist items clear · ${totalVagueCount} vague · ${baseMissingCount} missing)`,
    `**Project Type:** ${activeTypeLabels.length ? activeTypeLabels.join(', ') : 'Universal'} (Detected: ${detectedLabel})`,
    '',
    '## 1. Original Request',
    `> "${analysis.text}"`,
    '',
    '## 2. Clarified Answers',
    ...(clarifiedAnswers.length
      ? clarifiedAnswers.map(
          (a) => `- **${a.source}:** ${a.answer}${a.citation ? ` *(${a.citation.sourceLabel})*` : ''}`
        )
      : ['- No clarifications recorded yet.']),
    '',
    '## 3. Project Requirements',
    ...markdownRequirementLines,
    `## 4. Open Questions (${openQuestions.length})`,
    ...(openQuestions.length
      ? openQuestions.map((q, i) => `${i + 1}. **${q.topic}:** ${q.question}`)
      : ['- All detected ambiguities and checklist gaps are resolved.']),
    '',
    '---',
    '*Generated from ClearScope Exploded Prompt HUD.*',
  ];

  return {
    text: analysis.text,
    analysis,
    detectedTypes: projectTypeDetection.types,
    selectedTypes: effectiveTypes,
    customProjectType: cleanCustomType,
    projectTypeDetection,
    wordParts,
    baselineParts,
    groupedBaseline,
    groupedVisibleBaseline,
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
    replies: Array.isArray(replies) ? replies : [],
    brief: {
      originalRequest: analysis.text,
      clarifiedAnswers,
      baselineStatuses: baselineStatusEntries,
      groupedBaselineStatuses,
      openQuestions,
      clarityDiff,
      markdown: markdownLines.join('\n'),
    },
  };
}

/**
 * Resolves live display strings for any exploded card (word or baseline),
 * preferring the user's updated/confirmed answer over the initial prompt quote or slot title.
 */
export function getPartDisplay(part) {
  if (!part) {
    return {
      title: '',
      fullTitle: '',
      subtitle: '',
      footerLabel: '',
      hasUpdatedValue: false,
      valueText: '',
    };
  }
  if (part.kind === 'word') {
    const hasAnswer = Boolean(part.answered && part.answer);
    const title = hasAnswer ? part.answer : `“${part.label}”`;
    return {
      title,
      fullTitle: title,
      subtitle: hasAnswer ? `Updated from “${part.label}” in brief` : part.reason,
      footerLabel: hasAnswer ? `From “${part.label}”` : 'From brief',
      hasUpdatedValue: hasAnswer,
      valueText: hasAnswer ? part.answer : part.label,
    };
  }
  const valueText =
    (part.answered && (part.effectiveAnswer || part.answer)) ||
    (part.status === 'CLEAR' ? part.confirmedQuote || '' : '');
  const hasValue = Boolean(valueText);
  return {
    title: hasValue ? valueText : part.label,
    fullTitle: part.fullLabel || part.label,
    subtitle: part.reason,
    footerLabel: hasValue ? part.label : part.groupHeading || 'Universal',
    hasUpdatedValue: Boolean(part.answered && (part.effectiveAnswer || part.answer)),
    valueText,
  };
}

