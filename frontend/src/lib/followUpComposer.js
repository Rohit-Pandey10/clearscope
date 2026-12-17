import { PROJECT_TYPE_LABELS } from './slots.js';

export const FOLLOW_UP_CHANNELS = [
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'slack', label: 'Slack' },
  { id: 'email', label: 'Email' },
];

const UNIVERSAL_ORDER = new Map([
  ['scope', 1],
  ['timeline', 2],
  ['budget', 3],
  ['content', 4],
  ['acceptance', 5],
]);

/**
 * Collects and ranks ONLY unresolved / still-vague / partial questions from the live model.
 * Never invents scope, dates, prices, or deliverables.
 */
export function rankUnresolvedQuestions(model) {
  if (!model || !model.brief) return [];

  const openQuestions = Array.isArray(model.brief.openQuestions) ? model.brief.openQuestions : [];
  const wordParts = Array.isArray(model.wordParts) ? model.wordParts : [];
  const baselineParts = Array.isArray(model.baselineParts) ? model.baselineParts : [];

  const wordById = new Map(wordParts.map((w) => [w.id, w]));
  const baseById = new Map(baselineParts.map((b) => [b.id, b]));
  const coveredBaselineKeys = new Set();

  const ranked = openQuestions.map((q, idx) => {
    const wordPart = wordById.get(q.id);
    const basePart = baseById.get(q.id);
    const baselineKey = wordPart?.baselineKey || basePart?.slotId || basePart?.answerKey || null;
    if (baselineKey && baselineKey !== 'none') coveredBaselineKeys.add(baselineKey);

    const group = q.group || basePart?.group || 'universal';
    const isUniversal = group === 'universal';
    const risk =
      typeof q.risk === 'number'
        ? q.risk
        : typeof basePart?.risk === 'number'
          ? basePart.risk
          : isUniversal
            ? 1
            : 2;

    const uOrder = baselineKey ? UNIVERSAL_ORDER.get(baselineKey) ?? 6 : 0;

    return {
      id: q.id,
      topic: q.topic || basePart?.label || wordPart?.label || 'Scope detail',
      question: q.question,
      group,
      risk,
      isWord: Boolean(wordPart),
      sortPriority: (isUniversal ? 0 : 100) + risk * 10 + uOrder,
      originalIndex: idx,
    };
  });

  // Also include any VAGUE (e.g. partial) baseline slots not already represented by a vague word question
  for (const b of baselineParts) {
    if (b.status !== 'VAGUE') continue;
    const key = b.slotId || b.answerKey;
    if (coveredBaselineKeys.has(key)) continue;
    coveredBaselineKeys.add(key);

    const missingParts = Array.isArray(b.verification?.missingParts) ? b.verification.missingParts : [];
    const confirmedParts = Array.isArray(b.verification?.confirmedParts) ? b.verification.confirmedParts : [];
    const question =
      b.verification?.status === 'partial' && missingParts.length > 0
        ? `Thanks for confirming ${confirmedParts.join(', ')} — could you also confirm ${missingParts.join(' and ')}?`
        : b.question;

    const isUniversal = b.group === 'universal';
    const risk = typeof b.risk === 'number' ? b.risk : isUniversal ? 1 : 2;
    const uOrder = UNIVERSAL_ORDER.get(key) ?? 6;

    ranked.push({
      id: b.id,
      topic: `${b.label} · PARTIAL`,
      question,
      group: b.group || 'universal',
      risk,
      isWord: false,
      sortPriority: (isUniversal ? 0 : 100) + risk * 10 + uOrder,
      originalIndex: ranked.length,
    });
  }

  ranked.sort((a, b) => a.sortPriority - b.sortPriority || a.originalIndex - b.originalIndex);
  return ranked;
}

function summarizeProjectContext(model) {
  const types = Array.isArray(model?.selectedTypes) ? model.selectedTypes : [];
  if (!types.length) return 'your project';
  const labels = types.map((t) => PROJECT_TYPE_LABELS[t] || t);
  return `your ${labels.join(' + ')} project`;
}

