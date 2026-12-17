import { randomUUID } from 'node:crypto';
import { ApiError, MAX_CHARS } from './lib/sanitize.js';
import { makeVerifier } from './lib/verifier.js';
import { guardFor } from './lib/baseline.js';
import { isNonAnswer, verifyAnswer } from './lib/answerCheck.js';
import { vagueTermIn } from './lib/lexicon.js';
import {
  getSlotById,
  getSlotsForTypes,
  normalizeProjectTypes,
} from './lib/slots.js';
import { fallbackExtract } from './extractors/fallback.js';

const VERSION = 1;
const URL_OR_REF_RE =
  /\b([a-z0-9-]+\.(com|io|co|org|net|app|dev|in|ai)|https?:\/\/\S+|like\s+[A-Z][a-zA-Z0-9]+(?:\.[a-z]+)?)\b/i;
const NO_DEADLINE_RE =
  /\b(no\s+(hard\s+)?deadline|flexible\s+(timeline|date)|no\s+rush|whenever\s+ready|open\s+timeline)\b/i;
const DEFERRAL_RE =
  /\b(later|soon|asap|tbd|idk|not\s+sure|unsure|pending|baad\s+mein|dekh\s+lenge|pata\s+nahi)\b/i;
const NEGATED_SIGNOFF_RE =
  /\b(?:not|never|no|without|before|won't|will\s+not|can't|cannot|don't|do\s+not|doesn't|does\s+not|isn't|is\s+not|aren't|are\s+not|refuse\s+to|hold(?:ing)?\s+off\s+on)\s+(?:be\s+|on\s+|any\s+|final\s+)?(?:sign(?:ing)?[- ]?off|approv\w*|accept\w*|review(?:ing)?)\b/i;
const ACCEPTANCE_SIGNAL_RE =
  /\b(revisions?|rounds?|sign(?:ing)?[- ]?off|approv\w*|accept\w*)\b/i;
const PAGE_LIST_RE =
  /\b(?:home|about|menu|contact|pricing|services|blog|faq|dashboard|checkout|cart|profile|login|signup)\b/gi;

/**
 * Lighter sanitizer for real WhatsApp/Slack/email client replies:
 * permits concise factual replies like "Oct 15, ₹25k" while blocking empty,
 * oversized, or non-alphanumeric payloads.
 */
export function sanitizeReply(raw) {
  if (typeof raw !== 'string') {
    throw new ApiError(422, 'invalid_input', 'Send the client reply as a string in "replyText".');
  }
  const text = raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
  if (!text) {
    throw new ApiError(422, 'empty', 'Paste a client reply first.');
  }
  if (text.length > MAX_CHARS) {
    throw new ApiError(
      400,
      'too_long',
      `That reply is ${text.length} characters. The limit is ${MAX_CHARS}.`
    );
  }
  if (text.length < 2 || !/[\p{L}\p{N}]/u.test(text)) {
    throw new ApiError(
      422,
      'not_actionable',
      'Reply does not contain readable text. Paste the client’s actual follow-up message.'
    );
  }
  return text;
}

/**
 * Splits reply text into clause/sentence spans with exact character offsets in `source`.
 * Preserves URLs/domains (linear.app), currency commas (₹45,000), and abbreviations (Rs. 25,000).
 */
