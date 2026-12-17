import { UNIVERSAL_SLOTS } from './slots.js';
import { validateLogicalConstraints } from './answerCheck.js';

// Universal baseline of decisions every project needs, sourced from slots.js.
// The MODEL does not decide what is missing; this fixed list does.
export const BASELINE = UNIVERSAL_SLOTS;
export const BASELINE_KEYS = BASELINE.map((b) => b.key);

const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*';
export const DATE_RE = new RegExp(
  `\\b(\\d{4}[/\\-.]\\d{1,2}[/\\-.]\\d{1,2}|\\d{1,2}(st|nd|rd|th)?\\s*(of\\s+)?${MONTH}|${MONTH}\\s*\\d{1,2}(st|nd|rd|th)?|\\d{1,2}[/\\-.]\\d{1,2}([/\\-.]\\d{2,4})?|(within|in|by)\\s+\\d+\\s*(day|week|month|din|hafte|hafta|mahina|mahine)s?|\\d+\\s*(day|week|month|din|hafte|hafta|mahina|mahine)s?|by\\s+(mon|tue|wed|thu|fri|sat|sun|tomorrow|today|next\\s+(?:mon|tue|wed|thu|fri|sat|sun))[a-z]*|deadline|eod|eow)\\b`, 'i');
export const BUDGET_RE =
  /([$\u20B9\u20AC\u00A3]\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?)|\b(rs\.?|inr|usd|eur)\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?|\d[\d,]*(?:\.\d+)?\s?(k|lakh|lakhs|crore|crores|million|rupees|dollars|usd|inr)\b|\bbudget\b[^.,\n]*?(?:[$\u20B9\u20AC\u00A3]\s*)?\d[\d,]*(?:\.\d+)?(?:\s?k\b)?(?!\s*(?:m|mo|mos|months?|min|mins|minutes?|w|wk|wks|weeks?|d|days?|y|yr|yrs|years?|h|hr|hrs|hours?|pages?|screens?|users?|products?|items?|skus?|revisions?|rounds?)\b)/i;
const CONTENT_RE = /\b(copy|copywriting|content|text|script|images?|photos?|videos?|logo|logos|brand\w*|colou?rs?|fonts?|assets?|graphics?|material|written|write)\b/i;
const NEGATED_ACCEPT_RE =
  /\b(?:not|never|no|without|before|won't|will\s+not|can't|cannot|don't|do\s+not|doesn't|does\s+not|isn't|is\s+not|aren't|are\s+not|refuse\s+to|hold(?:ing)?\s+off\s+on)\s+(?:be\s+|on\s+|any\s+|final\s+)?(?:sign(?:ing)?[- ]?off|approv\w*|accept\w*|review(?:ing)?)\b/gi;
const ACCEPT_RE = /\b(revisions?|rounds? of|sign(?:ing)?[- ]?off|approv\w*|accept\w*|done when|complete when|delivered as|testing|qa)\b/i;

export function hasAffirmativeAcceptance(quote) {
  const scrubbed = String(quote ?? '').replace(NEGATED_ACCEPT_RE, ' ');
  return ACCEPT_RE.test(scrubbed);
}

