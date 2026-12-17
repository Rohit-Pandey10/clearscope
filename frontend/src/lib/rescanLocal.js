import { isNonAnswer, verifyAnswer } from './answerCheck.js';
import { getSlotById, getSlotsForTypes } from './slots.js';

export const MAX_REPLY_CHARS = 4000;
const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*';
const DATE_RE = new RegExp(
  `\\b(\\d{1,2}(st|nd|rd|th)?\\s*(of\\s+)?${MONTH}|${MONTH}\\s*\\d{1,2}(st|nd|rd|th)?|\\d{1,2}[/\\-.]\\d{1,2}([/\\-.]\\d{2,4})?|(within|in|by)\\s+\\d+\\s*(day|week|month|din|hafte|hafta|mahina|mahine)s?|\\d+\\s*(day|week|month|din|hafte|hafta|mahina|mahine)s?|by\\s+(mon|tue|wed|thu|fri|sat|sun|tomorrow|today|next\\s+(?:mon|tue|wed|thu|fri|sat|sun))[a-z]*|deadline|eod|eow)\\b`,
  'i'
);
const BUDGET_RE =
  /([$\u20B9\u20AC\u00A3]\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?)|\b(rs\.?|inr|usd|eur)\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?|\d[\d,]*(?:\.\d+)?\s?(k|lakh|lakhs|crore|crores|million|rupees|dollars|usd|inr)\b|\bbudget\b[^.,\n]*?(?:[$\u20B9\u20AC\u00A3]\s*)?\d[\d,]*(?:\.\d+)?(?:\s?k\b)?(?!\s*(?:m|mo|mos|months?|min|mins|minutes?|w|wk|wks|weeks?|d|days?|y|yr|yrs|years?|h|hr|hrs|hours?|pages?|screens?|users?|products?|items?|skus?|revisions?|rounds?)\b)/i;
const NO_DEADLINE_RE =
  /\b(no\s+(hard\s+)?deadline|flexible\s+(timeline|date)|no\s+rush|whenever\s+ready|open\s+timeline)\b/i;
const URL_OR_REF_RE =
  /\b([a-z0-9-]+\.(com|io|co|org|net|app|dev|in|ai)|https?:\/\/\S+|like\s+[A-Z][a-zA-Z0-9]+(?:\.[a-z]+)?)\b/i;
const DEFERRAL_RE =
  /\b(later|soon|asap|tbd|idk|not\s+sure|unsure|pending|baad\s+mein|dekh\s+lenge|pata\s+nahi)\b/i;
const NEGATED_SIGNOFF_RE =
  /\b(?:not|never|no|without|before|won't|will\s+not|can't|cannot|don't|do\s+not|doesn't|does\s+not|isn't|is\s+not|aren't|are\s+not|refuse\s+to|hold(?:ing)?\s+off\s+on)\s+(?:be\s+|on\s+|any\s+|final\s+)?(?:sign(?:ing)?[- ]?off|approv\w*|accept\w*|review(?:ing)?)\b/i;
const ACCEPTANCE_SIGNAL_RE =
  /\b(revisions?|rounds?|sign(?:ing)?[- ]?off|approv\w*|accept\w*)\b/i;
const PAGE_LIST_RE =
  /\b(?:home|about|menu|contact|pricing|services|blog|faq|dashboard|checkout|cart|profile|login|signup)\b/gi;
const DELIVERABLE_SCOPE_RE =
  /\b(landing pages?|web ?sites?|web apps?|mobile apps?|online stores?|contact form|booking|checkout|cart|admin panel|cms|blog|online menu|dashboard)\b/i;

