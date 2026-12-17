import { findVague } from '../lib/lexicon.js';
import { DATE_RE, BUDGET_RE } from '../lib/baseline.js';
import { UNIVERSAL_SLOTS } from '../lib/slots.js';

const g = (re) => new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
const DELIVERABLE = /\b(landing pages?|web ?sites?|web pages?|web apps?|mobile apps?|e-?commerce (?:stores?|sites?)|online stores?|shopify stores?|stores?|portfolios?|dashboards?|logos?|branding|presentation sites?|redesign|mockups?|prototypes?|videos?|reels?|posters?|chatbots?|crm|apps?)\b/i;
const FEATURE = /\b(contact form|log-?in|sign[- ]?up|payments?|checkout|cart|booking|search|blog|newsletter|live chat|admin panel|cms|call[- ]to[- ]action|social media links?|google reviews|seo|analytics|dark mode|notifications?|menu)\b/i;
const ASSET = '(?:logos?|photos?|images?|content|copy|text|script|branding|brand \\w+|assets?)';
const CONTENT = new RegExp(
  `\\b(?:my|our)\\s+(?:\\w+\\s+)?${ASSET}\\b|\\b${ASSET}\\s+(?:is|are)\\s+ready\\b|\\b(?:i|we)(?:'ll| will)\\s+(?:provide|send|write|share|supply|give|upload)\\b[^.\\n]*|\\b${ASSET}(?:\\s+(?:aur|and|or)\\s+${ASSET})*\\s+(?:main|hum|ham|client)\\s+(?:dunga|doonga|dega|denge|bhejunga|bhejoonga|bhejega|bhejenge|provide\\s+kar\\w+)\\b`,
  'i'
);
const ACCEPT = /\b\d+\s+(?:rounds? of\s+)?revisions?\b|\bsign[- ]?off\b|\bapproval\b/i;

const PEOPLE_APPROVERS_RE = /\b(the team|our team|my team|stakeholders|management)\b/i;

