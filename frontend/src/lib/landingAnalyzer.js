import { analyze as apiAnalyze } from '../api.js';

export const DEFAULT_LANDING_MESSAGE = 'Build a modern website quickly.';

export const SAMPLE_CHIPS = [
  {
    label: 'Cafe website',
    sample: 'Build a warm cafe website with online menu soon.',
  },
  {
    label: 'Real estate page',
    sample: 'Launch a luxury real estate page next month.',
  },
  {
    label: 'Online store',
    sample: 'Need an online store that converts fast.',
  },
];

// Vague terms (aligned with backend/src/lib/lexicon.js + Stitch sample prompts)
const VAGUE_TERMS = {
  timeline: [
    'as soon as possible',
    'at the earliest',
    'quick turnaround',
    'next month',
    'next week',
    'immediately',
    'urgently',
    'quickly',
    'fatafat',
    'urgent',
    'quick',
    'jaldi',
    'fast',
    'soon',
    'asap',
  ],
  style: [
    'user-friendly',
    'eye-catching',
    'good-looking',
    'professional',
    'minimalist',
    'simple sa',
    'attractive',
    'beautiful',
    'aesthetic',
    'polished',
    'creative',
    'standard',
    'badhiya',
    'minimal',
    'premium',
    'stylish',
    'elegant',
    'modern',
    'unique',
    'trendy',
    'catchy',
    'simple',
    'proper',
    'luxury',
    'clean',
    'sleek',
    'fancy',
    'basic',
    'accha',
    'achha',
    'sundar',
    'nice',
    'good',
    'warm',
    'mast',
  ],
  goal: [
    'high-converting',
    'converts',
    'convert',
    'scalable',
    'smooth',
    'better',
    'viral',
    'best',
  ],
  size: [
    'a bunch of',
    'couple of',
    'several',
    'zyada',
    'thoda',
    'small',
    'large',
    'many',
    'few',
    'big',
  ],
};

