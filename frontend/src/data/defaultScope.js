import { isNonAnswer } from '../lib/answerCheck.js';

export const INITIAL_TITLE = 'Modern website request';

export const INITIAL_BRIEF = 'Build a modern website quickly.';

// Exact baseline structure matching backend/fixtures/modern-website.json
export const INITIAL_ANALYSIS_RESULT = {
  version: 1,
  source: INITIAL_BRIEF,
  items: [
    {
      id: 'i1',
      label: 'Vague wording: modern',
      category: 'style',
      baseline: 'none',
      status: 'unclear',
      quote: 'modern',
      start: 8,
      end: 14,
      reason: '"modern" has no concrete definition yet.',
      vague: { term: 'modern', kind: 'style' },
    },
    {
      id: 'i2',
      label: 'Deliverable: website',
      category: 'deliverable',
      baseline: 'scope',
      status: 'confirmed',
      quote: 'website',
      start: 15,
      end: 22,
      reason: null,
      vague: null,
    },
    {
      id: 'i3',
      label: 'Vague wording: quickly',
      category: 'date',
      baseline: 'timeline',
      status: 'unclear',
      quote: 'quickly',
      start: 23,
      end: 30,
      reason: '"quickly" has no concrete definition yet.',
      vague: { term: 'quickly', kind: 'timeline' },
    },
  ],
  baseline: [
    { key: 'scope', label: 'Deliverable scope (pages / features)', status: 'covered', itemIds: ['i2'] },
    { key: 'timeline', label: 'Timeline / deadline', status: 'unclear', itemIds: ['i3'] },
    { key: 'content', label: 'Content & asset ownership', status: 'missing', itemIds: [] },
    { key: 'acceptance', label: 'Definition of done', status: 'missing', itemIds: [] },
    { key: 'budget', label: 'Budget & constraints', status: 'missing', itemIds: [] },
  ],
  questions: [
    {
      id: 'q1',
      text: 'You mentioned “quickly” — what exact target date does the website need to be live by, and what is driving that date?',
      priority: 1,
      linkedTo: { type: 'unclear', itemId: 'i3' },
    },
    {
      id: 'q2',
      text: 'For the website, who will write the copy and provide images, logo, and branding assets?',
      priority: 2,
      linkedTo: { type: 'missing', key: 'content' },
    },
    {
      id: 'q3',
      text: 'How will we both confirm the website is finished and accepted (for example, number of revision rounds and who signs off)?',
      priority: 3,
      linkedTo: { type: 'missing', key: 'acceptance' },
    },
    {
      id: 'q4',
      text: 'To make “modern” concrete for the website, could you share 2–3 websites or designs you like and what works well in each?',
      priority: 4,
      linkedTo: { type: 'unclear', itemId: 'i1' },
    },
    {
      id: 'q5',
      text: 'What budget range and technical constraints (platform, hosting, or integrations) should I plan around for the website?',
      priority: 5,
      linkedTo: { type: 'missing', key: 'budget' },
    },
  ],
  brief: {
    sections: [
      { key: 'scope', label: 'Deliverable scope (pages / features)', status: 'covered', value: 'website', itemIds: ['i2'] },
      { key: 'timeline', label: 'Timeline / deadline', status: 'unclear', value: 'To be confirmed', itemIds: [] },
      { key: 'content', label: 'Content & asset ownership', status: 'missing', value: 'To be confirmed', itemIds: [] },
      { key: 'acceptance', label: 'Definition of done', status: 'missing', value: 'To be confirmed', itemIds: [] },
      { key: 'budget', label: 'Budget & constraints', status: 'missing', value: 'To be confirmed', itemIds: [] },
    ],
    otherConfirmed: [],
  },
  checklist: [
    { id: 'c-i2', text: 'Deliverable: website', kind: 'deliverable', itemId: 'i2' },
    { id: 'c-timeline', text: 'Resolve with client: Timeline / deadline', kind: 'open', key: 'timeline' },
    { id: 'c-content', text: 'Resolve with client: Content & asset ownership', kind: 'open', key: 'content' },
    { id: 'c-acceptance', text: 'Resolve with client: Definition of done', kind: 'open', key: 'acceptance' },
    { id: 'c-budget', text: 'Resolve with client: Budget & constraints', kind: 'open', key: 'budget' },
  ],
  rejected: [],
  warnings: [],
  meta: { mode: 'sample', provider: 'sample', model: null, ms: 0, sourceChars: INITIAL_BRIEF.length },
};

