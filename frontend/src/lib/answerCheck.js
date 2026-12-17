// Deterministic Zero-Assumption verification for client answers.
// Mirrors backend/src/lib/answerCheck.js so UI verification works synchronously without inventing scope.

const NON_ANSWER_EXACT_PATTERNS = [
  /^(idk|i\.?d\.?k\.?|dunno|i\s+dunno|i\s*don'?t\s*know|don'?t\s*know|no\s*idea|no\s*clue|not\s*sure|unsure|pata\s*nahi|malum\s*nahi|kuch\s*nahi\s*pata)(\s+(yet|honestly|really|man|bro|sir|all\s+that|about\s+that|about\s+it|about\s+this|right\s+now|for\s+now|at\s+all|maybe|later|still|tbh|lol|sorry))*$/i,
  /^(idk\s+all\s+that|all\s+that|whatever|anything|anything\s+works|up\s+to\s+you|you\s+decide|you\s+tell\s+me|your\s+call|surprise\s+me)(\s+(honestly|really|man|bro|later|tbh))*$/i,
  /^(tbd|to\s+be\s+decided|to\s+be\s+determined|haven'?t\s+decided|not\s+decided|undecided|later|will\s+tell\s+later|decide\s+later|we'?ll\s+see|dekh\s+lenge|baad\s+mein|will\s+let\s+you\s+know|let\s+you\s+know\s+later)(\s+(yet|later|soon|for\s+now))*$/i,
  /^(n\/?a|none|nothing|skip|pass|maybe|depends|ok|okay|yes|no|hmm+|uh+|um+|nope|nah)$/i,
];

