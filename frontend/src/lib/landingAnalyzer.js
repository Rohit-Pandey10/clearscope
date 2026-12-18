import { analyze as apiAnalyze } from '../api.js';
import { validateLogicalConstraints, verifyAnswer } from './answerCheck.js';
import {
  getSlotById,
  getSlotsForTypes,
  normalizeProjectTypes,
} from './slots.js';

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

// Vague terms mapped to the 6 canonical Step 2 categories
const VAGUE_TERMS = {
  TIMELINE: [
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
  AESTHETIC: [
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
  BUDGET: [
    'budget-friendly',
    'low budget',
    'inexpensive',
    'kam budget',
    'affordable',
    'reasonable',
    'economical',
    'sasta',
    'cheap',
  ],
  CONTENT: [
    'some content',
    'some images',
    'some photos',
    'some text',
    'placeholder',
  ],
  SCOPE: [
    'high-converting',
    'a bunch of',
    'couple of',
    'something',
    'converts',
    'scalable',
    'several',
    'convert',
    'smooth',
    'better',
    'things',
    'viral',
    'small',
    'large',
    'zyada',
    'thoda',
    'stuff',
    'many',
    'best',
    'few',
    'big',
  ],
};

// Concrete clear patterns (aligned with backend/src/extractors/fallback.js + backend/src/lib/baseline.js)
const CLEAR_PATTERNS = [
  {
    baseline: 'scope',
    category: 'DELIVERABLE',
    re: /\b(landing pages?|web ?sites?|web pages?|web apps?|mobile apps?|e-?commerce (?:stores?|sites?)|online stores?|shopify stores?|stores?|portfolios?|dashboards?|logos?|branding|presentation sites?|redesign|mockups?|prototypes?|videos?|reels?|posters?|chatbots?|crm|apps?)\b/gi,
  },
  {
    baseline: 'scope',
    category: 'SCOPE',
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
    re: /([$\u20B9\u20AC\u00A3]\s?\d[\d,.]*(?:\s?[kKmM]\b)?)|\b(?:rs\.?|inr|usd|eur)\s?\d[\d,.]*(?:\s?[kKmM]\b)?|\b\d[\d,.]*\s?(?:k|lakh|lakhs|crore|crores|million|rupees|dollars|usd|inr)\b|\bbudget\s+(?:is\s+|of\s+|around\s+|approx\.?\s+|at\s+)?\d[\d,.]*(?:\s?[kKmM]\b)?(?!\s*(?:m|mo|mos|months?|min|mins|minutes?|w|wk|wks|weeks?|d|days?|y|yr|yrs|years?|h|hr|hrs|hours?|pages?|screens?|users?|products?|items?|skus?|revisions?|rounds?)\b)/gi,
  },
  {
    baseline: 'content',
    category: 'CONTENT',
    re: /\b(?:my|our)\s+(?:\w+\s+)?(?:logos?|photos?|images?|content|copy|text|branding|assets?)\b|\b(?:product photos|brand colors|photos|images|logo|copy)\b/gi,
  },
  {
    baseline: 'acceptance',
    category: 'SCOPE',
    re: /\b\d+\s+(?:rounds? of\s+)?revisions?\b|\bsign[- ]?off\b|\bapproval\b/gi,
  },
];

// Conservative local matchers for domain-specific slots (only applied when that slot is active).
const DOMAIN_CLEAR_PATTERNS = {
  page_count: /\b(\d+\s*(?:pages?|sections?)|one[- ]?page|single[- ]?page)\b/gi,
  cms_editing: /\b(wordpress|webflow|sanity|contentful|strapi|framer|squarespace|wix|ghost)\b/gi,
  domain_hosting: /\b(godaddy|namecheap|cloudflare|vercel|netlify|cpanel|aws|digitalocean|(?:my|our)\s+domain|(?:my|our)\s+hosting)\b/gi,
  copy_provider: /\b((?:i|we)(?:'ll| will)\s+(?:write|provide|supply)\s+(?:the\s+)?(?:copy|text|headlines?)|copywriting\s+included|(?:my|our)\s+copy\s+is\s+ready)\b/gi,
  auth_method: /\b(google\s+(?:login|auth|oauth|sign[- ]?in)|github\s+login|oauth|saml|sso|magic\s+links?|email\s*(?:\/|and|\+)\s*password|clerk|auth0|firebase\s+auth|2fa|mfa)\b/gi,
  user_roles: /\b(admin\s+and\s+(?:staff|users?|clients?|members?|viewers?)|rbac|role[- ]?based|multi[- ]?tenant|read[- ]?only\s+(?:users?|roles?))\b/gi,
  api_integrations: /\b(zapier|hubspot|salesforce|twilio|sendgrid|mailchimp|google\s+calendar|calendly|slack\s+integration|webhooks?|rest\s+api)\b/gi,
  admin_data_needs: /\b(postgres(?:ql)?|mongodb|supabase|csv\s+export|audit\s+log|data\s+migration)\b/gi,
  payment_gateway: /\b(stripe|paypal|razorpay|square|shopify\s+payments|braintree|adyen|upi|apple\s+pay|google\s+pay|cash\s+on\s+delivery)\b/gi,
  catalog_size: /\b(\d+\+?\s*(?:products?|skus?|items?)|under\s+\d+\s*(?:products?|skus?))\b/gi,
  shipping_rules: /\b(flat[- ]?rate\s+shipping|free\s+shipping(?:\s+over\s+[$₹€£]?\d[\d,.]*)?|fedex|usps|dhl|shiprocket|local\s+pickup|international\s+shipping|domestic\s+shipping)\b/gi,
  tax_rules: /\b(gst|vat|sales\s+tax|tax[- ]?inclusive|tax[- ]?exclusive|stripe\s+tax|avalara)\b/gi,
  mobile_platforms: /\b(ios\s+and\s+android|android\s+and\s+ios|ios\s+only|android\s+only|ios|android|iphone|ipad)\b/gi,
  native_vs_cross: /\b(react\s+native|flutter|expo|swift(?:ui)?|kotlin|capacitor|ionic|cross[- ]?platform|native\s+(?:ios|android|apps?))\b/gi,
  app_store_publishing: /\b(apple\s+developer|google\s+play\s+(?:console|account)|app\s+store\s+(?:account|submission)|play\s+store|app\s+store|testflight)\b/gi,
  push_and_backend: /\b(push\s+notifications?|fcm|apns|onesignal|offline\s+(?:mode|support)|firebase|existing\s+(?:api|backend))\b/gi,
};

const VAGUE_ENTRIES = Object.entries(VAGUE_TERMS)
  .flatMap(([category, terms]) => terms.map((term) => ({ term, category })))
  .sort((a, b) => b.term.length - a.term.length);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const VAGUE_CAT_MAP = new Map(VAGUE_ENTRIES.map((e) => [e.term.toLowerCase(), e.category]));
const VAGUE_RE = new RegExp(
  `(?<![\\p{L}\\p{N}])(${VAGUE_ENTRIES.map((e) => escapeRegex(e.term)).join('|')})(?![\\p{L}\\p{N}])`,
  'giu'
);

const MAX_TRACE_BOXES = 6;
const MAX_QUESTION_CARDS = 4;

function baselineForVagueCategory(category) {
  if (category === 'TIMELINE') return 'timeline';
  if (category === 'BUDGET') return 'budget';
  if (category === 'CONTENT') return 'content';
  if (category === 'SCOPE') return 'scope';
  return 'none';
}

function normalizeCategory(raw) {
  const up = String(raw || '').toUpperCase();
  if (['AESTHETIC', 'TIMELINE', 'DELIVERABLE', 'BUDGET', 'CONTENT', 'SCOPE'].includes(up)) {
    return up;
  }
  if (up === 'STYLE') return 'AESTHETIC';
  if (up === 'DATE') return 'TIMELINE';
  if (up === 'FEATURE' || up === 'SIZE' || up === 'GOAL' || up === 'ACCEPTANCE') return 'SCOPE';
  return 'SCOPE';
}

function templateQuestionForVague(word, category) {
  const cat = normalizeCategory(category);
  if (cat === 'TIMELINE') {
    return {
      question: `You mentioned “${word}”. What exact date does this need to be live by, and what is driving that date?`,
      chips: [{ label: 'In 30 days', icon: 'calendar_today' }, { label: 'Within 2 weeks', icon: 'calendar_today' }],
      defaultResolution: 'Target launch: In 30 days',
    };
  }
  if (cat === 'AESTHETIC') {
    return {
      question: `To make “${word}” concrete, could you share 2–3 examples you like?`,
      chips: [{ label: 'linear.app' }, { label: 'vercel.com' }],
      defaultResolution: 'linear.app, vercel.com',
    };
  }
  if (cat === 'CONTENT') {
    return {
      question: 'Who will provide the copy, images and logo?',
      chips: [{ label: 'Client provides all' }, { label: 'Need copy & stock assets' }],
      defaultResolution: 'Client provides all',
    };
  }
  if (cat === 'BUDGET') {
    return {
      question: 'What is the maximum budget, and what does it include?',
      chips: [{ label: '$1,500–$3,000' }, { label: '$3,000–$5,000' }],
      defaultResolution: '$1,500–$3,000',
    };
  }
  return {
    question: `Which pages or features are included in “${word}”?`,
    chips: [{ label: 'Landing + contact form' }, { label: 'Multi-page + CMS' }],
    defaultResolution: 'Landing + contact form',
  };
}

function capAndOrderSpans(spans) {
  // Deduplicate overlapping spans (longer span wins)
  const byLen = [...spans].sort((a, b) => (b.end - b.start) - (a.end - a.start));
  const deduped = [];
  for (const s of byLen) {
    if (!deduped.some((k) => s.start < k.end && k.start < s.end)) {
      deduped.push(s);
    }
  }

  // Prioritize vague words first, then deliverables/clear terms, capped at 6
  const priority = (s) => {
    if (s.kind === 'vague') return 0;
    if (s.category === 'DELIVERABLE') return 1;
    if (s.category === 'BUDGET' || s.category === 'TIMELINE') return 2;
    return 3;
  };
  const capped = deduped
    .sort((a, b) => priority(a) - priority(b) || a.start - b.start)
    .slice(0, MAX_TRACE_BOXES)
    .sort((a, b) => a.start - b.start);

  // Assign stable spanIds and vagueIds in left-to-right display order
  let vIdx = 0;
  return capped.map((s, idx) => ({
    ...s,
    spanId: `span-${idx}`,
    vagueId: s.kind === 'vague' ? `vague-${vIdx++}` : null,
  }));
}

/**
 * Splits text into word/punctuation/whitespace tokens with word-level clear/vague spans.
 * Guarantees every word is wrapped in its own span so underline & SVG connectors bind tightly.
 */
function buildTokensFromSpans(text, spans) {
  const pieces = [];
  let cursor = 0;
  for (const span of spans) {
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
    const parts = piece.raw.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        tokens.push({ id: `tok-${tokenIdx++}`, text: part, isWord: false, kind: 'space' });
        continue;
      }
      const m = part.match(/^([("'“‘]*)([\p{L}\p{N}][\p{L}\p{N}'’\-/]*|[$\u20B9\u20AC\u00A3]\d[\d,.]*)([)"'”’.,!?;:]*)$/u);
      if (m) {
        if (m[1]) tokens.push({ id: `tok-${tokenIdx++}`, text: m[1], isWord: false, kind: 'punct' });
        tokens.push({
          id: `tok-${tokenIdx++}`,
          text: m[2],
          isWord: true,
          kind: piece.span ? piece.span.kind : 'plain',
          category: piece.span?.category || null,
          spanId: piece.span?.spanId || null,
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
          spanId: piece.span?.spanId || null,
          vagueId: piece.span?.vagueId || null,
          baseline: piece.span?.baseline || null,
        });
      }
    }
  }
  return tokens;
}

export function buildLocalCustomSlots(rawCustomType) {
  const customType = String(rawCustomType ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
  const alnum = (customType.match(/[\p{L}\p{N}]/gu) || []).length;
  if (alnum < 2) return [];
  const groupHeading = `${customType} specific`;
  return [
    {
      id: 'custom_core_workflow',
      key: 'custom_core_workflow',
      label: `${customType} core workflow`,
      shortLabel: 'Core workflow',
      question: `What are the 2–3 must-have user flows or actions for this ${customType} in v1?`,
      group: 'custom',
      groupHeading,
      customType,
      risk: 3,
      baselineArea: 'scope',
      hints: ['workflow', 'flow', 'features', 'mvp'],
      chips: ['Single core user flow', 'Admin + end-user flows', 'Interactive prototype first'],
    },
    {
      id: 'custom_integrations',
      key: 'custom_integrations',
      label: 'Tools & integrations',
      shortLabel: 'Integrations',
      question: `Does this ${customType} need to connect with any existing tools, APIs, or data sources?`,
      group: 'custom',
      groupHeading,
      customType,
      risk: 2,
      baselineArea: 'scope',
      hints: ['api', 'integration', 'database', 'webhook'],
      chips: ['Standalone (no external APIs)', 'Connects to 1–2 existing APIs', 'Needs database + export'],
    },
    {
      id: 'custom_deployment',
      key: 'custom_deployment',
      label: 'Delivery & hosting target',
      shortLabel: 'Delivery & hosting',
      question: `How and where will this ${customType} be hosted, packaged, or handed off at launch?`,
      group: 'custom',
      groupHeading,
      customType,
      risk: 2,
      baselineArea: 'acceptance',
      hints: ['hosting', 'deploy', 'cloud', 'handoff'],
      chips: ['Deploy to client cloud account', 'Managed cloud + GitHub repo', 'Source handoff + setup docs'],
    },
  ];
}

function collectLocalSpans(text) {
  const spans = [];
  for (const matcher of CLEAR_PATTERNS) {
    for (const m of text.matchAll(matcher.re)) {
      // Include preceding minus sign if present so negative budgets/durations aren't marked CLEAR
      const start = m.index > 0 && text[m.index - 1] === '-' ? m.index - 1 : m.index;
      const quote = text.slice(start, m.index + m[0].length);
      const constraint = validateLogicalConstraints({ answerText: quote, baselineKey: matcher.baseline });
      spans.push({
        start,
        end: m.index + m[0].length,
        quote,
        kind: constraint.ok ? 'clear' : 'vague',
        category: matcher.category,
        baseline: matcher.baseline,
        constraintReason: constraint.ok ? null : constraint.reason,
      });
    }
  }
  for (const m of text.matchAll(VAGUE_RE)) {
    const term = m[1];
    const category = VAGUE_CAT_MAP.get(term.toLowerCase()) || 'AESTHETIC';
    spans.push({
      start: m.index,
      end: m.index + term.length,
      quote: term,
      kind: 'vague',
      category,
      baseline: baselineForVagueCategory(category),
    });
  }
  return spans;
}

function collectDomainSlotQuotes(text, activeSlots) {
  const quotesBySlot = new Map();
  for (const slot of activeSlots) {
    if (slot.group === 'universal') continue;
    const re = DOMAIN_CLEAR_PATTERNS[slot.id];
    if (!re) continue;
    re.lastIndex = 0;
    const found = [];
    for (const m of text.matchAll(re)) {
      if (m[0] && !found.includes(m[0])) found.push(m[0]);
    }
    if (found.length) quotesBySlot.set(slot.id, found);
  }
  return quotesBySlot;
}

/**
 * Deterministic local analyzer (used immediately while typing and as offline fallback).
 */
export function analyzeLandingLocally(rawText, selectedAnswers = {}, options = {}) {
  const text = (rawText || '').trim() || DEFAULT_LANDING_MESSAGE;
  const projectTypeDetection = { types: [], confidence: 'none' };
  const selectedTypes = Array.isArray(options?.projectTypes)
    ? normalizeProjectTypes(options.projectTypes)
    : [];
  const customProjectType =
    typeof options?.customProjectType === 'string' ? options.customProjectType.trim() : '';
  const customSlots =
    Array.isArray(options?.customSlots) && options.customSlots.length
      ? options.customSlots
      : customProjectType
        ? buildLocalCustomSlots(customProjectType)
        : [];
  const activeSlots = [...getSlotsForTypes(selectedTypes), ...customSlots];
  const domainQuotesBySlot = collectDomainSlotQuotes(text, activeSlots);

  let rawSpans = collectLocalSpans(text);

  // Fallback: if nothing in dictionary matched, mark the whole phrase VAGUE · SCOPE
  if (rawSpans.length === 0) {
    rawSpans = [
      {
        start: 0,
        end: text.length,
        quote: text,
        kind: 'vague',
        category: 'SCOPE',
        baseline: 'scope',
      },
    ];
  }

  const kept = capAndOrderSpans(rawSpans);
  const tokens = buildTokensFromSpans(text, kept);
  const vagueItems = kept.filter((s) => s.kind === 'vague');

  // Order question cards (timeline first when present, max 4 cards)
  const orderedVague = [...vagueItems]
    .sort((a, b) => {
      const score = (v) => (v.category === 'TIMELINE' ? 0 : v.category === 'AESTHETIC' ? 1 : 2);
      return score(a) - score(b);
    })
    .slice(0, MAX_QUESTION_CARDS);

  const questions = orderedVague.map((v) => {
    const tpl = templateQuestionForVague(v.quote, v.category);
    return {
      id: v.vagueId,
      spanId: v.spanId,
      vagueId: v.vagueId,
      word: v.quote,
      category: v.category,
      baseline: v.baseline,
      question: tpl.question,
      chips: tpl.chips,
      defaultResolution: tpl.defaultResolution,
      selectedAnswer: selectedAnswers[v.vagueId] || null,
    };
  });

  return assembleLandingResult({
    text,
    tokens,
    kept,
    questions,
    selectedAnswers,
    sourceMode: 'local',
    activeSlots,
    selectedTypes,
    projectTypeDetection,
    domainQuotesBySlot,
  });
}

/**
 * Merges an optional live /api/analyze response with local dictionary word extraction.
 */
export function mapApiResultToLanding(rawText, apiData, selectedAnswers = {}, options = {}) {
  const text = apiData?.source || (rawText || '').trim() || DEFAULT_LANDING_MESSAGE;
  const items = Array.isArray(apiData?.items) ? apiData.items : [];
  const projectTypeDetection = apiData?.projectTypeDetection || {
    types: Array.isArray(apiData?.detectedTypes) ? normalizeProjectTypes(apiData.detectedTypes) : [],
    confidence: Array.isArray(apiData?.detectedTypes) && apiData.detectedTypes.length ? 'medium' : 'none',
  };
  const selectedTypes = Array.isArray(options?.projectTypes)
    ? normalizeProjectTypes(options.projectTypes)
    : Array.isArray(apiData?.selectedTypes)
      ? normalizeProjectTypes(apiData.selectedTypes)
      : [];
  const customProjectType =
    typeof options?.customProjectType === 'string'
      ? options.customProjectType.trim()
      : typeof apiData?.customProjectType === 'string'
        ? apiData.customProjectType.trim()
        : '';
  const apiCustomSlots =
    Array.isArray(apiData?.customSlots) &&
    apiData.customSlots.length > 0 &&
    (!customProjectType || !apiData.customProjectType || apiData.customProjectType === customProjectType)
      ? apiData.customSlots
      : [];
  const customSlots =
    Array.isArray(options?.customSlots) && options.customSlots.length
      ? options.customSlots
      : apiCustomSlots.length
        ? apiCustomSlots
        : customProjectType
          ? buildLocalCustomSlots(customProjectType)
          : [];
  const activeSlots = [...getSlotsForTypes(selectedTypes), ...customSlots];

  const apiBaselineByKey = new Map(
    (Array.isArray(apiData?.baseline) ? apiData.baseline : []).map((b) => [b.key || b.id, b])
  );
  const apiBriefByKey = new Map(
    (Array.isArray(apiData?.brief?.sections) ? apiData.brief.sections : []).map((s) => [s.key || s.id, s])
  );

  const apiSpans = items
    .filter(
      (i) =>
        Number.isInteger(i.start) &&
        Number.isInteger(i.end) &&
        i.end > i.start &&
        i.quote.trim().split(/\s+/).length <= 4
    )
    .map((i) => {
      const isVague = i.status === 'unclear';
      const cat = normalizeCategory(
        isVague ? i.vague?.kind || i.category : i.category || 'DELIVERABLE'
      );
      return {
        start: i.start,
        end: i.end,
        quote: i.quote,
        itemId: i.id,
        kind: isVague ? 'vague' : 'clear',
        category: cat,
        baseline: i.baseline || (isVague ? baselineForVagueCategory(cat) : 'scope'),
      };
    });

  const localSpans = collectLocalSpans(text);
  let combined = [...apiSpans, ...localSpans];

  if (combined.length === 0) {
    combined = [
      {
        start: 0,
        end: text.length,
        quote: text,
        kind: 'vague',
        category: 'SCOPE',
        baseline: 'scope',
      },
    ];
  }

  const kept = capAndOrderSpans(combined);
  const tokens = buildTokensFromSpans(text, kept);
  const vagueItems = kept.filter((s) => s.kind === 'vague');

  const orderedVague = [...vagueItems]
    .sort((a, b) => {
      const score = (v) => (v.category === 'TIMELINE' ? 0 : v.category === 'AESTHETIC' ? 1 : 2);
      return score(a) - score(b);
    })
    .slice(0, MAX_QUESTION_CARDS);

  const questions = orderedVague.map((v) => {
    const apiQ = v.itemId
      ? (apiData.questions || []).find((q) => q.linkedTo?.itemId === v.itemId)
      : null;
    const tpl = templateQuestionForVague(v.quote, v.category);
    return {
      id: v.vagueId,
      spanId: v.spanId,
      vagueId: v.vagueId,
      word: v.quote,
      category: v.category,
      baseline: v.baseline,
      question: apiQ?.text || tpl.question,
      chips: tpl.chips,
      defaultResolution: tpl.defaultResolution,
      selectedAnswer: selectedAnswers[v.vagueId] || null,
    };
  });

  // Collect verified quotes for domain-specific slots from backend response (falling back to local match only if backend didn't return that slot)
  const domainQuotesBySlot = new Map();
  for (const slot of activeSlots) {
    if (slot.group === 'universal') continue;
    const apiEntry = apiBaselineByKey.get(slot.id);
    if (apiEntry) {
      if (apiEntry.status === 'covered') {
        const briefSec = apiBriefByKey.get(slot.id);
        const quoteVal = briefSec?.value && briefSec.value !== 'To be confirmed' ? [briefSec.value] : [];
        const matchedQuotes = items
          .filter((it) => it.baseline === slot.id && it.status === 'confirmed')
          .map((it) => it.quote);
        domainQuotesBySlot.set(slot.id, matchedQuotes.length ? matchedQuotes : quoteVal);
      }
    } else {
      const localMap = collectDomainSlotQuotes(text, [slot]);
      if (localMap.has(slot.id)) domainQuotesBySlot.set(slot.id, localMap.get(slot.id));
    }
  }

  return assembleLandingResult({
    text,
    tokens,
    kept,
    questions,
    selectedAnswers,
    sourceMode: apiData?.meta?.mode || 'api',
    activeSlots,
    selectedTypes,
    projectTypeDetection,
    domainQuotesBySlot,
    apiBaselineByKey,
  });
}

const BASELINE_MISSING_QUESTIONS = {
  scope: {
    category: 'SCOPE',
    question: 'What exact pages, screens, or core features are in scope for launch?',
    chips: [{ label: '5-page marketing site' }, { label: 'Landing + checkout' }],
  },
  timeline: {
    category: 'TIMELINE',
    question: 'What exact target launch date are you aiming for, and is anything driving it?',
    chips: [{ label: 'In 4 weeks', icon: 'calendar_today' }, { label: 'End of next month', icon: 'calendar_today' }],
  },
  content: {
    category: 'CONTENT & ASSETS',
    question: 'Who is providing the copy, logo, brand assets, and photography — and when will they be ready?',
    chips: [{ label: 'Client provides all copy & assets' }, { label: 'Need copywriting included' }],
  },
  acceptance: {
    category: 'DEFINITION OF DONE',
    question: 'How many revision rounds are included, and who gives final sign-off before launch?',
    chips: [{ label: '2 revision rounds · founder sign-off' }, { label: '1 round · team review' }],
  },
  budget: {
    category: 'BUDGET',
    question: 'What is the target budget range or hard ceiling for this project?',
    chips: [{ label: '$3k – $5k' }, { label: '$5k – $10k' }],
  },
};

function assembleLandingResult({
  text,
  tokens,
  kept,
  questions,
  selectedAnswers,
  sourceMode,
  activeSlots = getSlotsForTypes([]),
  selectedTypes = [],
  projectTypeDetection = null,
  domainQuotesBySlot = new Map(),
  apiBaselineByKey = new Map(),
}) {
  const clearItems = kept.filter((s) => s.kind === 'clear');
  const vagueItems = kept.filter((s) => s.kind === 'vague');

  const hasClear = (key) => {
    const apiEntry = apiBaselineByKey.get(key);
    if (apiEntry && apiEntry.group !== 'universal') {
      return apiEntry.status === 'covered';
    }
    if (clearItems.some((i) => i.baseline === key)) return true;
    const domainQuotes = domainQuotesBySlot.get(key);
    return Array.isArray(domainQuotes) && domainQuotes.length > 0;
  };
  const hasVague = (key) => {
    const apiEntry = apiBaselineByKey.get(key);
    if (apiEntry && apiEntry.group !== 'universal') {
      return apiEntry.status === 'unclear';
    }
    return vagueItems.some((i) => i.baseline === key);
  };

  const missingQuestions = activeSlots
    .filter((slot) => !hasClear(slot.id) && !hasVague(slot.id))
    .map((slot) => {
      const id = `baseline-${slot.id}`;
      const legacyMeta = BASELINE_MISSING_QUESTIONS[slot.id];
      const slotDef = getSlotById(slot.id) || slot;
      return {
        id,
        spanId: null,
        vagueId: null,
        word: null,
        category: legacyMeta ? legacyMeta.category : slotDef.label.toUpperCase(),
        baseline: slot.id,
        group: slotDef.group,
        risk: slotDef.risk,
        question: legacyMeta ? legacyMeta.question : slotDef.question,
        chips: legacyMeta
          ? legacyMeta.chips
          : (slotDef.chips || []).map((label) => ({ label })),
        defaultResolution: null,
        selectedAnswer: selectedAnswers[id] || null,
      };
    });

  const allQuestions = [...questions, ...missingQuestions];

  const isResolvedAnswer = (answerText, baselineKey) => {
    const clean = typeof answerText === 'string' ? answerText.trim() : '';
    if (!clean) return false;
    const effectiveKey = baselineKey && baselineKey !== 'none' ? baselineKey : null;
    return verifyAnswer({ answerText: clean, baselineKey: effectiveKey }).status === 'resolved';
  };

  const hasAnswered = (key) =>
    allQuestions.some((q) => q.baseline === key && isResolvedAnswer(selectedAnswers[q.id], q.baseline));

  const statusFor = (key) => {
    if (hasClear(key) || hasAnswered(key)) return 'Clear';
    if (hasVague(key)) return 'Vague';
    return 'Missing';
  };

  const confirmedQuoteFor = (slot) => {
    const domainQuotes = domainQuotesBySlot.get(slot.id);
    if (Array.isArray(domainQuotes) && domainQuotes.length) {
      return domainQuotes.join('; ');
    }
    const clearQuotes = clearItems
      .filter((i) => i.baseline === slot.id)
      .map((i) => i.quote);
    return clearQuotes.length ? clearQuotes.join('; ') : null;
  };

  const baseline = activeSlots.map((slot) => ({
    id: slot.id,
    key: slot.id,
    label: slot.shortLabel || slot.label,
    fullLabel: slot.label,
    question: slot.question,
    group: slot.group,
    ...(slot.groupHeading ? { groupHeading: slot.groupHeading } : {}),
    ...(Array.isArray(slot.chips) ? { chips: slot.chips } : {}),
    risk: slot.risk,
    status: statusFor(slot.id),
    confirmedQuote: confirmedQuoteFor(slot),
  }));

  const clearCount = baseline.filter((b) => b.status === 'Clear').length;
  const clarityPct = baseline.length ? Math.round((clearCount / baseline.length) * 100) : 0;

  // One box per extracted word/phrase (capped at 6)
  const classifications = kept.map((item, idx) => ({
    id: item.vagueId || `clear-${idx}`,
    spanId: item.spanId,
    vagueId: item.vagueId || null,
    word: item.quote,
    kind: item.kind,
    baseline: item.baseline || null,
    badge: `${item.kind === 'vague' ? 'VAGUE' : 'CLEAR'} · ${item.category}`,
  }));

  // Derive Brief sections for Step 5
  const scopeItems = clearItems.filter((i) => i.baseline === 'scope').map((i) => i.quote);
  const scopeLabel = scopeItems.length
    ? `${scopeItems.join(', ')} (traced from "${scopeItems[0]}")`
    : 'To be confirmed';

  const timelineQ = questions.find((q) => q.category === 'TIMELINE' || q.baseline === 'timeline');
  const timelineClear = clearItems.find((i) => i.baseline === 'timeline');
  const validTimelineAnswer =
    timelineQ && isResolvedAnswer(timelineQ.selectedAnswer, 'timeline')
      ? timelineQ.selectedAnswer
      : null;
  const timelineValue = timelineClear
    ? `${timelineClear.quote} (stated in message)`
    : timelineQ
      ? `${validTimelineAnswer ? `Target launch: ${validTimelineAnswer}` : timelineQ.defaultResolution} (from "${timelineQ.word}")`
      : 'To be confirmed';

  const styleQ = questions.find((q) => q.category === 'AESTHETIC');
  const validStyleAnswer =
    styleQ && isResolvedAnswer(styleQ.selectedAnswer, null)
      ? styleQ.selectedAnswer
      : null;
  const styleValue = styleQ
    ? `${validStyleAnswer || styleQ.defaultResolution} (from "${styleQ.word}")`
    : 'Not specified';

  const openGaps = baseline.filter((b) => b.status === 'Missing').map((b) => b.label);

  const brief = {
    originalRequest: text,
    scope: scopeLabel,
    timeline: timelineValue,
    visualReferences: styleValue,
    openGaps,
  };

  const openGapsLine = brief.openGaps.length
    ? brief.openGaps.map((g) => `- ${g}`).join('\n')
    : clearCount === baseline.length
      ? '- None — all baseline areas confirmed.'
      : '- No missing areas — clarify remaining vague details.';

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
${openGapsLine}

---
*Generated by ClearScope — Every requirement traced to the words that started it.*
`;

  const detection = projectTypeDetection || { types: [], confidence: 'none' };

  return {
    text,
    tokens,
    classifications,
    questions,
    allQuestions,
    baseline,
    detectedTypes: detection.types,
    selectedTypes,
    projectTypeDetection: detection,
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
export async function analyzeLandingWithFallback(rawText, selectedAnswers = {}, backendOnline = false, signal, options = {}) {
  const local = analyzeLandingLocally(rawText, selectedAnswers, options);
  if (!backendOnline) return local;
  try {
    const apiData = await apiAnalyze(local.text, { signal, projectTypes: options?.projectTypes });
    return mapApiResultToLanding(local.text, apiData, selectedAnswers, options);
  } catch {
    return local;
  }
}