const DOMAIN_GUARDS = {
  page_count: /\b(\d+\s*(?:pages?|sections?|screens?)|one[- ]?page|single[- ]?page|multi[- ]?page|home\s*,?\s*about|landing\s+page\s+only)\b/i,
  cms_editing: /\b(cms|wordpress|webflow|sanity|contentful|strapi|framer|wix|squarespace|ghost|edit\s+(?:content|text|pages)|self[- ]?manage|static\s+site)\b/i,
  domain_hosting: /\b(domain|hosting|dns|godaddy|namecheap|cloudflare|vercel|netlify|cpanel|aws|digitalocean|ssl|host\w*)\b/i,
  copy_provider: /\b(copy|copywrit\w*|written\s+text|headlines?|content\s+is\s+ready|provide\s+(?:the\s+)?(?:copy|text|content)|write\s+the\s+copy)\b/i,
  auth_method: /\b(oauth|google\s+(?:login|auth|sign[- ]?in)|sso|saml|magic\s+links?|email\s*(?:\/|and|\+)\s*password|jwt|clerk|auth0|firebase\s+auth|2fa|mfa|passkeys?|github\s+login)\b/i,
  user_roles: /\b(roles?|permissions?|rbac|admin\b|moderator|editor|viewer|read[- ]?only|multi[- ]?tenant|access\s+control|staff\s+and\s+client)\b/i,
  api_integrations: /\b(api|integrations?|webhooks?|zapier|slack|hubspot|salesforce|twilio|sendgrid|mailchimp|stripe|google\s+calendar|calendly|notion|airtable|crm\s+sync|third[- ]?party)\b/i,
  admin_data_needs: /\b(database|postgres(?:ql)?|mysql|mongodb|supabase|firebase|csv\s+export|exports?|reports?|reporting|analytics|admin\s+panel|audit\s+log|data\s+migration)\b/i,
  payment_gateway: /\b(stripe|paypal|razorpay|square|shopify\s+payments|braintree|adyen|payu|phonepe|upi|apple\s+pay|google\s+pay|cod|cash\s+on\s+delivery|credit\s+cards?|payment\s+gateway)\b/i,
  catalog_size: /\b(\d+\+?\s*(?:products?|skus?|items?|variants?|categories|collections)|under\s+\d+\s*(?:products?|skus?)|catalog\s+of\s+\d+|size\s+and\s+color\s+variants?)\b/i,
  shipping_rules: /\b(shipping|flat[- ]?rate|free\s+shipping|fedex|ups|usps|dhl|shiprocket|delhivery|local\s+pickup|worldwide\s+shipping|international\s+shipping|domestic\s+shipping|delivery\s+zones?)\b/i,
  tax_rules: /\b(gst|vat|sales\s+tax|tax[- ]?inclusive|tax[- ]?exclusive|stripe\s+tax|avalara|tax\s+rules?|invoic\w+)\b/i,
  mobile_platforms: /\b(ios\s+and\s+android|android\s+and\s+ios|ios\s+only|android\s+only|ios|android|iphone|ipad|both\s+platforms)\b/i,
  native_vs_cross: /\b(react\s+native|flutter|expo|swift(?:ui)?|kotlin|ionic|capacitor|cross[- ]?platform|native\s+(?:ios|android|apps?)|hybrid|pwa)\b/i,
  app_store_publishing: /\b(app\s+store|play\s+store|google\s+play|apple\s+developer|testflight|store\s+submission|store\s+accounts?|app\s+review|publish\w*\s+to\s+(?:the\s+)?stores?)\b/i,
  push_and_backend: /\b(push\s+notifications?|fcm|apns|onesignal|offline\s+(?:mode|support|sync)|firebase|supabase|existing\s+api|existing\s+backend|backend\s+api)\b/i,
};

function makeReplyId(turn) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `reply_${turn}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `reply_${turn}_${Date.now().toString(36)}`;
}

export function splitClauses(source) {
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
    let cStart = startIdx;
    for (let i = startIdx; i < endIdx; i += 1) {
      if (source[i] === ',') {
        const prevDigit = i > 0 && /\d/.test(source[i - 1]);
        const nextDigit = i + 1 < endIdx && /\d/.test(source[i + 1]);
        if (!prevDigit || !nextDigit) {
          if (cStart !== startIdx || i !== endIdx) pushSpan(cStart, i);
          cStart = i + 1;
        }
      }
    }
    if (cStart > startIdx && cStart < endIdx) pushSpan(cStart, endIdx);
  }
  const seen = new Set();
  return clauses.filter((c) => {
    const key = `${c.start}:${c.end}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function slotMentionsInClause(slot, clauseText) {
  const hints = Array.isArray(slot?.hints) ? slot.hints : [];
  for (const term of hints) {
    if (!term || term.length < 2) continue;
    if (new RegExp(`\\b${escapeRegExp(term)}\\b`, 'i').test(clauseText)) return true;
  }
  return false;
}