export function splitReplyClauses(source) {
  const clauses = [];
  const pushSpan = (rawStart, rawEnd) => {
    let start = rawStart;
    let end = rawEnd;
    while (start < end && /\s/.test(source[start])) start += 1;
    while (end > start && /\s/.test(source[end - 1])) end -= 1;
    if (end - start >= 2) {
      clauses.push({ text: source.slice(start, end), start, end });
    }
  };

  const isAbbrevBeforeDot = (idx) => {
    const slice = source.slice(Math.max(0, idx - 6), idx);
    return /\b(?:rs|mr|ms|mrs|dr|st|vs|no|etc)$/i.test(slice);
  };

  // Sentence-level spans first (preserves multi-part phrases like "copy, images, and logo")
  const sentenceBounds = [];
  let sStart = 0;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    const isLineOrSemi = ch === '\n' || ch === ';';
    const isPunctEnd =
      (ch === '.' || ch === '!' || ch === '?') &&
      (i + 1 >= source.length || /\s/.test(source[i + 1])) &&
      !(ch === '.' && isAbbrevBeforeDot(i));

    if (isLineOrSemi || isPunctEnd) {
      if (i > sStart) sentenceBounds.push([sStart, i]);
      sStart = i + 1;
    }
  }
  if (sStart < source.length) sentenceBounds.push([sStart, source.length]);

  for (const [startIdx, endIdx] of sentenceBounds) {
    pushSpan(startIdx, endIdx);

    // Sub-clauses split on non-numeric commas when a single sentence packs multiple slots
    let cStart = startIdx;
    for (let i = startIdx; i < endIdx; i += 1) {
      if (source[i] === ',') {
        const prevDigit = i > 0 && /\d/.test(source[i - 1]);
        const nextDigit = i + 1 < endIdx && /\d/.test(source[i + 1]);
        if (!prevDigit || !nextDigit) {
          if (cStart !== startIdx || i !== endIdx) {
            pushSpan(cStart, i);
          }
          cStart = i + 1;
        }
      }
    }
    if (cStart > startIdx && cStart < endIdx) {
      pushSpan(cStart, endIdx);
    }
  }

  // Deduplicate exact identical spans
  const seen = new Set();
  return clauses.filter((c) => {
    const key = `${c.start}:${c.end}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function slotMentionsInClause(slot, clauseText) {
  const hints = Array.isArray(slot?.hints) ? slot.hints : [];
  const labelTokens = String(slot?.label || slot?.key || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !['with', 'from', 'that', 'this', 'your', 'about', 'needs', 'rules', 'size'].includes(w));
  const candidates = [...new Set([...hints, ...labelTokens])];
  for (const term of candidates) {
    if (!term || term.length < 2) continue;
    const re = new RegExp(`\\b${escapeRegExp(term)}\\b`, 'i');
    if (re.test(clauseText)) return true;
  }
  return false;
}

function isDomainSlot(slotId) {
  const slot = getSlotById(slotId);
  return Boolean(slot && slot.group !== 'universal');
}

function evaluateSlotCandidate(slotId, quote) {
  const cleaned = String(quote || '').trim();
  if (!cleaned) {
    return { status: 'unresolved', reason: 'Empty quote.', confirmedParts: [], missingParts: [] };
  }

  if (isNonAnswer(cleaned)) {
    return {
      status: 'unresolved',
      reason: `"${cleaned}" is a non-answer and does not establish concrete criteria.`,
      confirmedParts: [],
      missingParts: [],
    };
  }

  // Timeline allows explicit "no deadline" / "flexible timeline" decisions
  if (slotId === 'timeline' && NO_DEADLINE_RE.test(cleaned)) {
    return { status: 'resolved', reason: null, confirmedParts: ['timeline'], missingParts: [] };
  }

  // Universal slots use both guardFor + verifyAnswer
  if (['scope', 'timeline', 'content', 'acceptance', 'budget'].includes(slotId)) {
    if ((slotId === 'content' || slotId === 'acceptance') && DEFERRAL_RE.test(cleaned)) {
      return {
        status: 'unresolved',
        reason: 'Contains deferred/vague wording ("later", "soon", or "tbd") — cannot mark complete.',
        confirmedParts: [],
        missingParts: [slotId],
      };
    }
    const v = verifyAnswer({ answerText: cleaned, baselineKey: slotId });
    if (v.status === 'resolved') {
      if (slotId === 'scope') return v;
      const g = guardFor(slotId, cleaned);
      if (g.ok) return v;
      return {
        status: 'unresolved',
        reason: g.reason,
        confirmedParts: [],
        missingParts: [slotId],
      };
    }
    return v;
  }

  // Improvement 1 domain slots (marketing / webapp / ecommerce / mobile)
  if (isDomainSlot(slotId)) {
    const g = guardFor(slotId, cleaned);
    if (!g.ok) {
      return { status: 'unresolved', reason: g.reason, confirmedParts: [], missingParts: [slotId] };
    }
    const vague = vagueTermIn(cleaned);
    if (vague && cleaned.split(/\s+/).length <= 3) {
      return {
        status: 'unresolved',
        reason: `"${vague.term}" is subjective wording — needs a concrete value.`,
        confirmedParts: [],
        missingParts: [slotId],
      };
    }
    return { status: 'resolved', reason: null, confirmedParts: [slotId], missingParts: [] };
  }

  // Custom / unknown caller-supplied slots
  return verifyAnswer({ answerText: cleaned, baselineKey: null });
}

function computeClarityScore({ clearBaseline, totalBaseline, clearWords, totalWords }) {
  const baseRatio = totalBaseline > 0 ? clearBaseline / totalBaseline : 0;
  const wordRatio = totalWords > 0 ? clearWords / totalWords : 1;
  return Math.round((baseRatio * 0.65 + wordRatio * 0.35) * 100);
}

function buildCitation({ replyId, turn, sourceLabel, quote, start, end }) {
  return { replyId, turn, sourceLabel, quote, start, end };
}

/**
 * Deterministic multi-turn client-reply re-scanner.
 * Verifies every extracted quote verbatim against `replyText`, matches concrete answers
 * to open universal/domain slots and vague words, rejects vague/non-answers, and returns
 * a before/after clarity diff with exact character offsets.
 */
export async function rescanReply({
  replyText,
  turn = 1,
  replyId = null,
  projectTypes = [],
  openSlots = [],
  openWords = [],
  totalBaselineCount = null,
  clearBaselineCount = 0,
  totalWordCount = 0,
  clearWordCount = 0,
  extract = null,
} = {}) {
  const t0 = Date.now();
  const replySource = sanitizeReply(replyText);
  const safeTurn = Math.max(1, Math.floor(Number(turn) || 1));
  const safeReplyId =
    typeof replyId === 'string' && replyId.trim()
      ? replyId.trim().slice(0, 64)
      : `reply_${safeTurn}_${randomUUID().slice(0, 8)}`;
  const sourceLabel = `Client reply #${safeTurn}`;

  const selectedTypes = normalizeProjectTypes(projectTypes);
  const catalogSlots = getSlotsForTypes(selectedTypes);
  const catalogMap = new Map(catalogSlots.map((s) => [s.id, s]));

  // Normalize open slots dynamically (caller can pass any subset or custom slots)
  const normalizedOpenSlots = [];
  const seenSlotIds = new Set();
  const rawSlots =
    Array.isArray(openSlots) && openSlots.length > 0
      ? openSlots
      : catalogSlots.map((s) => ({
          id: s.id,
          key: s.key,
          label: s.label,
          group: s.group,
          status: 'MISSING',
        }));

  for (const raw of rawSlots) {
    const key = String(raw?.slotId || raw?.key || raw?.id || '').trim();
    if (!key || seenSlotIds.has(key)) continue;
    const statusUpper = String(raw?.status || 'MISSING').toUpperCase();
    if (statusUpper === 'CLEAR' || statusUpper === 'COVERED') continue;
    seenSlotIds.add(key);
    const catalogEntry = catalogMap.get(key) || getSlotById(key);
    normalizedOpenSlots.push({
      id: key,
      key,
      label: raw?.label || catalogEntry?.label || key,
      group: raw?.group || catalogEntry?.group || 'universal',
      hints: raw?.hints || catalogEntry?.hints || [],
      beforeStatus: statusUpper === 'VAGUE' || statusUpper === 'UNCLEAR' ? 'VAGUE' : 'MISSING',
    });
  }

  // Ensure extractor knows about all open slots (including any custom ones)
  const extractorSlots = [...catalogSlots];
  for (const s of normalizedOpenSlots) {
    if (!catalogMap.has(s.key)) {
      extractorSlots.push({
        id: s.key,
        key: s.key,
        label: s.label,
        group: s.group,
        hints: s.hints,
        question: `Confirm ${s.label}`,
        risk: 2,
      });
    }
  }

  // Normalize open vague words
  const normalizedOpenWords = (Array.isArray(openWords) ? openWords : [])
    .filter((w) => {
      const st = String(w?.status || 'VAGUE').toUpperCase();
      return st === 'VAGUE' || st === 'UNCLEAR';
    })
    .map((w) => ({
      id: String(w.id || w.answerKey || w.label || ''),
      answerKey: String(w.answerKey || w.id || ''),
      label: String(w.label || w.word || ''),
      category: String(w.category || 'SCOPE').toUpperCase(),
      baselineKey: w.baselineKey || null,
      beforeStatus: 'VAGUE',
    }))
    .filter((w) => Boolean(w.answerKey));

  // 1) Run extractor chain (LLM -> fallback) or deterministic fallback directly
  const ex = extract
    ? await extract(replySource, { slots: extractorSlots })
    : {
        items: fallbackExtract(replySource, extractorSlots),
        questions: [],
        mode: 'fallback',
        provider: 'rules',
        model: null,
        warnings: [],
      };

  // 2) Verify every extracted quote verbatim against replySource
  const verify = makeVerifier(replySource);
  const unverified = [];
  const verifiedItems = [];
  const seenSpans = new Set();

  for (const it of ex.items || []) {
    const v = verify(it.quote);
    if (!v.ok) {
      unverified.push({ label: it.label || null, quote: it.quote, reason: v.reason });
      continue;
    }
    const spanKey = `${it.baseline || 'none'}:${v.start}:${v.end}`;
    if (seenSpans.has(spanKey)) continue;
    seenSpans.add(spanKey);
    verifiedItems.push({
      ...it,
      quote: v.quote,
      start: v.start,
      end: v.end,
    });
  }

  const clauses = splitReplyClauses(replySource);

  const promotions = [];
  const partial = [];
  const rejected = [];
  const promotedSlotKeys = new Set();
  const partialSlotKeys = new Set();
  const promotedWordKeys = new Set();

  const recordRejected = (entry) => {
    const dup = rejected.some(
      (r) => r.targetKey === entry.targetKey && r.citation.start === entry.citation.start && r.citation.end === entry.citation.end
    );
    if (!dup) rejected.push(entry);
  };

  // 3) Match open baseline / domain slots
  for (const slot of normalizedOpenSlots) {
    // Gather candidate verified spans mapped to this slot
    const directItems = verifiedItems.filter(
      (it) => it.baseline === slot.key && it.status === 'confirmed'
    );
    const vagueItems = verifiedItems.filter(
      (it) => it.baseline === slot.key && it.status === 'unclear'
    );

    const candidates = [];

    // If multiple confirmed items map to the same slot (e.g. scope features or content assets),
    // prefer a single verbatim enclosing clause if one covers them, else try individual spans.
    if (directItems.length > 1) {
      const minStart = Math.min(...directItems.map((i) => i.start));
      const maxEnd = Math.max(...directItems.map((i) => i.end));
      const tightSpan = replySource.slice(minStart, maxEnd);
      if (isDomainSlot(slot.key) && tightSpan.length <= 80) {
        candidates.push({ quote: tightSpan, start: minStart, end: maxEnd });
      } else {
        const enclosing = clauses.find((c) => c.start <= minStart && c.end >= maxEnd);
        if (enclosing) {
          candidates.push({ quote: enclosing.text, start: enclosing.start, end: enclosing.end });
        } else if (tightSpan.length <= 240) {
          candidates.push({ quote: tightSpan, start: minStart, end: maxEnd });
        }
      }
    }

    for (const item of directItems) {
      candidates.push({ quote: item.quote, start: item.start, end: item.end });
    }

    // Clause-level deterministic fallback for open slots:
    // handles multi-part content/acceptance sentences, explicit "no deadline", page lists,
    // and domain-specific clauses not caught by single-token extraction.
    for (const c of clauses) {
      if (slot.key === 'timeline' && NO_DEADLINE_RE.test(c.text)) {
        candidates.push({ quote: c.text, start: c.start, end: c.end });
      } else if (slot.key === 'content' && slotMentionsInClause(slot, c.text)) {
        // Never allow a clause containing a deferral ("copy later", "images soon") to falsely confirm content
        if (!DEFERRAL_RE.test(c.text)) {
          candidates.push({ quote: c.text, start: c.start, end: c.end });
        }
      } else if (
        slot.key === 'acceptance' &&
        (slotMentionsInClause(slot, c.text) || ACCEPTANCE_SIGNAL_RE.test(c.text))
      ) {
        if (!DEFERRAL_RE.test(c.text)) {
          candidates.push({ quote: c.text, start: c.start, end: c.end });
        }
      } else if (slot.key === 'scope') {
        const pageMatches = c.text.match(PAGE_LIST_RE) || [];
        if (pageMatches.length >= 2) {
          candidates.push({ quote: c.text, start: c.start, end: c.end });
        }
      } else if (isDomainSlot(slot.key)) {
        const g = guardFor(slot.key, c.text);
        if (g.ok) {
          candidates.push({ quote: c.text, start: c.start, end: c.end });
        }
      } else if (
        !['scope', 'timeline', 'content', 'acceptance', 'budget'].includes(slot.key) &&
        slotMentionsInClause(slot, c.text)
      ) {
        candidates.push({ quote: c.text, start: c.start, end: c.end });
      }
    }

    // Evaluate candidates: pick first resolved, else best partial
    let bestResolved = null;
    let bestPartial = null;

    for (const cand of candidates) {
      // Ensure verbatim invariant on every single candidate
      if (replySource.slice(cand.start, cand.end) !== cand.quote) continue;
      const evalRes = evaluateSlotCandidate(slot.key, cand.quote);
      if (evalRes.status === 'resolved') {
        // For content/acceptance/scope prefer the most informative (longer) resolved clause
        if (
          !bestResolved ||
          evalRes.confirmedParts.length > bestResolved.verification.confirmedParts.length
        ) {
          bestResolved = { ...cand, verification: evalRes };
          if (slot.key !== 'content' && slot.key !== 'acceptance') break;
        }
      } else if (evalRes.status === 'partial') {
        if (
          !bestPartial ||
          evalRes.confirmedParts.length > bestPartial.verification.confirmedParts.length
        ) {
          bestPartial = { ...cand, verification: evalRes };
        }
      }
    }

    if (bestResolved) {
      promotedSlotKeys.add(slot.key);
      promotions.push({
        targetType: 'baseline',
        targetKey: slot.key,
        slotId: slot.id,
        label: slot.label,
        group: slot.group,
        answer: bestResolved.quote,
        beforeStatus: slot.beforeStatus,
        afterStatus: 'CLEAR',
        verification: bestResolved.verification,
        citation: buildCitation({
          replyId: safeReplyId,
          turn: safeTurn,
          sourceLabel,
          quote: bestResolved.quote,
          start: bestResolved.start,
          end: bestResolved.end,
        }),
      });
      continue;
    }

    if (bestPartial) {
      partialSlotKeys.add(slot.key);
      partial.push({
        targetType: 'baseline',
        targetKey: slot.key,
        slotId: slot.id,
        label: slot.label,
        group: slot.group,
        answer: bestPartial.quote,
        beforeStatus: slot.beforeStatus,
        afterStatus: 'VAGUE',
        verification: bestPartial.verification,
        citation: buildCitation({
          replyId: safeReplyId,
          turn: safeTurn,
          sourceLabel,
          quote: bestPartial.quote,
          start: bestPartial.start,
          end: bestPartial.end,
        }),
      });
      continue;
    }

    // Record explicitly rejected vague / non-answer mentions for this open slot
    for (const vItem of vagueItems) {
      recordRejected({
        targetType: 'baseline',
        targetKey: slot.key,
        slotId: slot.id,
        label: slot.label,
        quote: vItem.quote,
        reason: `"${vItem.quote}" is subjective wording and cannot confirm ${slot.label}.`,
        citation: buildCitation({
          replyId: safeReplyId,
          turn: safeTurn,
          sourceLabel,
          quote: vItem.quote,
          start: vItem.start,
          end: vItem.end,
        }),
      });
    }

    // Also detect clauses that explicitly name this slot with a vague term, non-answer, or negated signoff
    for (const c of clauses) {
      const mentionsSlot =
        slotMentionsInClause(slot, c.text) ||
        (slot.key === 'acceptance' && NEGATED_SIGNOFF_RE.test(c.text));
      if (!mentionsSlot) continue;
      const vague = vagueTermIn(c.text);
      const nonAns = isNonAnswer(c.text) || /\b(idk|tbd|later|not sure|unsure|pata nahi|dekh lenge)\b/i.test(c.text);
      const negatedAcc = slot.key === 'acceptance' && NEGATED_SIGNOFF_RE.test(c.text);
      if (vague || nonAns || negatedAcc) {
        const evalRes = evaluateSlotCandidate(slot.key, c.text);
        if (evalRes.status === 'unresolved') {
          recordRejected({
            targetType: 'baseline',
            targetKey: slot.key,
            slotId: slot.id,
            label: slot.label,
            quote: c.text,
            reason:
              evalRes.reason ||
              (vague
                ? `"${vague.term}" is subjective wording and cannot confirm ${slot.label}.`
                : `Non-answer cannot confirm ${slot.label}.`),
            citation: buildCitation({
              replyId: safeReplyId,
              turn: safeTurn,
              sourceLabel,
              quote: c.text,
              start: c.start,
              end: c.end,
            }),
          });
          break;
        }
      }
    }
  }

  // 4) Match open vague words (e.g., "modern" -> "like linear.app", "quickly" -> linked timeline promotion)
  const promotedBySlot = new Map(
    promotions.filter((p) => p.targetType === 'baseline').map((p) => [p.targetKey, p])
  );

  for (const word of normalizedOpenWords) {
    // 4a) If linked baseline slot was promoted, cascade the concrete citation to this vague word too
    if (word.baselineKey && promotedBySlot.has(word.baselineKey)) {
      const slotPromo = promotedBySlot.get(word.baselineKey);
      promotedWordKeys.add(word.answerKey);
      promotions.push({
        targetType: 'word',
        targetKey: word.answerKey,
        wordId: word.id,
        label: word.label,
        category: word.category,
        baselineKey: word.baselineKey,
        answer: slotPromo.answer,
        beforeStatus: 'VAGUE',
        afterStatus: 'CLEAR',
        verification: slotPromo.verification,
        citation: slotPromo.citation,
      });
      continue;
    }

    // 4b) Aesthetic vague words ("modern", "clean", "luxury") resolved by concrete reference sites/URLs
    if (word.category === 'AESTHETIC') {
      for (const c of clauses) {
        if (!URL_OR_REF_RE.test(c.text)) continue;
        const evalRes = verifyAnswer({ answerText: c.text, baselineKey: null });
        if (evalRes.status === 'resolved') {
          promotedWordKeys.add(word.answerKey);
          promotions.push({
            targetType: 'word',
            targetKey: word.answerKey,
            wordId: word.id,
            label: word.label,
            category: word.category,
            baselineKey: word.baselineKey,
            answer: c.text,
            beforeStatus: 'VAGUE',
            afterStatus: 'CLEAR',
            verification: evalRes,
            citation: buildCitation({
              replyId: safeReplyId,
              turn: safeTurn,
              sourceLabel,
              quote: c.text,
              start: c.start,
              end: c.end,
            }),
          });
          break;
        }
      }
      continue;
    }

    // 4c) Standalone timeline/budget/scope vague word when its slot wasn't in openSlots
    if (word.baselineKey) {
      const matchingItem = verifiedItems.find(
        (it) => it.baseline === word.baselineKey && it.status === 'confirmed'
      );
      if (matchingItem) {
        const evalRes = evaluateSlotCandidate(word.baselineKey, matchingItem.quote);
        if (evalRes.status === 'resolved') {
          promotedWordKeys.add(word.answerKey);
          promotions.push({
            targetType: 'word',
            targetKey: word.answerKey,
            wordId: word.id,
            label: word.label,
            category: word.category,
            baselineKey: word.baselineKey,
            answer: matchingItem.quote,
            beforeStatus: 'VAGUE',
            afterStatus: 'CLEAR',
            verification: evalRes,
            citation: buildCitation({
              replyId: safeReplyId,
              turn: safeTurn,
              sourceLabel,
              quote: matchingItem.quote,
              start: matchingItem.start,
              end: matchingItem.end,
            }),
          });
        }
      }
    }
  }

  // If the entire reply was a bare vague / non-answer with zero matches, surface a clear rejection
  if (!promotions.length && !partial.length && !rejected.length) {
    const vague = vagueTermIn(replySource);
    const nonAns = isNonAnswer(replySource);
    if (nonAns || vague) {
      rejected.push({
        targetType: 'reply',
        targetKey: 'general',
        label: 'Client reply',
        quote: replySource,
        reason: nonAns
          ? `"${replySource}" is a non-answer and does not confirm any open requirements.`
          : `"${vague.term}" is subjective wording without concrete details or numbers.`,
        citation: buildCitation({
          replyId: safeReplyId,
          turn: safeTurn,
          sourceLabel,
          quote: replySource,
          start: 0,
          end: replySource.length,
        }),
      });
    }
  }

  // 5) Compute Before / After Clarity Diff
  const effectiveTotalBaseline =
    typeof totalBaselineCount === 'number' && totalBaselineCount > 0
      ? totalBaselineCount
      : Math.max(catalogSlots.length, clearBaselineCount + normalizedOpenSlots.length);
  const effectiveTotalWords =
    typeof totalWordCount === 'number' && totalWordCount >= 0
      ? totalWordCount
      : clearWordCount + normalizedOpenWords.length;

  const beforeClarity = computeClarityScore({
    clearBaseline: clearBaselineCount,
    totalBaseline: effectiveTotalBaseline,
    clearWords: clearWordCount,
    totalWords: effectiveTotalWords,
  });

  const afterClearBaseline = Math.min(
    effectiveTotalBaseline,
    clearBaselineCount + promotedSlotKeys.size
  );
  const afterClearWords = Math.min(
    effectiveTotalWords,
    clearWordCount + promotedWordKeys.size
  );

  const afterClarity = computeClarityScore({
    clearBaseline: afterClearBaseline,
    totalBaseline: effectiveTotalBaseline,
    clearWords: afterClearWords,
    totalWords: effectiveTotalWords,
  });

  const changes = [
    ...promotions.map((p) => ({
      targetType: p.targetType,
      targetKey: p.targetKey,
      label: p.label,
      beforeStatus: p.beforeStatus,
      afterStatus: p.afterStatus,
      citation: p.citation,
    })),
    ...partial.map((p) => ({
      targetType: p.targetType,
      targetKey: p.targetKey,
      label: p.label,
      beforeStatus: p.beforeStatus,
      afterStatus: 'PARTIAL',
      citation: p.citation,
    })),
  ];

  return {
    version: VERSION,
    replyId: safeReplyId,
    turn: safeTurn,
    sourceLabel,
    replyText: replySource,
    promotions,
    partial,
    rejected,
    unverified,
    diff: {
      beforeClarity,
      afterClarity,
      delta: afterClarity - beforeClarity,
      promotedCount: promotions.length,
      promotedBaselineCount: promotedSlotKeys.size,
      promotedWordCount: promotedWordKeys.size,
      partialCount: partial.length,
      rejectedCount: rejected.length,
      changes,
    },
    meta: {
      mode: ex.mode,
      provider: ex.provider,
      model: ex.model,
      ms: Date.now() - t0,
      replyChars: replySource.length,
      selectedTypes,
      warnings: ex.warnings || [],
    },
  };
}
