import { buildExplodedModel } from '../components/explode/explodeParts.js';

export const GUEST_HISTORY_STORAGE_KEY = 'clearscope_history_v1';
const MAX_HISTORY_ITEMS = 50;

export function makeId(prefix = 'idea') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function deriveIdeaTitle(promptText) {
  const cleaned = String(promptText || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Untitled idea';
  const firstSentence = cleaned.split(/[.!?\n]/)[0].trim() || cleaned;
  if (firstSentence.length <= 58) return firstSentence;
  return `${firstSentence.slice(0, 55).trimEnd()}...`;
}

export function getNextOpenPart(model) {
  if (!model || !Array.isArray(model.parts)) return null;
  // Prioritize vague words first, then remaining non-duplicated vague/missing baseline areas
  const vagueWord = model.parts.find((p) => p.kind === 'word' && p.status === 'VAGUE');
  if (vagueWord) return vagueWord;
  const vagueBase = model.parts.find((p) => p.kind === 'baseline' && p.status === 'VAGUE');
  if (vagueBase) return vagueBase;
  const missingBase = model.parts.find((p) => p.kind === 'baseline' && p.status === 'MISSING');
  return missingBase || null;
}

export function buildAnalysisSummaryText(model) {
  const { vague, clear, missing } = model.counts;
  const pieces = [];
  if (clear > 0) pieces.push(`${clear} ${clear === 1 ? 'detail is' : 'details are'} clear`);
  if (vague > 0) pieces.push(`${vague} ${vague === 1 ? 'is' : 'are'} vague`);
  if (missing > 0) pieces.push(`${missing} ${missing === 1 ? 'is' : 'are'} missing`);
  if (!pieces.length) {
    return 'All key details are clear.';
  }
  const joined =
    pieces.length === 1
      ? pieces[0]
      : `${pieces.slice(0, -1).join(', ')}, and ${pieces[pieces.length - 1]}`;
  return `${joined}.`;
}

function makeQuestionMessage(part, nowIso) {
  return {
    id: makeId('msg'),
    role: 'assistant',
    kind: 'question',
    text: part.question,
    meta: {
      partId: part.id,
      partKind: part.kind,
      answerKey: part.answerKey,
      label: part.label,
      category: part.category,
      chips: Array.isArray(part.chips) ? part.chips : [],
      reason: part.reason,
    },
    createdAt: nowIso,
  };
}

export function makeBriefMessage(model, nowIso) {
  return {
    id: makeId('msg'),
    role: 'assistant',
    kind: 'brief',
    text: `Here is your assembled Project Brief (${model.clarityScore}% clarity).`,
    meta: {
      clarityScore: model.clarityScore,
      originalRequest: model.brief.originalRequest,
      clarifiedAnswers: model.brief.clarifiedAnswers,
      baselineStatuses: model.brief.baselineStatuses,
      openQuestions: model.brief.openQuestions,
      markdown: model.brief.markdown,
    },
    createdAt: nowIso,
  };
}

/**
 * Creates a complete Idea History record with a structured initial chat thread
 * derived from the real ClearScope exploded prompt model.
 */
export function buildIdeaThread({
  id = null,
  promptText,
  rawApiData = null,
  wordAnswers = {},
  baselineAnswers = {},
  selectedTypes = null,
  detectedTypes = [],
  customProjectType = '',
  replies = [],
  citations = {},
  clarityDiff = null,
  now = new Date().toISOString(),
}) {
  const cleanPrompt = String(promptText || '').trim();
  if (!cleanPrompt) return null;

  const cleanCustomType = typeof customProjectType === 'string' ? customProjectType.trim() : '';

  const model = buildExplodedModel({
    rawText: cleanPrompt,
    rawApiData,
    wordAnswers,
    baselineAnswers,
    selectedTypes,
    customProjectType: cleanCustomType,
    citations,
    replies,
    clarityDiff,
  });

  const baseTime = Date.parse(now) || Date.now();
  const ts = (offsetMs) => new Date(baseTime + offsetMs).toISOString();

  const messages = [
    {
      id: makeId('msg'),
      role: 'user',
      kind: 'idea',
      text: cleanPrompt,
      meta: null,
      createdAt: ts(0),
    },
    {
      id: makeId('msg'),
      role: 'assistant',
      kind: 'analysis',
      text: buildAnalysisSummaryText(model),
      meta: {
        clarityScore: model.clarityScore,
        counts: {
          objects: model.counts.objects,
          vague: model.counts.vague,
          clear: model.counts.clear,
          missing: model.counts.missing,
        },
        vagueWords: model.wordParts
          .filter((w) => w.originallyVague)
          .map((w) => ({
            id: w.id,
            label: w.label,
            category: w.category,
            status: w.status,
            reason: w.reason,
          })),
        missingAreas: model.baselineParts
          .filter((b) => b.status === 'MISSING')
          .map((b) => ({
            id: b.id,
            label: b.label,
            status: b.status,
            reason: b.reason,
          })),
      },
      createdAt: ts(200),
    },
  ];

  // Replay any already-recorded answers as natural Q&A turns
  let step = 400;
  for (const part of model.parts) {
    if (!part.answer) continue;
    messages.push({
      id: makeId('msg'),
      role: 'assistant',
      kind: 'question',
      text: part.question,
      meta: {
        partId: part.id,
        partKind: part.kind,
        answerKey: part.answerKey,
        label: part.label,
        category: part.category,
        chips: part.chips,
        resolved: part.answered,
      },
      createdAt: ts(step),
    });
    step += 150;
    messages.push({
      id: makeId('msg'),
      role: 'user',
      kind: 'answer',
      text: part.answer,
      meta: {
        partId: part.id,
        label: part.label,
        category: part.category,
      },
      createdAt: ts(step),
    });
    step += 150;
  }

  const nextOpen = getNextOpenPart(model);
  if (nextOpen) {
    messages.push(makeQuestionMessage(nextOpen, ts(step)));
  } else {
    messages.push(makeBriefMessage(model, ts(step)));
  }

  const persistedSelectedTypes = Array.isArray(selectedTypes)
    ? selectedTypes
    : Array.isArray(model.selectedTypes) && model.selectedTypes.length > 0
      ? model.selectedTypes
      : null;
  const persistedDetectedTypes =
    Array.isArray(detectedTypes) && detectedTypes.length > 0
      ? detectedTypes
      : model.detectedTypes || [];

  return {
    id: id || makeId('idea'),
    title: deriveIdeaTitle(cleanPrompt),
    promptText: cleanPrompt,
    wordAnswers: { ...wordAnswers },
    baselineAnswers: { ...baselineAnswers },
    selectedTypes: persistedSelectedTypes,
    detectedTypes: persistedDetectedTypes,
    customProjectType: cleanCustomType,
    rawApiData: rawApiData && typeof rawApiData === 'object' ? rawApiData : null,
    replies: Array.isArray(replies) ? replies : [],
    citations: citations && typeof citations === 'object' ? citations : {},
    clarityDiff: clarityDiff && typeof clarityDiff === 'object' ? clarityDiff : null,
    clarityScore: model.clarityScore,
    counts: {
      objects: model.counts.objects,
      vague: model.counts.vague,
      clear: model.counts.clear,
      missing: model.counts.missing,
    },
    messages,
    createdAt: ts(0),
    updatedAt: ts(step),
  };
}

/**
 * Syncs an answer recorded in the Explode HUD into an existing Idea History record.
 */
export function syncExplodeAnswerToIdea(
  idea,
  {
    part,
    answerText,
    wordAnswers,
    baselineAnswers,
    selectedTypes = undefined,
    detectedTypes = undefined,
    customProjectType = undefined,
    replies = undefined,
    citations = undefined,
    clarityDiff = undefined,
    rawApiData = null,
    now = new Date().toISOString(),
  }
) {
  if (!idea || !part) return idea;
  const cleanAnswer = String(answerText || '').trim();
  const effectiveSelectedTypes =
    selectedTypes !== undefined ? selectedTypes : (Array.isArray(idea.selectedTypes) ? idea.selectedTypes : null);
  const effectiveDetectedTypes =
    detectedTypes !== undefined ? detectedTypes : (Array.isArray(idea.detectedTypes) ? idea.detectedTypes : []);
  const effectiveCustomType =
    customProjectType !== undefined ? String(customProjectType || '').trim() : (idea.customProjectType || '');
  const effectiveRawApi = rawApiData || idea.rawApiData || null;
  const effectiveReplies = replies !== undefined ? replies : (Array.isArray(idea.replies) ? idea.replies : []);
  const effectiveCitations = citations !== undefined ? citations : (idea.citations || {});
  const effectiveClarityDiff = clarityDiff !== undefined ? clarityDiff : (idea.clarityDiff || null);
  const nextModel = buildExplodedModel({
    rawText: idea.promptText,
    rawApiData: effectiveRawApi,
    wordAnswers,
    baselineAnswers,
    selectedTypes: effectiveSelectedTypes,
    customProjectType: effectiveCustomType,
    citations: effectiveCitations,
    replies: effectiveReplies,
    clarityDiff: effectiveClarityDiff,
  });
  const baseTime = Date.parse(now) || Date.now();
  const ts = (offsetMs) => new Date(baseTime + offsetMs).toISOString();
  const nextMessages = [...(Array.isArray(idea.messages) ? idea.messages : [])];

  if (cleanAnswer) {
    const updatedPart = nextModel.parts.find((p) => p.id === part.id) || part;
    const lastMsg = nextMessages[nextMessages.length - 1];
    const alreadyAsked = lastMsg?.kind === 'question' && lastMsg?.meta?.partId === part.id;
    if (!alreadyAsked) {
      nextMessages.push({
        id: makeId('msg'),
        role: 'assistant',
        kind: 'question',
        text: part.question,
        meta: {
          partId: part.id,
          partKind: part.kind,
          answerKey: part.answerKey,
          label: part.label,
          category: part.category,
          chips: part.chips,
          resolved: updatedPart.answered,
        },
        createdAt: ts(0),
      });
    }

    nextMessages.push({
      id: makeId('msg'),
      role: 'user',
      kind: 'answer',
      text: cleanAnswer,
      meta: {
        partId: part.id,
        label: part.label,
        category: part.category,
      },
      createdAt: ts(100),
    });

    if (updatedPart.answered) {
      nextMessages.push({
        id: makeId('msg'),
        role: 'assistant',
        kind: 'status',
        text: `Locked "${cleanAnswer}" for ${part.kind === 'word' ? `"${part.label}"` : part.label}. Clarity is now ${nextModel.clarityScore}%.`,
        meta: {
          status: 'resolved',
          clarityScore: nextModel.clarityScore,
        },
        createdAt: ts(200),
      });
    }
  }

  return {
    ...idea,
    wordAnswers: { ...wordAnswers },
    baselineAnswers: { ...baselineAnswers },
    selectedTypes: effectiveSelectedTypes,
    detectedTypes: effectiveDetectedTypes,
    customProjectType: effectiveCustomType,
    rawApiData: effectiveRawApi,
    replies: effectiveReplies,
    citations: effectiveCitations,
    clarityDiff: effectiveClarityDiff,
    clarityScore: nextModel.clarityScore,
    counts: {
      objects: nextModel.counts.objects,
      vague: nextModel.counts.vague,
      clear: nextModel.counts.clear,
      missing: nextModel.counts.missing,
    },
    messages: nextMessages.slice(-120),
    updatedAt: ts(250),
  };
}

/**
 * Processes a user message typed inside the History Chat UI and generates
 * ClearScope's live deterministic response while updating clarity and answers.
 */
export function processChatReply({
  idea,
  replyText,
  targetPartId = null,
  rawApiData = null,
  now = new Date().toISOString(),
}) {
  const cleanReply = String(replyText || '').trim();
  if (!idea || !cleanReply) return null;

  const baseTime = Date.parse(now) || Date.now();
  const ts = (offsetMs) => new Date(baseTime + offsetMs).toISOString();

  const currentWordAnswers = { ...(idea.wordAnswers || {}) };
  const currentBaselineAnswers = { ...(idea.baselineAnswers || {}) };
  const currentSelectedTypes = Array.isArray(idea.selectedTypes) ? idea.selectedTypes : null;
  const currentCitations = idea.citations || {};
  const currentReplies = Array.isArray(idea.replies) ? idea.replies : [];
  const currentClarityDiff = idea.clarityDiff || null;
  const prevModel = buildExplodedModel({
    rawText: idea.promptText,
    rawApiData,
    wordAnswers: currentWordAnswers,
    baselineAnswers: currentBaselineAnswers,
    selectedTypes: currentSelectedTypes,
    citations: currentCitations,
    replies: currentReplies,
    clarityDiff: currentClarityDiff,
  });

  const nextMessages = [...(Array.isArray(idea.messages) ? idea.messages : [])];

  // 1. Check if user explicitly asked to generate or view the Project Brief
  if (/^(generate|show|export|build|create)?\s*(the\s+)?(project\s+)?brief\b/i.test(cleanReply)) {
    nextMessages.push({
      id: makeId('msg'),
      role: 'user',
      kind: 'followup',
      text: cleanReply,
      meta: null,
      createdAt: ts(0),
    });
    nextMessages.push(makeBriefMessage(prevModel, ts(150)));
    return {
      ...idea,
      messages: nextMessages.slice(-120),
      updatedAt: ts(150),
    };
  }

  // 2. Identify active target part (explicitly targeted or the current open question)
  const targetPart =
    (targetPartId && prevModel.parts.find((p) => p.id === targetPartId)) ||
    getNextOpenPart(prevModel);

  const looksLikeIdeaExpansion =
    !targetPart ||
    cleanReply.length > 160 ||
    /^(also add|add a new|actually we also need|new requirement:)/i.test(cleanReply);

  if (targetPart && !looksLikeIdeaExpansion) {
    const nextWordAnswers = { ...currentWordAnswers };
    const nextBaselineAnswers = { ...currentBaselineAnswers };
    if (targetPart.kind === 'word') {
      nextWordAnswers[targetPart.answerKey] = cleanReply;
    } else {
      nextBaselineAnswers[targetPart.answerKey] = cleanReply;
    }

    const nextModel = buildExplodedModel({
      rawText: idea.promptText,
      rawApiData,
      wordAnswers: nextWordAnswers,
      baselineAnswers: nextBaselineAnswers,
      selectedTypes: currentSelectedTypes,
      citations: currentCitations,
      replies: currentReplies,
      clarityDiff: currentClarityDiff,
    });
    const updatedPart = nextModel.parts.find((p) => p.id === targetPart.id) || targetPart;

    nextMessages.push({
      id: makeId('msg'),
      role: 'user',
      kind: 'answer',
      text: cleanReply,
      meta: {
        partId: targetPart.id,
        label: targetPart.label,
        category: targetPart.category,
      },
      createdAt: ts(0),
    });

    const topicText = targetPart.kind === 'word' ? `"${targetPart.label}"` : targetPart.label;

    if (updatedPart.answered) {
      const scoreDelta =
        nextModel.clarityScore !== prevModel.clarityScore
          ? ` Clarity moved from ${prevModel.clarityScore}% to ${nextModel.clarityScore}%.`
          : ` Clarity is now ${nextModel.clarityScore}%.`;

      nextMessages.push({
        id: makeId('msg'),
        role: 'assistant',
        kind: 'status',
        text: `Locked "${cleanReply}" into ${topicText}.${scoreDelta}`,
        meta: {
          status: 'resolved',
          clarityScore: nextModel.clarityScore,
          partId: targetPart.id,
        },
        createdAt: ts(150),
      });

      const nextOpen = getNextOpenPart(nextModel);
      if (nextOpen) {
        nextMessages.push(makeQuestionMessage(nextOpen, ts(300)));
      } else {
        nextMessages.push(makeBriefMessage(nextModel, ts(300)));
      }
    } else {
      const reason =
        updatedPart.verification?.reason ||
        'That reply is still a bit open-ended to lock into the brief.';
      const statusLabel =
        updatedPart.verification?.status === 'partial' ? 'partial' : 'unresolved';

      nextMessages.push({
        id: makeId('msg'),
        role: 'assistant',
        kind: 'question',
        text: `${
          statusLabel === 'partial' ? 'Saved as partial' : 'Still needs a concrete detail'
        } — ${reason} Try a specific value for ${topicText}:`,
        meta: {
          partId: targetPart.id,
          partKind: targetPart.kind,
          answerKey: targetPart.answerKey,
          label: targetPart.label,
          category: targetPart.category,
          chips: targetPart.chips,
          verificationStatus: statusLabel,
        },
        createdAt: ts(150),
      });
    }

    return {
      ...idea,
      wordAnswers: nextWordAnswers,
      baselineAnswers: nextBaselineAnswers,
      clarityScore: nextModel.clarityScore,
      counts: {
        objects: nextModel.counts.objects,
        vague: nextModel.counts.vague,
        clear: nextModel.counts.clear,
        missing: nextModel.counts.missing,
      },
      messages: nextMessages.slice(-120),
      updatedAt: ts(300),
    };
  }

  // 3. Idea refinement / additional requirement follow-up
  const expandedPrompt = `${idea.promptText.trim()} ${cleanReply}`.trim();
  const nextModel = buildExplodedModel({
    rawText: expandedPrompt,
    rawApiData,
    wordAnswers: currentWordAnswers,
    baselineAnswers: currentBaselineAnswers,
    selectedTypes: currentSelectedTypes,
    citations: currentCitations,
    replies: currentReplies,
    clarityDiff: currentClarityDiff,
  });

  nextMessages.push({
    id: makeId('msg'),
    role: 'user',
    kind: 'followup',
    text: cleanReply,
    meta: null,
    createdAt: ts(0),
  });

  nextMessages.push({
    id: makeId('msg'),
    role: 'assistant',
    kind: 'analysis',
    text: `Updated your idea with that detail. ${buildAnalysisSummaryText(nextModel)}`,
    meta: {
      clarityScore: nextModel.clarityScore,
      counts: {
        objects: nextModel.counts.objects,
        vague: nextModel.counts.vague,
        clear: nextModel.counts.clear,
        missing: nextModel.counts.missing,
      },
      vagueWords: nextModel.wordParts
        .filter((w) => w.status === 'VAGUE')
        .map((w) => ({
          id: w.id,
          label: w.label,
          category: w.category,
          status: w.status,
          reason: w.reason,
        })),
      missingAreas: nextModel.baselineParts
        .filter((b) => b.status === 'MISSING')
        .map((b) => ({
          id: b.id,
          label: b.label,
          status: b.status,
          reason: b.reason,
        })),
    },
    createdAt: ts(150),
  });

  const nextOpen = getNextOpenPart(nextModel);
  if (nextOpen) {
    nextMessages.push(makeQuestionMessage(nextOpen, ts(300)));
  } else {
    nextMessages.push(makeBriefMessage(nextModel, ts(300)));
  }

  return {
    ...idea,
    promptText: expandedPrompt,
    clarityScore: nextModel.clarityScore,
    counts: {
      objects: nextModel.counts.objects,
      vague: nextModel.counts.vague,
      clear: nextModel.counts.clear,
      missing: nextModel.counts.missing,
    },
    messages: nextMessages.slice(-120),
    updatedAt: ts(300),
  };
}

export function filterIdeaHistory(items, { query = '', filter = 'all' } = {}) {
  if (!Array.isArray(items)) return [];
  const q = String(query || '').trim().toLowerCase();
  return items.filter((item) => {
    if (!item) return false;
    if (filter === 'ready' && (item.clarityScore ?? 0) < 80) return false;
    if (filter === 'in_progress' && (item.clarityScore ?? 0) >= 80) return false;
    if (!q) return true;
    const hayTitle = String(item.title || '').toLowerCase();
    const hayPrompt = String(item.promptText || '').toLowerCase();
    const hayMsgs = Array.isArray(item.messages)
      ? item.messages.some((m) => String(m?.text || '').toLowerCase().includes(q))
      : false;
    return hayTitle.includes(q) || hayPrompt.includes(q) || hayMsgs;
  });
}

export function formatRelativeTime(isoString, nowMs = Date.now()) {
  if (!isoString) return '';
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatChatTimestamp(isoString) {
  if (!isoString) return '';
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return '';
  return new Date(ts).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function readGuestHistory() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GUEST_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string' && typeof item.promptText === 'string')
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export function writeGuestHistory(items) {
  if (typeof window === 'undefined') return;
  try {
    const safe = Array.isArray(items) ? items.slice(0, MAX_HISTORY_ITEMS) : [];
    window.localStorage.setItem(GUEST_HISTORY_STORAGE_KEY, JSON.stringify(safe));
  } catch {
    /* ignore quota errors */
  }
}

export function clearGuestHistory() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(GUEST_HISTORY_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