const BASELINE_TITLES = {
  scope: 'Deliverable scope',
  timeline: 'Timeline & deadline',
  content: 'Content & assets',
  acceptance: 'Definition of done',
  budget: 'Budget & constraints',
};

const VAGUE_KIND_TITLES = {
  style: 'Style & visual direction',
  timeline: 'Timeline & deadline',
  budget: 'Budget & constraints',
  audience: 'Target audience',
  goal: 'Goals & success criteria',
  scope: 'Deliverable scope',
  feature: 'Feature details',
  quality: 'Quality expectations',
};

export function resolveQuestionTitle(q, items = []) {
  const key = q.linkedTo?.key;
  if (key && BASELINE_TITLES[key]) return BASELINE_TITLES[key];

  const linkedItem = q.linkedTo?.itemId
    ? items.find((i) => i.id === q.linkedTo.itemId)
    : null;

  if (linkedItem?.baseline && BASELINE_TITLES[linkedItem.baseline]) {
    return BASELINE_TITLES[linkedItem.baseline];
  }
  const kind = linkedItem?.vague?.kind || linkedItem?.category;
  if (kind && VAGUE_KIND_TITLES[kind]) {
    return VAGUE_KIND_TITLES[kind];
  }
  if (linkedItem?.vague?.term) {
    return `Clarify “${linkedItem.vague.term}”`;
  }
  return 'Requirement details';
}