const NON_ANSWER_PREFIX_RE =
  /^(idk|i\.?d\.?k\.?|dunno|i\s+dunno|i\s*don'?t\s*know|don'?t\s*know|no\s*idea|no\s*clue|not\s*sure|unsure|pata\s*nahi|malum\s*nahi|haven'?t\s*decided|not\s*decided|tbd|whatever|up\s+to\s+you|you\s+decide)\b/i;

const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*';
const DATE_RE = new RegExp(
  `\\b(\\d{1,2}(st|nd|rd|th)?\\s*(of\\s+)?${MONTH}|${MONTH}\\s*\\d{1,2}(st|nd|rd|th)?|\\d{1,2}[/\\-.]\\d{1,2}([/\\-.]\\d{2,4})?|(within|in|by)\\s+\\d+\\s*(day|week|month|din|hafte|hafta|mahina|mahine)s?|\\d+\\s*(day|week|month|din|hafte|hafta|mahina|mahine)s?|by\\s+(mon|tue|wed|thu|fri|sat|sun|tomorrow|today|next|end of)[a-z]*|deadline|eod|eow)\\b`,
  'i'
);
const BUDGET_RE =
  /([$\u20B9\u20AC\u00A3]\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?)|\b(rs\.?|inr|usd|eur)\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?|\d[\d,]*(?:\.\d+)?\s?(k|lakh|lakhs|crore|crores|million|rupees|dollars|usd|inr)\b|\bbudget\b[^.,\n]*?(?:[$\u20B9\u20AC\u00A3]\s*)?\d[\d,]*(?:\.\d+)?(?:\s?k\b)?(?!\s*(?:m|mo|mos|months?|min|mins|minutes?|w|wk|wks|weeks?|d|days?|y|yr|yrs|years?|h|hr|hrs|hours?|pages?|screens?|users?|products?|items?|skus?|revisions?|rounds?)\b)/i;
const NO_DEADLINE_RE = /\b(no\s+(hard\s+)?deadline|flexible\s+(timeline|date)|no\s+rush|whenever\s+ready|open\s+timeline)\b/i;
const URL_OR_REF_RE = /\b([a-z0-9-]+\.(com|io|co|org|net|app|dev|in|ai)|https?:\/\/|like\s+[A-Z][a-zA-Z0-9]+)\b/;

const VAGUE_TERMS = [
  'as soon as possible', 'at the earliest', 'quick turnaround', 'good-looking', 'user-friendly',
  'eye-catching', 'simple sa', 'couple of', 'a bunch of', 'minimalist', 'professional',
  'attractive', 'immediately', 'urgently', 'beautiful', 'aesthetic', 'polished', 'standard',
  'modern', 'clean', 'premium', 'sleek', 'minimal', 'creative', 'unique', 'stylish',
  'elegant', 'fancy', 'trendy', 'nice', 'simple', 'proper', 'basic', 'badhiya', 'mast',
  'sundar', 'achha', 'accha', 'catchy', 'quickly', 'quick', 'fast', 'urgent', 'soon',
  'jaldi', 'fatafat', 'asap', 'small', 'few', 'several', 'many', 'big', 'large', 'thoda', 'zyada',
];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const VAGUE_RE = new RegExp(`(?<![\\p{L}\\p{N}])(${VAGUE_TERMS.map(esc).join('|')})(?![\\p{L}\\p{N}])`, 'iu');

const COPY_RE = /\b(copy|copywriting|written|write|text|wording|content\s+writing)\b/i;
const IMAGES_RE = /\b(images?|photos?|pictures?|pics|videos?|media|illustrations?|photography)\b/i;
const LOGO_RE = /\b(logo|logos|brand|branding|brand\s*kit|colou?rs?|fonts?|guidelines?|visual\s+identity)\b/i;
const ALL_ASSETS_RE = /\b(everything|all\s+assets|all\s+content|full\s+content|client\s+provides?\s+all|copy,?\s*images?,?\s*(and\s+)?logo)\b/i;

const REVISIONS_RE = /\b(\d+\s*(revisions?|rounds?)|unlimited\s+revisions?|no\s+revisions?|revision\s+rounds?)\b/i;
const NEGATED_SIGNOFF_RE =
  /\b(?:not|never|no|without|before|won't|will\s+not|can't|cannot|don't|do\s+not|doesn't|does\s+not|isn't|is\s+not|aren't|are\s+not|refuse\s+to|hold(?:ing)?\s+off\s+on)\s+(?:be\s+|on\s+|any\s+|final\s+)?(?:sign(?:ing)?[- ]?off|approv\w*|accept\w*|review(?:ing)?)\b/gi;
const SIGNOFF_RE = /\b(sign(?:ing)?[- ]?off|approv\w*|accept\w*|review|stakeholder|founder|owner|manager|client|i\s+will|we\s+will|my\s+team)\b/i;
const STANDALONE_BUDGET_NUM_RE =
  /\b\d[\d,.]*(?:\s?k\b)?(?!\s*(?:m|mo|mos|months?|min|mins|minutes?|w|wk|wks|weeks?|d|days?|y|yr|yrs|years?|h|hr|hrs|hours?|revisions?|rounds?|pages?|screens?)\b)/i;

export function hasAffirmativeSignoff(text) {
  const scrubbed = String(text ?? '').replace(NEGATED_SIGNOFF_RE, ' ');
  return SIGNOFF_RE.test(scrubbed);
}

const GENERIC_SCOPE_RE = /^(a\s+)?(website|site|app|mobile\s+app|web\s+app|platform|page|landing\s+page)$/i;

export function isNonAnswer(answerText) {
  const cleaned = String(answerText ?? '').trim().replace(/\s+/g, ' ');
  const stripped = cleaned.replace(/[.!?,;:'"`~-]+/g, '').trim();
  if (!stripped || stripped.length < 2) return true;
  for (const re of NON_ANSWER_EXACT_PATTERNS) {
    if (re.test(stripped)) return true;
  }
  if (NON_ANSWER_PREFIX_RE.test(stripped)) {
    const hasConcreteSignal =
      DATE_RE.test(cleaned) ||
      BUDGET_RE.test(cleaned) ||
      NO_DEADLINE_RE.test(cleaned) ||
      URL_OR_REF_RE.test(cleaned) ||
      REVISIONS_RE.test(cleaned) ||
      COPY_RE.test(cleaned) ||
      IMAGES_RE.test(cleaned) ||
      LOGO_RE.test(cleaned) ||
      /\d/.test(cleaned);
    if (!hasConcreteSignal) return true;
  }
  return false;
}

export function verifyAnswer({ answerText, baselineKey = null } = {}) {
  const cleaned = String(answerText ?? '').trim().replace(/\s+/g, ' ');
  const stripped = cleaned.replace(/[.!?,;:'"`~-]+/g, '').trim();

  if (!stripped || stripped.length < 2) {
    return {
      status: 'unresolved',
      reason: 'Empty or non-substantive response does not establish a requirement.',
      confirmedParts: [],
      missingParts: [],
    };
  }

  if (isNonAnswer(cleaned)) {
    return {
      status: 'unresolved',
      reason: `"${cleaned}" is a non-answer and does not establish concrete criteria.`,
      confirmedParts: [],
      missingParts: [],
    };
  }

  const vagueMatch = cleaned.match(VAGUE_RE);
  const vagueTerm = vagueMatch ? vagueMatch[1] : null;
  const hasConcreteRef = URL_OR_REF_RE.test(cleaned) || /\d/.test(cleaned);

  if (baselineKey === 'timeline') {
    if (DATE_RE.test(cleaned) || NO_DEADLINE_RE.test(cleaned)) {
      return { status: 'resolved', reason: null, confirmedParts: ['timeline'], missingParts: [] };
    }
    if (vagueTerm) {
      return {
        status: 'unresolved',
        reason: `"${vagueTerm}" is subjective — needs a specific target date, duration, or explicit "no deadline".`,
        confirmedParts: [],
        missingParts: ['target date'],
      };
    }
    return {
      status: 'unresolved',
      reason: 'Does not state a concrete date, duration, or explicit "no deadline" decision.',
      confirmedParts: [],
      missingParts: ['target date'],
    };
  }

  if (baselineKey === 'budget') {
    if (BUDGET_RE.test(cleaned) || STANDALONE_BUDGET_NUM_RE.test(cleaned)) {
      return { status: 'resolved', reason: null, confirmedParts: ['budget'], missingParts: [] };
    }
    return {
      status: 'unresolved',
      reason: 'Does not state a concrete budget number or range.',
      confirmedParts: [],
      missingParts: ['budget amount'],
    };
  }

  if (baselineKey === 'content') {
    if (ALL_ASSETS_RE.test(cleaned)) {
      return {
        status: 'resolved',
        reason: null,
        confirmedParts: ['written copy', 'images', 'logo/branding'],
        missingParts: [],
      };
    }
    const confirmedParts = [];
    const missingParts = [];
    if (COPY_RE.test(cleaned)) confirmedParts.push('written copy'); else missingParts.push('written copy');
    if (IMAGES_RE.test(cleaned)) confirmedParts.push('images'); else missingParts.push('images');
    if (LOGO_RE.test(cleaned)) confirmedParts.push('logo/branding'); else missingParts.push('logo/branding');

    if (confirmedParts.length === 3) {
      return { status: 'resolved', reason: null, confirmedParts, missingParts: [] };
    }
    if (confirmedParts.length > 0) {
      return {
        status: 'partial',
        reason: `${capitalize(confirmedParts.join(', '))} confirmed; ${missingParts.join(' and ')} still unspecified.`,
        confirmedParts,
        missingParts,
      };
    }
    return {
      status: 'unresolved',
      reason: 'Does not specify who provides written copy, images, or logo/branding.',
      confirmedParts: [],
      missingParts: ['written copy', 'images', 'logo/branding'],
    };
  }

  if (baselineKey === 'acceptance') {
    const hasRevisions = REVISIONS_RE.test(cleaned);
    const hasSignoff = hasAffirmativeSignoff(cleaned);
    if (hasRevisions && hasSignoff) {
      return {
        status: 'resolved',
        reason: null,
        confirmedParts: ['revision rounds', 'final sign-off'],
        missingParts: [],
      };
    }
    if (hasRevisions || hasSignoff) {
      const confirmedParts = hasRevisions ? ['revision rounds'] : ['sign-off approver'];
      const missingParts = hasRevisions ? ['final sign-off approver'] : ['revision round limit'];
      return {
        status: 'partial',
        reason: `${capitalize(confirmedParts[0])} stated; ${missingParts[0]} still unspecified.`,
        confirmedParts,
        missingParts,
      };
    }
    return {
      status: 'unresolved',
      reason: 'Does not establish revision rounds or who signs off on completion.',
      confirmedParts: [],
      missingParts: ['revision rounds', 'final sign-off'],
    };
  }

  if (baselineKey === 'scope') {
    if (GENERIC_SCOPE_RE.test(stripped)) {
      return {
        status: 'unresolved',
        reason: `"${cleaned}" is too broad — needs specific pages or core features.`,
        confirmedParts: [],
        missingParts: ['specific pages or features'],
      };
    }
    if (vagueTerm && !hasConcreteRef && cleaned.split(/\s+/).length <= 5) {
      return {
        status: 'unresolved',
        reason: `"${vagueTerm}" is subjective — list specific pages or features instead.`,
        confirmedParts: [],
        missingParts: ['specific pages or features'],
      };
    }
    return { status: 'resolved', reason: null, confirmedParts: ['scope'], missingParts: [] };
  }

  if (vagueTerm && !hasConcreteRef) {
    return {
      status: 'unresolved',
      reason: `Subjective wording ("${vagueTerm}") without concrete examples, references, or measurable criteria.`,
      confirmedParts: [],
      missingParts: ['concrete examples or references'],
    };
  }

  return { status: 'resolved', reason: null, confirmedParts: ['clarified'], missingParts: [] };
}

function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}