// Domain-specific plausibility guards (used alongside verbatim quote verification)
const DOMAIN_GUARDS = {
  // Marketing
  page_count: {
    re: /\b(\d+\s*(?:pages?|sections?|screens?)|one[- ]?page|single[- ]?page|multi[- ]?page|home\s*,?\s*about|landing\s+page\s+only)\b/i,
    reason: 'No concrete page or section count in this quote.',
  },
  cms_editing: {
    re: /\b(cms|wordpress|webflow|sanity|contentful|strapi|framer|wix|squarespace|ghost|edit\s+(?:content|text|pages)|self[- ]?manage|static\s+site)\b/i,
    reason: 'Quote does not specify a CMS or who edits content.',
  },
  domain_hosting: {
    re: /\b(domain|hosting|dns|godaddy|namecheap|cloudflare|vercel|netlify|cpanel|aws|digitalocean|ssl|host\w*)\b/i,
    reason: 'Quote does not specify domain or hosting ownership.',
  },
  copy_provider: {
    re: /\b(copy|copywrit\w*|written\s+text|headlines?|content\s+is\s+ready|provide\s+(?:the\s+)?(?:copy|text|content)|write\s+the\s+copy)\b/i,
    reason: 'Quote does not state who supplies the written copy.',
  },

  // Web App
  auth_method: {
    re: /\b(oauth|google\s+(?:login|auth|sign[- ]?in)|sso|saml|magic\s+links?|email\s*(?:\/|and|\+)\s*password|jwt|clerk|auth0|firebase\s+auth|2fa|mfa|passkeys?|github\s+login)\b/i,
    reason: 'Quote does not specify a concrete authentication method.',
  },
  user_roles: {
    re: /\b(roles?|permissions?|rbac|admin\b|moderator|editor|viewer|read[- ]?only|multi[- ]?tenant|access\s+control|staff\s+and\s+client)\b/i,
    reason: 'Quote does not specify concrete user roles or permission levels.',
  },
  api_integrations: {
    re: /\b(api|integrations?|webhooks?|zapier|slack|hubspot|salesforce|twilio|sendgrid|mailchimp|stripe|google\s+calendar|calendly|notion|airtable|crm\s+sync|third[- ]?party)\b/i,
    reason: 'Quote does not name specific third-party APIs or integrations.',
  },
  admin_data_needs: {
    re: /\b(database|postgres(?:ql)?|mysql|mongodb|supabase|firebase|csv\s+export|exports?|reports?|reporting|analytics|admin\s+panel|audit\s+log|data\s+migration)\b/i,
    reason: 'Quote does not specify concrete admin or data requirements.',
  },

  // E-commerce
  payment_gateway: {
    re: /\b(stripe|paypal|razorpay|square|shopify\s+payments|braintree|adyen|payu|phonepe|upi|apple\s+pay|google\s+pay|cod|cash\s+on\s+delivery|credit\s+cards?|payment\s+gateway)\b/i,
    reason: 'Quote does not name a specific payment gateway or payment method.',
  },
  catalog_size: {
    re: /\b(\d+\+?\s*(?:products?|skus?|items?|variants?|categories|collections)|under\s+\d+\s*(?:products?|skus?)|catalog\s+of\s+\d+|size\s+and\s+color\s+variants?)\b/i,
    reason: 'Quote does not state a concrete catalog size or product count.',
  },
  shipping_rules: {
    re: /\b(shipping|flat[- ]?rate|free\s+shipping|fedex|ups|usps|dhl|shiprocket|delhivery|local\s+pickup|worldwide\s+shipping|international\s+shipping|domestic\s+shipping|delivery\s+zones?)\b/i,
    reason: 'Quote does not state concrete shipping or fulfillment rules.',
  },
  tax_rules: {
    re: /\b(gst|vat|sales\s+tax|tax[- ]?inclusive|tax[- ]?exclusive|stripe\s+tax|avalara|tax\s+rules?|invoic\w+)\b/i,
    reason: 'Quote does not state concrete tax or invoicing rules.',
  },

  // Mobile App
  mobile_platforms: {
    re: /\b(ios\s+and\s+android|android\s+and\s+ios|ios\s+only|android\s+only|ios|android|iphone|ipad|both\s+platforms)\b/i,
    reason: 'Quote does not specify target mobile platforms (iOS / Android).',
  },
  native_vs_cross: {
    re: /\b(react\s+native|flutter|expo|swift(?:ui)?|kotlin|ionic|capacitor|cross[- ]?platform|native\s+(?:ios|android|apps?)|hybrid|pwa)\b/i,
    reason: 'Quote does not specify native vs. cross-platform stack.',
  },
  app_store_publishing: {
    re: /\b(app\s+store|play\s+store|google\s+play|apple\s+developer|testflight|store\s+submission|store\s+accounts?|app\s+review|publish\w*\s+to\s+(?:the\s+)?stores?)\b/i,
    reason: 'Quote does not state App Store / Play Store account or publishing ownership.',
  },
  push_and_backend: {
    re: /\b(push\s+notifications?|fcm|apns|onesignal|offline\s+(?:mode|support|sync)|firebase|supabase|existing\s+api|existing\s+backend|backend\s+api)\b/i,
    reason: 'Quote does not specify push notifications or backend requirements.',
  },
};

// Deterministic plausibility guards: a "confirmed" item must actually look like what its slot claims
// and must satisfy logical value constraints (e.g. non-negative budget, valid non-past dates).
export function guardFor(baselineKey, quote) {
  const fail = (reason) => ({ ok: false, reason });
  const constraint = validateLogicalConstraints({ answerText: quote, baselineKey });
  if (!constraint.ok) return fail(constraint.reason);
  switch (baselineKey) {
    case 'timeline': return DATE_RE.test(quote) ? { ok: true } : fail('No concrete date or duration in this quote.');
    case 'budget': return BUDGET_RE.test(quote) ? { ok: true } : fail('No concrete amount in this quote.');
    case 'content': return CONTENT_RE.test(quote) ? { ok: true } : fail('Quote does not say who supplies content or assets.');
    case 'acceptance': return hasAffirmativeAcceptance(quote) ? { ok: true } : fail('Quote does not state how completion is decided.');
    default: {
      const domainGuard = DOMAIN_GUARDS[baselineKey];
      if (domainGuard) {
        return domainGuard.re.test(quote) ? { ok: true } : fail(domainGuard.reason);
      }
      return { ok: true };
    }
  }
}