// Concrete clear matchers (aligned with backend/src/extractors/fallback.js + backend/src/lib/baseline.js)
const CLEAR_PATTERNS = [
  {
    baseline: 'scope',
    category: 'DELIVERABLE',
    re: /\b(landing pages?|web ?sites?|web pages?|web apps?|mobile apps?|e-?commerce (?:stores?|sites?)|online stores?|shopify stores?|stores?|portfolios?|dashboards?|logos?|branding|presentation sites?|redesign|mockups?|prototypes?|videos?|reels?|posters?|chatbots?|crm|apps?|page)\b/gi,
  },
  {
    baseline: 'scope',
    category: 'FEATURE',
    re: /\b(online menu|contact form|log-?in|sign[- ]?up|payments?|checkout|cart|booking|search|blog|newsletter|live chat|admin panel|cms|call[- ]to[- ]action|social media links?|google reviews|seo|analytics|dark mode|notifications?|menu)\b/gi,
  },
  {
    baseline: 'timeline',
    category: 'TIMELINE',
    re: /\b(\d{1,2}(?:st|nd|rd|th)?\s*(?:of\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s*\d{1,2}(?:st|nd|rd|th)?|\d{1,2}[/\-.]\d{1,2}(?:[/\-.]\d{2,4})?|(?:within|in|by)\s+\d+\s*(?:day|week|month|din|hafte|hafta|mahina|mahine)s?|\d+\s*(?:day|week|month|din|hafte|hafta|mahina|mahine)s?|by\s+(?:mon|tue|wed|thu|fri|sat|sun|tomorrow|today|end of)[a-z]*)\b/gi,
  },
  {
    baseline: 'budget',
    category: 'BUDGET',
    re: /([$\u20B9\u20AC\u00A3]\s?\d[\d,.]*)|\b(?:rs\.?|inr|usd|eur)\s?\d[\d,.]*|\b\d[\d,.]*\s?(?:k|lakh|lakhs|rupees|dollars|usd|inr)\b/gi,
  },
  {
    baseline: 'content',
    category: 'CONTENT',
    re: /\b(?:my|our)\s+(?:\w+\s+)?(?:logos?|photos?|images?|content|copy|text|branding|assets?)\b|\b(?:product photos|brand colors|photos|images|logo|copy)\b/gi,
  },
  {
    baseline: 'acceptance',
    category: 'ACCEPTANCE',
    re: /\b\d+\s+(?:rounds? of\s+)?revisions?\b|\bsign[- ]?off\b|\bapproval\b/gi,
  },
];

const VAGUE_ENTRIES = Object.entries(VAGUE_TERMS)
  .flatMap(([kind, terms]) => terms.map((term) => ({ term, kind })))
  .sort((a, b) => b.term.length - a.term.length);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const VAGUE_KIND_MAP = new Map(VAGUE_ENTRIES.map((e) => [e.term.toLowerCase(), e.kind]));
const VAGUE_RE = new RegExp(
  `(?<![\\p{L}\\p{N}])(${VAGUE_ENTRIES.map((e) => escapeRegex(e.term)).join('|')})(?![\\p{L}\\p{N}])`,
  'giu'
);

const VAGUE_CATEGORY_LABEL = {
  style: 'AESTHETIC',
  timeline: 'TIMELINE',
  goal: 'SUCCESS',
  size: 'SCOPE SIZE',
};

function templateQuestionForVague(term, kind, subject = 'this project') {
  const lower = term.toLowerCase();
  if (kind === 'timeline') {
    return {
      question: 'What exact date does this need to be live by?',
      chips: [{ label: 'Oct 15, 2026', icon: 'calendar_today' }],
      defaultResolution: 'Target launch: Oct 15, 2026',
    };
  }
  if (kind === 'size') {
    return {
      question: `Roughly how many pages or items does "${term}" mean for ${subject}?`,
      chips: [{ label: '5 core pages' }, { label: '10–12 items' }],
      defaultResolution: 'Scope size: 5 core pages',
    };
  }
  if (kind === 'goal') {
    return {
      question: `What measurable action defines "${term}" at launch?`,
      chips: [{ label: '3%+ checkout conversion' }, { label: 'Lead form signups' }],
      defaultResolution: 'Goal: Measurable checkout & lead conversion',
    };
  }
  // Style / Aesthetic
  if (['simple', 'simple sa', 'basic', 'clean', 'minimal', 'minimalist'].includes(lower)) {
    return {
      question: `Share 2 sites you like to define "${term}".`,
      chips: [{ label: 'linear.app' }, { label: 'stripe.com' }],
      defaultResolution: 'linear.app, stripe.com',
    };
  }
  return {
    question: 'Share 2 sites you like.',
    chips: [{ label: 'linear.app' }, { label: 'vercel.com' }],
    defaultResolution: 'linear.app, vercel.com',
  };
}

/**
 * Splits text into word/punctuation/whitespace tokens with word-level clear/vague spans.
 * Guarantees every word is wrapped in its own span so underline & SVG connectors bind tightly.
 */
function buildTokensFromSpans(text, spans) {
  const sorted = [...spans].sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  const kept = [];
  for (const s of sorted) {
    if (!kept.some((k) => s.start < k.end && k.start < s.end)) {
      kept.push(s);
    }
  }

  // Walk character ranges and split into individual words + whitespace/punctuation
  const pieces = [];
  let cursor = 0;
  for (const span of kept) {
    if (span.start > cursor) {
      pieces.push({ raw: text.slice(cursor, span.start), span: null });
    }
    pieces.push({ raw: text.slice(span.start, span.end), span });
    cursor = span.end;
  }
  if (cursor < text.length) {
    pieces.push({ raw: text.slice(cursor), span: null });
  }

  const tokens = [];
  let tokenIdx = 0;
  for (const piece of pieces) {
    // Split piece into alternating whitespace and non-whitespace word chunks
    const parts = piece.raw.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        tokens.push({ id: `tok-${tokenIdx++}`, text: part, isWord: false, kind: 'space' });
        continue;
      }
      // Separate trailing punctuation (e.g. "quickly." -> "quickly" + ".") so underline hits the word only
      const m = part.match(/^([("'“‘]*)([\p{L}\p{N}][\p{L}\p{N}'’\-/]*|[$\u20B9\u20AC\u00A3]\d[\d,.]*)([)"'”’.,!?;:]*)$/u);
      if (m) {
        if (m[1]) tokens.push({ id: `tok-${tokenIdx++}`, text: m[1], isWord: false, kind: 'punct' });
        tokens.push({
          id: `tok-${tokenIdx++}`,
          text: m[2],
          isWord: true,
          kind: piece.span ? piece.span.kind : 'plain',
          category: piece.span?.category || null,
          vagueId: piece.span?.vagueId || null,
          baseline: piece.span?.baseline || null,
        });
        if (m[3]) tokens.push({ id: `tok-${tokenIdx++}`, text: m[3], isWord: false, kind: 'punct' });
      } else {
        tokens.push({
          id: `tok-${tokenIdx++}`,
          text: part,
          isWord: /[\p{L}\p{N}]/u.test(part),
          kind: piece.span ? piece.span.kind : 'plain',
          category: piece.span?.category || null,
          vagueId: piece.span?.vagueId || null,
          baseline: piece.span?.baseline || null,
        });
      }
    }
  }
  return tokens;
}

/**
 * Deterministic local analyzer (used immediately while typing and as offline fallback).
 */
export function analyzeLandingLocally(rawText, selectedAnswers = {}) {
  const text = (rawText || '').trim() || DEFAULT_LANDING_MESSAGE;
  const spans = [];

  for (const matcher of CLEAR_PATTERNS) {
    for (const m of text.matchAll(matcher.re)) {
      spans.push({
        start: m.index,
        end: m.index + m[0].length,
        quote: m[0],
        kind: 'clear',
        category: matcher.category,
        baseline: matcher.baseline,
      });
    }
  }

  let vagueCounter = 0;
  for (const m of text.matchAll(VAGUE_RE)) {
    const term = m[1];
    const vagueKind = VAGUE_KIND_MAP.get(term.toLowerCase()) || 'style';
    const vagueId = `vague-${vagueCounter++}`;
    spans.push({
      start: m.index,
      end: m.index + term.length,
      quote: term,
      kind: 'vague',
      vagueKind,
      category: VAGUE_CATEGORY_LABEL[vagueKind] || 'AESTHETIC',
      baseline: vagueKind === 'timeline' ? 'timeline' : vagueKind === 'size' ? 'scope' : 'none',
      vagueId,
    });
  }

  // Deduplicate overlapping spans (longer span wins, or vague overrides plain)
  spans.sort((a, b) => (b.end - b.start) - (a.end - a.start));
  const kept = [];
  for (const s of spans) {
    if (!kept.some((k) => s.start < k.end && k.start < s.end)) {
      kept.push(s);
    }
  }
  kept.sort((a, b) => a.start - b.start);

  const tokens = buildTokensFromSpans(text, kept);
  const clearItems = kept.filter((s) => s.kind === 'clear');
  const vagueItems = kept.filter((s) => s.kind === 'vague');

  const primaryDeliverable = clearItems.find((i) => i.baseline === 'scope')?.quote || 'project';
  const subject = `the ${primaryDeliverable.toLowerCase()}`;

  // Order questions cleanly (timeline first when present, matching Stitch Step 3)
  const orderedVague = [...vagueItems].sort((a, b) => {
    const score = (v) => (v.vagueKind === 'timeline' ? 0 : v.vagueKind === 'style' ? 1 : 2);
    return score(a) - score(b);
  });

  const questions = orderedVague.map((v) => {
    const tpl = templateQuestionForVague(v.quote, v.vagueKind, subject);
    return {
      id: v.vagueId,
      vagueId: v.vagueId,
      word: v.quote,
      category: v.category,
      vagueKind: v.vagueKind,
      baseline: v.baseline,
      question: tpl.question,
      chips: tpl.chips,
      defaultResolution: tpl.defaultResolution,
      selectedAnswer: selectedAnswers[v.vagueId] || null,
    };
  });

  // Fallback question if user typed no vague words at all
  if (questions.length === 0) {
    questions.push({
      id: 'vague-default',
      vagueId: null,
      word: primaryDeliverable,
      category: 'CONTENT',
      vagueKind: 'content',
      baseline: 'content',
      question: `Who will provide copy, images, and logo assets for ${subject}?`,
      chips: [{ label: 'Client provides all' }, { label: 'Copywriting needed' }],
      defaultResolution: 'Client provides assets',
      selectedAnswer: selectedAnswers['vague-default'] || null,
    });
  }

  return assembleLandingResult({
    text,
    tokens,
    kept,
    questions,
    selectedAnswers,
    sourceMode: 'local',
  });
}

/**
 * Merges an optional live /api/analyze response into the exact structure needed by the landing page.
 */
export function mapApiResultToLanding(rawText, apiData, selectedAnswers = {}) {
  const text = apiData?.source || (rawText || '').trim() || DEFAULT_LANDING_MESSAGE;
  const items = Array.isArray(apiData?.items) ? apiData.items : [];

  let vagueCounter = 0;
  const spans = items
    .filter((i) => Number.isInteger(i.start) && Number.isInteger(i.end) && i.end > i.start)
    .map((i) => {
      const isVague = i.status === 'unclear';
      const vagueKind = i.vague?.kind || (i.baseline === 'timeline' ? 'timeline' : 'style');
      const vagueId = isVague ? `vague-${vagueCounter++}` : null;
      return {
        start: i.start,
        end: i.end,
        quote: i.quote,
        itemId: i.id,
        kind: isVague ? 'vague' : 'clear',
        vagueKind,
        category: isVague
          ? VAGUE_CATEGORY_LABEL[vagueKind] || 'UNCLEAR'
          : (i.category || 'DELIVERABLE').toUpperCase(),
        baseline: i.baseline || 'none',
        vagueId,
      };
    });

  // If backend returned no items at all (e.g., unusual short string), fall back cleanly
  if (spans.length === 0) {
    return analyzeLandingLocally(text, selectedAnswers);
  }

  const tokens = buildTokensFromSpans(text, spans);
  const vagueItems = spans.filter((s) => s.kind === 'vague');
  const clearItems = spans.filter((s) => s.kind === 'clear');
  const primaryDeliverable = clearItems.find((i) => i.baseline === 'scope')?.quote || 'project';

  const orderedVague = [...vagueItems].sort((a, b) => {
    const score = (v) => (v.vagueKind === 'timeline' ? 0 : v.vagueKind === 'style' ? 1 : 2);
    return score(a) - score(b);
  });

  const questions = orderedVague.map((v) => {
    const apiQ = (apiData.questions || []).find((q) => q.linkedTo?.itemId === v.itemId);
    const tpl = templateQuestionForVague(v.quote, v.vagueKind, `the ${primaryDeliverable.toLowerCase()}`);
    return {
      id: v.vagueId,
      vagueId: v.vagueId,
      word: v.quote,
      category: v.category,
      vagueKind: v.vagueKind,
      baseline: v.baseline,
      question: apiQ?.text || tpl.question,
      chips: tpl.chips,
      defaultResolution: tpl.defaultResolution,
      selectedAnswer: selectedAnswers[v.vagueId] || null,
    };
  });

  if (questions.length === 0) {
    const firstMissingQ = (apiData.questions || [])[0];
    questions.push({
      id: 'vague-default',
      vagueId: null,
      word: primaryDeliverable,
      category: 'BASELINE',
      vagueKind: 'content',
      baseline: firstMissingQ?.linkedTo?.key || 'content',
      question: firstMissingQ?.text || `Who will provide copy and visual assets for the ${primaryDeliverable}?`,
      chips: [{ label: 'Client provides all' }, { label: 'Copywriting needed' }],
      defaultResolution: 'Client provides assets',
      selectedAnswer: selectedAnswers['vague-default'] || null,
    });
  }

  return assembleLandingResult({
    text,
    tokens,
    kept: spans,
    questions,
    selectedAnswers,
    sourceMode: apiData?.meta?.mode || 'api',
  });
}

function assembleLandingResult({ text, tokens, kept, questions, selectedAnswers, sourceMode }) {
  const clearItems = kept.filter((s) => s.kind === 'clear');
  const vagueItems = kept.filter((s) => s.kind === 'vague');

  const hasClear = (key) => clearItems.some((i) => i.baseline === key);
  const hasVague = (key) => vagueItems.some((i) => i.baseline === key);
  const hasAnswered = (key) =>
    questions.some((q) => q.baseline === key && Boolean(selectedAnswers[q.id]));

  const statusFor = (key) => {
    if (hasClear(key) || hasAnswered(key)) return 'Clear';
    if (hasVague(key)) return 'Vague';
    return 'Missing';
  };

  const baseline = [
    { key: 'scope', label: 'Scope', status: statusFor('scope') },
    { key: 'timeline', label: 'Timeline', status: statusFor('timeline') },
    { key: 'content', label: 'Content & assets', status: statusFor('content') },
    { key: 'acceptance', label: 'Definition of done', status: statusFor('acceptance') },
    { key: 'budget', label: 'Budget', status: statusFor('budget') },
  ];

  const clearCount = baseline.filter((b) => b.status === 'Clear').length;
  const clarityPct = Math.round((clearCount / baseline.length) * 100);

  // Build classification cards for Step 2 (up to 4 most meaningful items, clear + vague in order)
  const classifications = kept.slice(0, 4).map((item, idx) => ({
    id: item.vagueId || `clear-${idx}`,
    vagueId: item.vagueId || null,
    word: item.quote,
    kind: item.kind,
    badge: item.kind === 'vague' ? `VAGUE · ${item.category}` : `CLEAR · ${item.category}`,
  }));

  // Derive Brief sections for Step 5
  const scopeItems = clearItems.filter((i) => i.baseline === 'scope').map((i) => i.quote);
  const scopeLabel = scopeItems.length
    ? `${scopeItems.join(', ')} (traced from "${scopeItems[0]}")`
    : 'To be confirmed';

  const timelineQ = questions.find((q) => q.vagueKind === 'timeline' || q.baseline === 'timeline');
  const timelineClear = clearItems.find((i) => i.baseline === 'timeline');
  const timelineValue = timelineClear
    ? `${timelineClear.quote} (stated in message)`
    : timelineQ
      ? `${timelineQ.selectedAnswer ? `Target launch: ${timelineQ.selectedAnswer}` : timelineQ.defaultResolution} (from "${timelineQ.word}")`
      : 'To be confirmed';

  const styleQ = questions.find((q) => q.vagueKind === 'style');
  const styleValue = styleQ
    ? `${styleQ.selectedAnswer || styleQ.defaultResolution} (from "${styleQ.word}")`
    : 'Not specified';

  const openGaps = baseline.filter((b) => b.status === 'Missing').map((b) => b.label);

  const brief = {
    originalRequest: text,
    scope: scopeLabel,
    timeline: timelineValue,
    visualReferences: styleValue,
    openGaps,
  };

  const markdown = `# Project Brief

**Clarity:** ${clarityPct}% (${clearCount} / ${baseline.length} Baseline Areas Clear)

## 1. Original Request
> "${brief.originalRequest}"

## 2. Scope & Deliverables
${brief.scope}

## 3. Timeline
${brief.timeline}

## 4. Visual References
${brief.visualReferences}

## 5. Open Gaps (${brief.openGaps.length})
${brief.openGaps.length ? brief.openGaps.map((g) => `- ${g}`).join('\n') : '- None — all 5 baseline areas confirmed.'}

---
*Generated by ClearScope — Every requirement traced to the words that started it.*
`;

  return {
    text,
    tokens,
    classifications,
    questions,
    baseline,
    clearCount,
    clarityPct,
    brief,
    markdown,
    sourceMode,
  };
}

/**
 * Calls ClearScope's real /api/analyze endpoint when the backend is available,
 * and falls back silently to local deterministic rules if offline.
 */
export async function analyzeLandingWithFallback(rawText, selectedAnswers = {}, backendOnline = false, signal) {
  const local = analyzeLandingLocally(rawText, selectedAnswers);
  if (!backendOnline) return local;
  try {
    const apiData = await apiAnalyze(local.text, signal);
    return mapApiResultToLanding(local.text, apiData, selectedAnswers);
  } catch {
    return local;
  }
}