function matchSpan(re, clause) {
  const m = re.exec(clause.text);
  if (!m) return null;
  const start = clause.start + m.index;
  const end = start + m[0].length;
  return { quote: m[0], start, end };
}

function computeClarity(clearBase, totalBase, clearWord, totalWord) {
  const baseRatio = totalBase > 0 ? clearBase / totalBase : 0;
  const wordRatio = totalWord > 0 ? clearWord / totalWord : 1;
  return Math.round((baseRatio * 0.65 + wordRatio * 0.35) * 100);
}

/**
 * Safe text-only highlight splitter for verbatim reply provenance viewing.
 * Never returns HTML — consumers render `{before}<mark>{match}</mark>{after}` as React text nodes.
 */
export function sliceHighlightedReply(text, start, end) {
  const src = String(text ?? '');
  const s = Math.max(0, Math.min(src.length, Number(start) || 0));
  const e = Math.max(s, Math.min(src.length, Number(end) || s));
  return {
    before: src.slice(0, s),
    match: src.slice(s, e),
    after: src.slice(e),
  };
}

/**
 * Builds the request payload for POST /api/rescan from the live Exploded model.
 */
export function buildRescanPayload({ replyText, turn = 1, replyId = null, model }) {
  const baselineParts = Array.isArray(model?.baselineParts) ? model.baselineParts : [];
  const wordParts = Array.isArray(model?.wordParts) ? model.wordParts : [];
  return {
    replyText,
    turn,
    replyId: replyId || makeReplyId(turn),
    projectTypes: Array.isArray(model?.selectedTypes) ? model.selectedTypes : [],
    openSlots: baselineParts
      .filter((b) => b.status !== 'CLEAR')
      .map((b) => ({
        id: b.slotId || b.answerKey,
        key: b.slotId || b.answerKey,
        label: b.label,
        group: b.group || 'universal',
        status: b.status,
      })),
    openWords: wordParts
      .filter((w) => w.status === 'VAGUE')
      .map((w) => ({
        id: w.id,
        answerKey: w.answerKey,
        label: w.label,
        category: w.category,
        baselineKey: w.baselineKey || null,
        status: w.status,
      })),
    totalBaselineCount: baselineParts.length,
    clearBaselineCount: baselineParts.filter((b) => b.status === 'CLEAR').length,
    totalWordCount: wordParts.length,
    clearWordCount: wordParts.filter((w) => w.status === 'CLEAR').length,
  };
}

/**
 * Offline / browser-side deterministic client-reply re-scanner.
 * Mirrors backend/src/rescan.js so ClearScope works identically without a live backend.
 */