/**
 * Generates a ready-to-send follow-up message for WhatsApp, Slack, or Email
 * containing ONLY unresolved ranked questions — zero assumed or invented scope.
 */
export function composeFollowUpMessage({
  model,
  channel = 'whatsapp',
  projectLabel = '',
} = {}) {
  const safeChannel = FOLLOW_UP_CHANNELS.some((c) => c.id === channel) ? channel : 'whatsapp';
  const questions = rankUnresolvedQuestions(model);
  const projectPhrase = projectLabel.trim() || summarizeProjectContext(model);
  const subject = `Quick questions to lock scope for ${projectPhrase}`;

  if (questions.length === 0) {
    const body =
      safeChannel === 'email'
        ? `Hi,\n\nAll scope requirements for ${projectPhrase} are confirmed — no open questions remain. We are ready to finalize the brief and proceed.\n\nBest,`
        : `All scope requirements for ${projectPhrase} are confirmed — no open questions remain. Ready to proceed!`;
    return {
      channel: safeChannel,
      subject,
      body,
      questionCount: 0,
      allResolved: true,
    };
  }

  if (safeChannel === 'whatsapp') {
    const lines = [
      `Hi! Thanks for sharing the details for ${projectPhrase}. Before I put together an accurate quote & timeline, could you clarify ${questions.length === 1 ? 'this quick point' : `these ${questions.length} quick points`}?`,
      '',
      ...questions.map((q, idx) => `${idx + 1}. *${q.topic}:* ${q.question}`),
      '',
      'Once these are confirmed, we can lock the brief and get started.',
    ];
    return {
      channel: 'whatsapp',
      subject,
      body: lines.join('\n'),
      questionCount: questions.length,
      allResolved: false,
    };
  }

  if (safeChannel === 'slack') {
    const lines = [
      `Hey! Quick follow-up on ${projectPhrase} so we don't make any assumptions before scoping:`,
      '',
      ...questions.map((q, idx) => `${idx + 1}. *${q.topic}* — ${q.question}`),
      '',
      'Let me know when you get a chance and we can lock the brief.',
    ];
    return {
      channel: 'slack',
      subject,
      body: lines.join('\n'),
      questionCount: questions.length,
      allResolved: false,
    };
  }

  // Email preset
  const lines = [
    'Hi,',
    '',
    `Thanks for reaching out about ${projectPhrase}. To make sure the quote and timeline are accurate without making assumptions, could you confirm the following ${questions.length === 1 ? 'detail' : `${questions.length} details`}?`,
    '',
    ...questions.map((q, idx) => `${idx + 1}. ${q.topic}: ${q.question}`),
    '',
    'Once these are confirmed, I will send over the finalized brief and next steps.',
    '',
    'Best,',
  ];
  return {
    channel: 'email',
    subject,
    body: lines.join('\n'),
    questionCount: questions.length,
    allResolved: false,
  };
}

export const MAX_MAILTO_LENGTH = 1800;

/**
 * Builds a mailto: href while guarding against OS/browser URL length limits (~1,800 chars).
 */
export function buildMailtoHref({
  subject = '',
  body = '',
  to = '',
  maxLength = MAX_MAILTO_LENGTH,
} = {}) {
  const safeTo = String(to || '').trim();
  const query = `subject=${encodeURIComponent(String(subject || ''))}&body=${encodeURIComponent(
    String(body || '')
  )}`;
  const href = `mailto:${safeTo}?${query}`;
  if (href.length > maxLength) {
    return {
      href: null,
      tooLong: true,
      length: href.length,
      reason: `Encoded email link is ${href.length} chars (limit ${maxLength}). Click "Copy follow-up" and paste into your email client.`,
    };
  }
  return {
    href,
    tooLong: false,
    length: href.length,
    reason: null,
  };
}