export function deriveTitleFromBrief(text) {
  const cleaned = String(text || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Untitled request';
  if (cleaned.length <= 48) return cleaned;
  return `${cleaned.slice(0, 45).trimEnd()}...`;
}

export function mapAnalysisToWorkspace(result) {
  if (!result) {
    return {
      mappedQuestions: [],
      mappedGaps: [],
      mappedRecs: [],
      checklistTasks: [],
      briefValues: {},
    };
  }

  const items = result.items || [];
  const mappedQuestions = (result.questions || []).map((q, idx) => {
    const title = resolveQuestionTitle(q, items);
    const linkedItem = q.linkedTo?.itemId ? items.find((i) => i.id === q.linkedTo.itemId) : null;
    const baselineKey = q.linkedTo?.key || (linkedItem?.baseline !== 'none' ? linkedItem?.baseline : null);
    return {
      id: q.id || `q-${idx + 1}`,
      title,
      prompt: q.text,
      kind: 'text',
      status: 'pending',
      answer: '',
      draftAnswer: '',
      category: title,
      baselineKey,
      linkedTo: q.linkedTo,
    };
  });

  const mappedGaps = (result.baseline || []).map((b) => {
    const isCovered = b.status === 'covered';
    const isUnclear = b.status === 'unclear';
    return {
      id: `gap-${b.key}`,
      key: b.key,
      title: b.label,
      group: b.group || 'universal',
      risk: b.risk ?? 2,
      question: b.question || null,
      baselineStatus: b.status, // 'covered' | 'unclear' | 'missing' | 'partial'
      originalBaselineStatus: b.status,
      status: isCovered ? 'resolved' : 'open',
      description: isCovered
        ? `Confirmed from the client message (${b.itemIds?.length || 1} verified ${
            (b.itemIds?.length || 1) === 1 ? 'quote' : 'quotes'
          }).`
        : isUnclear
          ? 'Mentioned with vague wording in the message and needs a concrete decision.'
          : 'Not mentioned in the client message yet.',
      actionLabel: isUnclear ? 'Clarify & mark covered' : 'Mark as covered',
      resolvedText: `${b.label} confirmed in the brief.`,
      recommendation: `Confirm ${b.label.toLowerCase()} with the client`,
    };
  });

  const openGaps = mappedGaps.filter((g) => g.status !== 'resolved');
  const mappedRecs = openGaps.map((g, idx) => ({
    id: `rec-${idx + 1}`,
    gapId: g.id,
    text: g.recommendation,
    statusLabel: g.baselineStatus === 'unclear' ? 'Unclear' : 'Missing',
    applied: false,
  }));

  const checklistTasks = (result.checklist || [])
    .map((c, idx) => {
      const text = String(c?.text ?? c?.title ?? '').trim();
      return {
        id: c.id || `task-${idx + 1}`,
        text,
        done: c.kind !== 'open',
        kind: c.kind === 'open' ? 'Needs answer' : 'Confirmed',
      };
    })
    .filter((c) => c.text.length > 0);

  const briefValues = {};
  for (const s of result.brief?.sections || []) {
    briefValues[s.key] = s.value || 'To be confirmed';
  }

  return {
    mappedQuestions,
    mappedGaps,
    mappedRecs,
    checklistTasks,
    briefValues,
  };
}

export const SPEC_SECTIONS = [
  { id: 'sec-1', title: 'Section 1', label: 'Original Request' },
  { id: 'sec-2', title: 'Section 2', label: 'Confirmed Scope (Client-Stated Only)' },
  { id: 'sec-3', title: 'Section 3', label: 'Open Blockers (Do Not Assume)' },
  { id: 'sec-4', title: 'Section 4', label: 'Unclear Wording' },
  { id: 'sec-5', title: 'Section 5', label: 'Checklist' },
];

export function computeReadiness(gaps = []) {
  if (!Array.isArray(gaps) || gaps.length === 0) return null;
  const total = gaps.length;
  const confirmed = gaps.filter((g) => g.status === 'resolved' || g.baselineStatus === 'covered').length;
  const partial = gaps.filter((g) => g.status !== 'resolved' && g.baselineStatus === 'partial').length;
  const unresolved = Math.max(0, total - confirmed - partial);
  const ready = total > 0 && confirmed === total;
  const statusLabel = ready ? 'READY TO BUILD' : 'NOT READY';
  const banner = ready
    ? `SCOPE STATUS: READY TO BUILD (${confirmed}/${total} Confirmed)`
    : `SCOPE STATUS: NOT READY (${confirmed}/${total} Confirmed · ${partial} Partial · ${unresolved} Unresolved)`;
  return { total, confirmed, partial, unresolved, ready, statusLabel, banner };
}

export function buildMarkdownSpec({
  title = '',
  brief = '',
  questions = [],
  gaps = [],
  analysisResult,
  briefValues = {},
  checklist = [],
}) {
  if (!analysisResult) return '';

  const sections = analysisResult.brief?.sections || [];
  const items = analysisResult.items || [];
  const readiness = computeReadiness(gaps);
  const sourceText = String(analysisResult.source || brief || '').trim();

  const confirmedLines = [];
  const blockerLines = [];

  for (const s of sections) {
    const gapMatch = gaps.find((g) => g.key === s.key);
    const baselineMatch = (analysisResult.baseline || []).find((b) => b.key === s.key);
    const effectiveStatus = gapMatch?.baselineStatus || baselineMatch?.status || s.status;
    const val = String(briefValues[s.key] ?? s.value ?? '').trim();
    const hasConcreteVal =
      Boolean(val) && val.toLowerCase() !== 'to be confirmed' && !isNonAnswer(val);
    const linkedQuestion = questions.find((q) => q.baselineKey === s.key);

    const isConfirmed =
      hasConcreteVal &&
      (gapMatch?.status === 'resolved' ||
        effectiveStatus === 'covered' ||
        linkedQuestion?.status === 'resolved');

    if (isConfirmed) {
      let sourceNote = '';
      if (linkedQuestion?.status === 'resolved' && linkedQuestion.answer) {
        const qIdx = questions.indexOf(linkedQuestion) + 1;
        sourceNote = ` *(Source: Q${qIdx} — "${linkedQuestion.answer}")*`;
      } else if (s.itemIds?.length) {
        const quotes = s.itemIds
          .map((id) => items.find((i) => i.id === id)?.quote)
          .filter(Boolean);
        if (quotes.length) {
          sourceNote = ` *(Source: Original Request — "${quotes.join('", "')}")*`;
        }
      } else if (val !== s.value) {
        sourceNote = ' *(Source: Confirmed in Brief)*';
      }
      confirmedLines.push(`- **${s.label}:** ${val}${sourceNote}`);
    } else if (linkedQuestion?.status === 'partial' || effectiveStatus === 'partial') {
      const reason = linkedQuestion?.verification?.reason || 'Partially answered — missing required details.';
      blockerLines.push(
        `- **${s.label}:** Partial — ${reason}${linkedQuestion?.answer ? ` *(Client responded: "${linkedQuestion.answer}")*` : ''}`
      );
    } else if (linkedQuestion?.status === 'unresolved') {
      const reason = linkedQuestion.verification?.reason || 'Client response did not establish concrete criteria.';
      blockerLines.push(
        `- **${s.label}:** Unresolved — ${reason} *(Client responded: "${linkedQuestion.answer}")*`
      );
    } else if (effectiveStatus === 'unclear') {
      const uncQuotes = items
        .filter((i) => i.baseline === s.key && i.status === 'unclear')
        .map((i) => `"${i.quote}"`)
        .join(', ');
      blockerLines.push(
        `- **${s.label}:** Unclear${uncQuotes ? ` *(Client wrote: ${uncQuotes} — needs concrete definition)*` : ' *(Needs concrete definition)*'}`
      );
    } else {
      blockerLines.push(`- **${s.label}:** Missing — Not stated by client`);
    }
  }

  for (const extra of analysisResult.brief?.otherConfirmed || []) {
    if (extra?.text) {
      confirmedLines.push(`- **Additional requirement:** ${extra.text} *(Source: Original Request — "${extra.text}")*`);
    }
  }

  // Surface non-baseline questions (e.g. style/audience) that were answered or flagged
  for (const q of questions) {
    if (q.baselineKey) continue;
    const qIdx = questions.indexOf(q) + 1;
    if (q.status === 'resolved' && q.answer && !isNonAnswer(q.answer)) {
      confirmedLines.push(`- **${q.title}:** ${q.answer} *(Source: Q${qIdx} — "${q.answer}")*`);
    } else if (q.status === 'unresolved' && q.answer) {
      blockerLines.push(
        `- **${q.title}:** Unresolved — ${q.verification?.reason || 'Subjective response.'} *(Client responded: "${q.answer}")*`
      );
    } else if (q.status === 'partial' && q.answer) {
      blockerLines.push(
        `- **${q.title}:** Partial — ${q.verification?.reason || 'Missing details.'} *(Client responded: "${q.answer}")*`
      );
    }
  }

  const confirmedBlock = confirmedLines.length
    ? confirmedLines.join('\n')
    : '- None confirmed yet — do not assume requirements.';
  const blockerBlock = blockerLines.length
    ? blockerLines.join('\n')
    : readiness?.ready
      ? '- None — all 5 baseline areas confirmed.'
      : '- Open baseline areas still require confirmation.';

  const unclearItems = items.filter((i) => i.status === 'unclear');
  const unclearLines = unclearItems.length
    ? unclearItems.map((i) => `- “${i.quote}”: ${i.reason ?? 'Needs a concrete definition'}`)
    : ['- None'];

  const validChecklist = (checklist || [])
    .map((c) => ({ ...c, text: String(c?.text ?? c?.title ?? '').trim() }))
    .filter((c) => c.text.length > 0);
  const checklistLines = validChecklist.length
    ? validChecklist.map((c) => `- [${c.done ? 'x' : ' '}] ${c.text}`)
    : ['- [ ] No checklist items yet'];

  const quoteLines = sourceText
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n');

  return `# Project Brief: ${title || deriveTitleFromBrief(sourceText)}

## 1. Original Request
${quoteLines}

${readiness ? `**${readiness.banner}**\n\n` : ''}## 2. Confirmed Scope (Client-Stated Only)
${confirmedBlock}

## 3. Open Blockers (Not Yet Confirmed — Do Not Assume)
${blockerBlock}

## 4. Unclear Wording
${unclearLines.join('\n')}

## 5. Checklist
${checklistLines.join('\n')}
`;
}

const initialMapped = mapAnalysisToWorkspace(INITIAL_ANALYSIS_RESULT);
export const INITIAL_QUESTIONS = initialMapped.mappedQuestions;
export const INITIAL_GAPS = initialMapped.mappedGaps;
export const INITIAL_RECOMMENDATIONS = initialMapped.mappedRecs;
export const INITIAL_CHECKLIST = initialMapped.checklistTasks;
export const INITIAL_BRIEF_VALUES = initialMapped.briefValues;