// Conservative deterministic matchers for domain-specific slots.
// Every match is an exact verbatim span from the client's message and still passes verifier + guardFor.
const DOMAIN_EXTRACTORS = {
  // Marketing
  page_count: {
    re: /\b(\d+\s*(?:pages?|sections?)|one[- ]?page|single[- ]?page)\b/i,
    label: (q) => `Page count: ${q}`,
    category: 'constraint',
  },
  cms_editing: {
    re: /\b(wordpress|webflow|sanity|contentful|strapi|framer|squarespace|wix|ghost)\b/i,
    label: (q) => `CMS: ${q}`,
    category: 'constraint',
  },
  domain_hosting: {
    re: /\b(godaddy|namecheap|cloudflare|vercel|netlify|cpanel|aws|digitalocean|(?:my|our)\s+domain|(?:my|our)\s+hosting)\b/i,
    label: (q) => `Domain / hosting: ${q}`,
    category: 'constraint',
  },
  copy_provider: {
    re: /\b((?:i|we)(?:'ll| will)\s+(?:write|provide|supply)\s+(?:the\s+)?(?:copy|text|headlines?)|copywriting\s+included|(?:my|our)\s+copy\s+is\s+ready)\b/i,
    label: (q) => `Copy provider: ${q}`,
    category: 'responsibility',
  },

  // Web App
  auth_method: {
    re: /\b(google\s+(?:login|auth|oauth|sign[- ]?in)|github\s+login|oauth|saml|sso|magic\s+links?|email\s*(?:\/|and|\+)\s*password|clerk|auth0|firebase\s+auth|2fa|mfa)\b/i,
    label: (q) => `Auth method: ${q}`,
    category: 'feature',
  },
  user_roles: {
    re: /\b(admin\s+and\s+(?:staff|users?|clients?|members?|viewers?)|rbac|role[- ]?based|multi[- ]?tenant|read[- ]?only\s+(?:users?|roles?))\b/i,
    label: (q) => `User roles: ${q}`,
    category: 'feature',
  },
  api_integrations: {
    re: /\b(zapier|hubspot|salesforce|twilio|sendgrid|mailchimp|google\s+calendar|calendly|slack\s+integration|webhooks?|rest\s+api)\b/i,
    label: (q) => `Integration: ${q}`,
    category: 'feature',
  },
  admin_data_needs: {
    re: /\b(postgres(?:ql)?|mongodb|supabase|csv\s+export|audit\s+log|data\s+migration)\b/i,
    label: (q) => `Data requirement: ${q}`,
    category: 'constraint',
  },

  // E-commerce
  payment_gateway: {
    re: /\b(stripe|paypal|razorpay|square|shopify\s+payments|braintree|adyen|upi|apple\s+pay|google\s+pay|cash\s+on\s+delivery)\b/i,
    label: (q) => `Payment gateway: ${q}`,
    category: 'feature',
  },
  catalog_size: {
    re: /\b(\d+\+?\s*(?:products?|skus?|items?)|under\s+\d+\s*(?:products?|skus?))\b/i,
    label: (q) => `Catalog size: ${q}`,
    category: 'constraint',
  },
  shipping_rules: {
    re: /\b(flat[- ]?rate\s+shipping|free\s+shipping(?:\s+over\s+[$₹€£]?\d[\d,.]*)?|fedex|usps|dhl|shiprocket|local\s+pickup|international\s+shipping|domestic\s+shipping)\b/i,
    label: (q) => `Shipping: ${q}`,
    category: 'constraint',
  },
  tax_rules: {
    re: /\b(gst|vat|sales\s+tax|tax[- ]?inclusive|tax[- ]?exclusive|stripe\s+tax|avalara)\b/i,
    label: (q) => `Tax rules: ${q}`,
    category: 'constraint',
  },

  // Mobile App
  mobile_platforms: {
    re: /\b(ios\s+and\s+android|android\s+and\s+ios|ios\s+only|android\s+only|ios|android|iphone|ipad)\b/i,
    label: (q) => `Platforms: ${q}`,
    category: 'constraint',
  },
  native_vs_cross: {
    re: /\b(react\s+native|flutter|expo|swift(?:ui)?|kotlin|capacitor|ionic|cross[- ]?platform|native\s+(?:ios|android|apps?))\b/i,
    label: (q) => `Mobile stack: ${q}`,
    category: 'constraint',
  },
  app_store_publishing: {
    re: /\b(apple\s+developer|google\s+play\s+(?:console|account)|app\s+store\s+(?:account|submission)|play\s+store|app\s+store|testflight)\b/i,
    label: (q) => `Store publishing: ${q}`,
    category: 'responsibility',
  },
  push_and_backend: {
    re: /\b(push\s+notifications?|fcm|apns|onesignal|offline\s+(?:mode|support)|firebase|existing\s+(?:api|backend))\b/i,
    label: (q) => `Push / backend: ${q}`,
    category: 'feature',
  },
};

function metaForVague(v) {
  if (v.kind === 'timeline') return { category: 'date', baseline: 'timeline' };
  if (v.kind === 'size' || v.kind === 'openEnded') return { category: 'feature', baseline: 'scope' };
  if (v.kind === 'budget') return { category: 'constraint', baseline: 'budget' };
  if (v.kind === 'people') {
    return PEOPLE_APPROVERS_RE.test(v.term)
      ? { category: 'responsibility', baseline: 'acceptance' }
      : { category: 'feature', baseline: 'scope' };
  }
  return { category: 'style', baseline: 'none' };
}

// Rule-based extractor used when no model is reachable. Quotes are exact spans by construction.
export function fallbackExtract(text, slots = UNIVERSAL_SLOTS) {
  const items = [];
  const push = (re, make, priority = 1) => {
    for (const m of text.matchAll(g(re))) {
      items.push({ ...make(m[0]), quote: m[0], start: m.index, end: m.index + m[0].length, _prio: priority });
    }
  };
  push(DELIVERABLE, (q) => ({ label: `Deliverable: ${q}`, category: 'deliverable', baseline: 'scope', status: 'confirmed' }), 2);
  push(FEATURE, (q) => ({ label: `Feature: ${q}`, category: 'feature', baseline: 'scope', status: 'confirmed' }), 2);
  push(DATE_RE, (q) => ({ label: `Timing: ${q}`, category: 'date', baseline: 'timeline', status: 'confirmed' }), 2);
  push(BUDGET_RE, (q) => ({ label: `Budget: ${q}`, category: 'constraint', baseline: 'budget', status: 'confirmed' }), 2);
  push(CONTENT, (q) => ({ label: `Content: ${q}`, category: 'responsibility', baseline: 'content', status: 'confirmed' }), 2);
  push(ACCEPT, (q) => ({ label: `Completion: ${q}`, category: 'constraint', baseline: 'acceptance', status: 'confirmed' }), 2);

  // Extract domain-specific slot facts only for active non-universal slots
  const activeSlots = Array.isArray(slots) && slots.length ? slots : UNIVERSAL_SLOTS;
  for (const slot of activeSlots) {
    if (slot.group === 'universal') continue;
    const matcher = DOMAIN_EXTRACTORS[slot.id];
    if (!matcher) continue;
    push(
      matcher.re,
      (q) => ({
        label: matcher.label(q),
        category: matcher.category,
        baseline: slot.id,
        status: 'confirmed',
      }),
      1
    );
  }

  for (const v of findVague(text)) {
    const meta = metaForVague(v);
    items.push({
      label: `Vague wording: ${v.term}`,
      category: meta.category,
      baseline: meta.baseline,
      status: 'unclear',
      quote: text.slice(v.start, v.end),
      start: v.start,
      end: v.end,
      _prio: 2,
    });
  }
  // Drop spans swallowed by a longer one (universal items win ties so existing 5-slot behavior never changes).
  items.sort((a, b) => (b.end - b.start) - (a.end - a.start) || b._prio - a._prio);
  const kept = [];
  for (const it of items) if (!kept.some((k) => it.start < k.end && k.start < it.end)) kept.push(it);
  return kept.sort((a, b) => a.start - b.start).map(({ start, end, _prio, ...rest }) => rest);
}