export function rescanReplyLocally({ replyText, turn = 1, replyId = null, model }) {
  const replySource = String(replyText ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();

  if (!replySource || replySource.length < 2 || !/[\p{L}\p{N}]/u.test(replySource)) {
    throw new Error('Paste the client’s actual follow-up reply first.');
  }
  if (replySource.length > MAX_REPLY_CHARS) {
    const err = new Error(`That reply is ${replySource.length} characters. The limit is ${MAX_REPLY_CHARS}.`);
    err.status = 400;
    err.code = 'too_long';
    throw err;
  }

  const safeTurn = Math.max(1, Math.floor(Number(turn) || 1));
  const safeReplyId = replyId || makeReplyId(safeTurn);
  const sourceLabel = `Client reply #${safeTurn}`;
  const clauses = splitClauses(replySource);

  const selectedTypes = Array.isArray(model?.selectedTypes) ? model.selectedTypes : [];
  const catalogSlots = getSlotsForTypes(selectedTypes);
  const catalogMap = new Map(catalogSlots.map((s) => [s.id, s]));

  const baselineParts = Array.isArray(model?.baselineParts) ? model.baselineParts : [];
  const wordParts = Array.isArray(model?.wordParts) ? model.wordParts : [];
  const openSlots = baselineParts
    .filter((b) => b.status !== 'CLEAR')
    .map((b) => {
      const key = b.slotId || b.answerKey;
      const meta = catalogMap.get(key) || getSlotById(key);
      return {
        id: key,
        key,
        label: b.label,
        group: b.group || meta?.group || 'universal',
        hints: meta?.hints || [],
        beforeStatus: b.status === 'VAGUE' ? 'VAGUE' : 'MISSING',
      };
    });
  const openWords = wordParts.filter((w) => w.status === 'VAGUE');

  const promotions = [];
  const partial = [];
  const rejected = [];
  const promotedSlotKeys = new Set();
  const promotedWordKeys = new Set();

  const makeCite = (quote, start, end) => ({
    replyId: safeReplyId,
    turn: safeTurn,
    sourceLabel,
    quote,
    start,
    end,
  });

  for (const slot of openSlots) {
    let bestResolved = null;
    let bestPartial = null;

    const tryCandidate = (quote, start, end) => {
      if (replySource.slice(start, end) !== quote) return;
      if (isNonAnswer(quote)) return;

      if (slot.key === 'timeline') {
        if (DATE_RE.test(quote) || NO_DEADLINE_RE.test(quote)) {
          const v = verifyAnswer({ answerText: quote, baselineKey: 'timeline' });
          if (v.status === 'resolved' && !bestResolved) {
            bestResolved = { quote, start, end, verification: v };
          }
        }
        return;
      }

      if (slot.key === 'budget') {
        if (BUDGET_RE.test(quote)) {
          const v = verifyAnswer({ answerText: quote, baselineKey: 'budget' });
          if (v.status === 'resolved' && !bestResolved) {
            bestResolved = { quote, start, end, verification: v };
          }
        }
        return;
      }

      if (slot.key === 'content' || slot.key === 'acceptance') {
        if (DEFERRAL_RE.test(quote)) return;
        const v = verifyAnswer({ answerText: quote, baselineKey: slot.key });
        if (v.status === 'resolved') {
          if (!bestResolved || v.confirmedParts.length > bestResolved.verification.confirmedParts.length) {
            bestResolved = { quote, start, end, verification: v };
          }
        } else if (v.status === 'partial') {
          if (!bestPartial || v.confirmedParts.length > bestPartial.verification.confirmedParts.length) {
            bestPartial = { quote, start, end, verification: v };
          }
        }
        return;
      }

      if (slot.key === 'scope') {
        const pages = quote.match(PAGE_LIST_RE) || [];
        if (pages.length >= 2 || DELIVERABLE_SCOPE_RE.test(quote)) {
          const v = verifyAnswer({ answerText: quote, baselineKey: 'scope' });
          if (v.status === 'resolved' && !bestResolved) {
            bestResolved = { quote, start, end, verification: v };
          }
        }
        return;
      }

      const domainRe = DOMAIN_GUARDS[slot.key];
      if (domainRe && domainRe.test(quote) && !DEFERRAL_RE.test(quote)) {
        const v = { status: 'resolved', reason: null, confirmedParts: [slot.key], missingParts: [] };
        if (!bestResolved) bestResolved = { quote, start, end, verification: v };
      }
    };

    for (const c of clauses) {
      if (slot.key === 'timeline') {
        const span = matchSpan(DATE_RE, c) || matchSpan(NO_DEADLINE_RE, c);
        if (span) tryCandidate(span.quote, span.start, span.end);
      } else if (slot.key === 'budget') {
        const span = matchSpan(BUDGET_RE, c);
        if (span) tryCandidate(span.quote, span.start, span.end);
      } else if (slot.key === 'content') {
        if (slotMentionsInClause(slot, c.text)) tryCandidate(c.text, c.start, c.end);
      } else if (slot.key === 'acceptance') {
        if (slotMentionsInClause(slot, c.text) || ACCEPTANCE_SIGNAL_RE.test(c.text)) {
          tryCandidate(c.text, c.start, c.end);
        }
      } else if (slot.key === 'scope') {
        tryCandidate(c.text, c.start, c.end);
      } else if (DOMAIN_GUARDS[slot.key]) {
        const span = matchSpan(DOMAIN_GUARDS[slot.key], c);
        if (span) tryCandidate(span.quote, span.start, span.end);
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
        citation: makeCite(bestResolved.quote, bestResolved.start, bestResolved.end),
      });
    } else if (bestPartial) {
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
        citation: makeCite(bestPartial.quote, bestPartial.start, bestPartial.end),
      });
    } else {
      for (const c of clauses) {
        const mentions =
          slotMentionsInClause(slot, c.text) ||
          (slot.key === 'acceptance' && NEGATED_SIGNOFF_RE.test(c.text));
        if (!mentions) continue;
        if (DEFERRAL_RE.test(c.text) || isNonAnswer(c.text) || (slot.key === 'acceptance' && NEGATED_SIGNOFF_RE.test(c.text))) {
          rejected.push({
            targetType: 'baseline',
            targetKey: slot.key,
            slotId: slot.id,
            label: slot.label,
            quote: c.text,
            reason: `Contains vague or deferred wording and cannot confirm ${slot.label}.`,
            citation: makeCite(c.text, c.start, c.end),
          });
          break;
        }
      }
    }
  }

  // Match open vague words (linked baseline cascade + aesthetic reference URLs)
  const promoBySlot = new Map(
    promotions.filter((p) => p.targetType === 'baseline').map((p) => [p.targetKey, p])
  );

  for (const word of openWords) {
    if (word.baselineKey && promoBySlot.has(word.baselineKey)) {
      const slotPromo = promoBySlot.get(word.baselineKey);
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

    if (word.category === 'AESTHETIC') {
      for (const c of clauses) {
        if (!URL_OR_REF_RE.test(c.text)) continue;
        const v = verifyAnswer({ answerText: c.text, baselineKey: null });
        if (v.status === 'resolved') {
          promotedWordKeys.add(word.answerKey);
          promotions.push({
            targetType: 'word',
            targetKey: word.answerKey,
            wordId: word.id,
            label: word.label,
            category: word.category,
            baselineKey: word.baselineKey || null,
            answer: c.text,
            beforeStatus: 'VAGUE',
            afterStatus: 'CLEAR',
            verification: v,
            citation: makeCite(c.text, c.start, c.end),
          });
          break;
        }
      }
    }
  }

  if (!promotions.length && !partial.length && !rejected.length) {
    if (isNonAnswer(replySource) || DEFERRAL_RE.test(replySource)) {
      rejected.push({
        targetType: 'reply',
        targetKey: 'general',
        label: 'Client reply',
        quote: replySource,
        reason: 'Reply uses subjective or non-committal wording without concrete requirements.',
        citation: makeCite(replySource, 0, replySource.length),
      });
    }
  }

  const totalBase = baselineParts.length;
  const clearBaseBefore = baselineParts.filter((b) => b.status === 'CLEAR').length;
  const totalWord = wordParts.length;
  const clearWordBefore = wordParts.filter((w) => w.status === 'CLEAR').length;

  const beforeClarity = computeClarity(clearBaseBefore, totalBase, clearWordBefore, totalWord);
  const afterClarity = computeClarity(
    Math.min(totalBase, clearBaseBefore + promotedSlotKeys.size),
    totalBase,
    Math.min(totalWord, clearWordBefore + promotedWordKeys.size),
    totalWord
  );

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
    version: 1,
    replyId: safeReplyId,
    turn: safeTurn,
    sourceLabel,
    replyText: replySource,
    promotions,
    partial,
    rejected,
    unverified: [],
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
    meta: { mode: 'local', provider: 'rules', model: null, selectedTypes },
  };
}

/**
 * Removes citations and answers contributed by a specific replyId so editing & re-scanning
 * that reply cleanly re-evaluates those slots without leaving stale facts behind.
 */
export function stripReplyContributions({
  replyId,
  wordAnswers = {},
  baselineAnswers = {},
  citations = {},
}) {
  if (!replyId) {
    return { wordAnswers, baselineAnswers, citations };
  }
  const nextWordAnswers = { ...wordAnswers };
  const nextBaselineAnswers = { ...baselineAnswers };
  const nextCitations = {};

  for (const [key, cite] of Object.entries(citations || {})) {
    if (cite?.replyId === replyId) {
      if (key.startsWith('word:')) {
        delete nextWordAnswers[key.slice('word:'.length)];
      } else if (key.startsWith('baseline:')) {
        delete nextBaselineAnswers[key.slice('baseline:'.length)];
      }
    } else {
      nextCitations[key] = cite;
    }
  }

  return {
    wordAnswers: nextWordAnswers,
    baselineAnswers: nextBaselineAnswers,
    citations: nextCitations,
  };
}

/**
 * Pure helper that merges a verified rescan result into Explode workspace state.
 */
export function applyRescanResult({
  rescanResult,
  wordAnswers = {},
  baselineAnswers = {},
  citations = {},
  replies = [],
}) {
  if (!rescanResult) {
    return { wordAnswers, baselineAnswers, citations, replies, clarityDiff: null };
  }

  const nextWordAnswers = { ...wordAnswers };
  const nextBaselineAnswers = { ...baselineAnswers };
  const nextCitations = { ...citations };

  for (const promo of rescanResult.promotions || []) {
    if (promo.targetType === 'baseline') {
      nextBaselineAnswers[promo.targetKey] = promo.answer;
      nextCitations[`baseline:${promo.targetKey}`] = promo.citation;
    } else if (promo.targetType === 'word') {
      nextWordAnswers[promo.targetKey] = promo.answer;
      nextCitations[`word:${promo.targetKey}`] = promo.citation;
    }
  }

  for (const partItem of rescanResult.partial || []) {
    if (partItem.targetType === 'baseline' && !nextBaselineAnswers[partItem.targetKey]) {
      nextBaselineAnswers[partItem.targetKey] = partItem.answer;
      nextCitations[`baseline:${partItem.targetKey}`] = partItem.citation;
    }
  }

  const replyRecord = {
    id: rescanResult.replyId,
    turn: rescanResult.turn,
    sourceLabel: rescanResult.sourceLabel,
    text: rescanResult.replyText,
    promotedCount: rescanResult.diff?.promotedCount ?? rescanResult.promotions?.length ?? 0,
    delta: rescanResult.diff?.delta ?? 0,
    beforeClarity: rescanResult.diff?.beforeClarity ?? 0,
    afterClarity: rescanResult.diff?.afterClarity ?? 0,
    createdAt: new Date().toISOString(),
  };

  const nextReplies = [...replies.filter((r) => r.id !== replyRecord.id), replyRecord].sort(
    (a, b) => (a.turn || 0) - (b.turn || 0)
  );

  const firstBefore =
    replies.length > 0 && typeof replies[0].beforeClarity === 'number'
      ? replies[0].beforeClarity
      : rescanResult.diff?.beforeClarity ?? 0;
  const latestAfter = rescanResult.diff?.afterClarity ?? firstBefore;
  const totalPromoted = nextReplies.reduce((sum, r) => sum + (r.promotedCount || 0), 0);

  return {
    wordAnswers: nextWordAnswers,
    baselineAnswers: nextBaselineAnswers,
    citations: nextCitations,
    replies: nextReplies,
    clarityDiff: {
      beforeClarity: firstBefore,
      afterClarity: latestAfter,
      delta: Math.max(0, latestAfter - firstBefore),
      promotedCount: totalPromoted,
      replyCount: nextReplies.length,
    },
  };
}

const IDEA_REPLIES_STORAGE_KEY = 'clearscope_idea_replies_v1';
const MAX_SAVED_IDEA_REPLIES = 50;

/**
 * Persists reply audit trail (replies, citations, clarityDiff) scoped strictly to a specific ideaId.
 */
export function saveIdeaReplyBundle(ideaId, bundle) {
  if (!ideaId || typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(IDEA_REPLIES_STORAGE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    const safeMap = map && typeof map === 'object' && !Array.isArray(map) ? map : {};
    safeMap[ideaId] = {
      replies: Array.isArray(bundle?.replies) ? bundle.replies : [],
      citations: bundle?.citations && typeof bundle.citations === 'object' ? bundle.citations : {},
      clarityDiff: bundle?.clarityDiff && typeof bundle.clarityDiff === 'object' ? bundle.clarityDiff : null,
      updatedAt: Date.now(),
    };
    const keys = Object.keys(safeMap);
    if (keys.length > MAX_SAVED_IDEA_REPLIES) {
      keys
        .sort((a, b) => (safeMap[a]?.updatedAt || 0) - (safeMap[b]?.updatedAt || 0))
        .slice(0, keys.length - MAX_SAVED_IDEA_REPLIES)
        .forEach((k) => delete safeMap[k]);
    }
    window.localStorage.setItem(IDEA_REPLIES_STORAGE_KEY, JSON.stringify(safeMap));
  } catch {
    /* ignore storage errors */
  }
}

/**
 * Loads saved reply audit trail for a specific ideaId, returning an empty bundle if none exists.
 */
export function loadIdeaReplyBundle(ideaId) {
  const empty = { replies: [], citations: {}, clarityDiff: null };
  if (!ideaId || typeof window === 'undefined') return empty;
  try {
    const raw = window.localStorage.getItem(IDEA_REPLIES_STORAGE_KEY);
    if (!raw) return empty;
    const map = JSON.parse(raw);
    const entry = map && typeof map === 'object' ? map[ideaId] : null;
    if (!entry || typeof entry !== 'object') return empty;
    return {
      replies: Array.isArray(entry.replies) ? entry.replies : [],
      citations: entry.citations && typeof entry.citations === 'object' ? entry.citations : {},
      clarityDiff: entry.clarityDiff && typeof entry.clarityDiff === 'object' ? entry.clarityDiff : null,
    };
  } catch {
    return empty;
  }
}

/**
 * Generates realistic English & Hinglish sample client replies tailored to the active project types.
 */
export function buildSampleReplies(model) {
  const types = Array.isArray(model?.selectedTypes) ? model.selectedTypes : [];
  if (types.includes('ecommerce')) {
    return [
      {
        label: 'E-commerce WhatsApp reply',
        text: 'We will use Stripe and Razorpay, around 150 products, flat-rate shipping, and GST inclusive pricing. Launch by Oct 15 with ₹45,000 budget, style like linear.app. I will send logo and photos, copy soon.',
      },
      {
        label: 'Follow-up turn #2',
        text: 'I will provide written copy, images, and logo by Friday. 2 revision rounds with Rahul signing off.',
      },
    ];
  }
  if (types.includes('webapp')) {
    return [
      {
        label: 'Web app Slack reply',
        text: 'Google login with admin and staff roles, Slack integration and Postgres database. Launch within 3 weeks, budget $4,000, style like vercel.com. 2 revision rounds with founder sign-off.',
      },
      {
        label: 'Follow-up turn #2',
        text: 'Client provides all copy, images, and brand assets. No hard deadline for phase 2.',
      },
    ];
  }
  return [
    {
      label: 'Client WhatsApp reply',
      text: 'We need Home, Menu, and Contact pages, launch by Oct 15, budget is ₹35,000, style like stripe.com. I will send logo and photos, copy later.',
    },
    {
      label: 'Hinglish reply (Turn #2)',
      text: 'Copy, images, aur logo sab client provide karega. 2 revision rounds with founder sign-off, Webflow CMS and Namecheap domain.',
    },
  ];
}
