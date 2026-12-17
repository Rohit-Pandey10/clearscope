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
  `\\b(\\d{4}[/\\-.]\\d{1,2}[/\\-.]\\d{1,2}|\\d{1,2}(st|nd|rd|th)?\\s*(of\\s+)?${MONTH}|${MONTH}\\s*\\d{1,2}(st|nd|rd|th)?|\\d{1,2}[/\\-.]\\d{1,2}([/\\-.]\\d{2,4})?|(within|in|by)\\s+\\d+\\s*(day|week|month|din|hafte|hafta|mahina|mahine)s?|\\d+\\s*(day|week|month|din|hafte|hafta|mahina|mahine)s?|by\\s+(mon|tue|wed|thu|fri|sat|sun|tomorrow|today|next|end of)[a-z]*|deadline|eod|eow)\\b`,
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

const MONTH_INDEX = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

const UNIT_MULTIPLIER = {
  k: 1e3,
  lakh: 1e5,
  lakhs: 1e5,
  m: 1e6,
  million: 1e6,
  crore: 1e7,
  crores: 1e7,
};

function parseMagnitude(numStr, unitStr = '') {
  const n = Number(String(numStr || '').replace(/,/g, ''));
  if (!Number.isFinite(n)) return NaN;
  const mult = UNIT_MULTIPLIER[String(unitStr || '').trim().toLowerCase()] || 1;
  return n * mult;
}

function isValidCalendarDate(year, monthIdx, day) {
  if (!Number.isInteger(year) || !Number.isInteger(monthIdx) || !Number.isInteger(day)) return false;
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return false;
  const d = new Date(year, monthIdx, day);
  return d.getFullYear() === year && d.getMonth() === monthIdx && d.getDate() === day;
}

function checkCalendarDates(cleaned, todayStart) {
  const currentYear = todayStart.getFullYear();
  const maxYear = currentYear + 10;
  const monthPat = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

  const evaluateExplicitDate = (raw, year, monthIdx, day) => {
    if (!isValidCalendarDate(year, monthIdx, day)) {
      return `"${raw}" is not a valid calendar date — please enter a real date.`;
    }
    const dt = new Date(year, monthIdx, day);
    if (dt.getTime() < todayStart.getTime()) {
      return `Date "${raw}" is in the past — please enter today or an upcoming future date.`;
    }
    if (year > maxYear) {
      return `Date "${raw}" is too far in the future — enter a realistic launch date.`;
    }
    return null;
  };

  for (const m of cleaned.matchAll(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/g)) {
    const err = evaluateExplicitDate(m[0], Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (err) return err;
  }

  const mdyRe = new RegExp(`\\b${monthPat}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`, 'gi');
  for (const m of cleaned.matchAll(mdyRe)) {
    const monthIdx = MONTH_INDEX[m[1].toLowerCase()];
    const day = Number(m[2]);
    if (m[3]) {
      const err = evaluateExplicitDate(m[0], Number(m[3]), monthIdx, day);
      if (err) return err;
    } else if (!isValidCalendarDate(2028, monthIdx, day)) {
      return `"${m[0]}" is not a valid calendar date — please enter a real date.`;
    }
  }

  const dmyRe = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${monthPat}(?:,?\\s+(\\d{4}))?\\b`, 'gi');
  for (const m of cleaned.matchAll(dmyRe)) {
    const day = Number(m[1]);
    const monthIdx = MONTH_INDEX[m[2].toLowerCase()];
    if (m[3]) {
      const err = evaluateExplicitDate(m[0], Number(m[3]), monthIdx, day);
      if (err) return err;
    } else if (!isValidCalendarDate(2028, monthIdx, day)) {
      return `"${m[0]}" is not a valid calendar date — please enter a real date.`;
    }
  }

  for (const m of cleaned.matchAll(/\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})\b/g)) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const year = Number(m[3]);
    if (a > 12 && b > 12) {
      return `"${m[0]}" is not a valid calendar date — please enter a real date.`;
    }
    if (a > 12) {
      const err = evaluateExplicitDate(m[0], year, b - 1, a);
      if (err) return err;
    } else if (b > 12) {
      const err = evaluateExplicitDate(m[0], year, a - 1, b);
      if (err) return err;
    } else {
      const asDMY = isValidCalendarDate(year, b - 1, a) ? new Date(year, b - 1, a) : null;
      const asMDY = isValidCalendarDate(year, a - 1, b) ? new Date(year, a - 1, b) : null;
      if (!asDMY && !asMDY) {
        return `"${m[0]}" is not a valid calendar date — please enter a real date.`;
      }
      const bothPast =
        (!asDMY || asDMY.getTime() < todayStart.getTime()) &&
        (!asMDY || asMDY.getTime() < todayStart.getTime());
      if (bothPast) {
        return `Date "${m[0]}" is in the past — please enter today or an upcoming future date.`;
      }
      if (year > maxYear) {
        return `Date "${m[0]}" is too far in the future — enter a realistic launch date.`;
      }
    }
  }

  return null;
}

const PAST_RELATIVE_RE =
  /\b(yesterday|last\s+(?:week|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:\d+\s+)?(?:days?|weeks?|months?|years?|din|hafte|hafta|mahine|mahina)\s+ago|already\s+passed)\b/i;

export function validateLogicalConstraints({ answerText, baselineKey = null, now = new Date() } = {}) {
  const cleaned = String(answerText ?? '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return { ok: true, reason: null };

  const refNow = now instanceof Date ? now : new Date(now);
  const todayStart = new Date(refNow.getFullYear(), refNow.getMonth(), refNow.getDate());

  const rangeNormalized = cleaned.replace(
    /(\d[\d,.]*(?:\s?[kKmM])?)\s+[-–—]\s+(?=(?:[$\u20B9\u20AC\u00A3]|rs\.?|inr|usd|eur)?\s*\d)/gi,
    '$1 to '
  );

  const hasWordNegative = /\b(?:negative|minus)\s+(?:[$\u20B9\u20AC\u00A3]|rs\.?|inr|usd|eur)?\s*\d/i.test(rangeNormalized);
  const hasCurrencyNegative =
    /(?:^|[\s(:=])-\s*(?:[$\u20B9\u20AC\u00A3]|(?:rs\.?|inr|usd|eur)\s*)\d[\d,]*(?:\.\d+)?/i.test(rangeNormalized) ||
    /(?:[$\u20B9\u20AC\u00A3]|(?:rs\.?|inr|usd|eur)\s*)-\s*\d[\d,]*(?:\.\d+)?/i.test(rangeNormalized);
  const hasNumericNegative =
    /(?:^|[\s(:=])-\s*\d[\d,]*(?:\.\d+)?/i.test(rangeNormalized);

  if (hasWordNegative || hasCurrencyNegative || hasNumericNegative) {
    if (baselineKey === 'budget' || hasCurrencyNegative) {
      return {
        ok: false,
        reason: 'Budget cannot be negative — enter a positive amount or range (e.g. $1,500–$3,000).',
      };
    }
    if (baselineKey === 'timeline') {
      return {
        ok: false,
        reason: 'Timeline cannot be negative — enter a future date or positive duration.',
      };
    }
    if (baselineKey === 'acceptance') {
      return {
        ok: false,
        reason: 'Revision rounds cannot be negative — enter 0 or a positive number of rounds.',
      };
    }
    if (baselineKey === 'page_count') {
      return {
        ok: false,
        reason: 'Page count cannot be negative — enter at least 1 page or section.',
      };
    }
    if (baselineKey === 'catalog_size') {
      return {
        ok: false,
        reason: 'Catalog size cannot be negative — enter at least 1 product or SKU.',
      };
    }
    return {
      ok: false,
      reason: 'Value cannot be negative — please enter a positive number.',
    };
  }

  for (const m of rangeNormalized.matchAll(/\b(\d+(?:\.\d+)?)\s*%/g)) {
    const pct = Number(m[1]);
    if (Number.isFinite(pct) && pct > 100) {
      return {
        ok: false,
        reason: `Percentage (${m[1]}%) cannot exceed 100% — enter a value between 0% and 100%.`,
      };
    }
  }

  const rangeTarget = rangeNormalized
    .replace(/\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b/g, ' ')
    .replace(/\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/g, ' ');
  const currencyRangeRe =
    /(?:[$\u20B9\u20AC\u00A3]|(?:rs\.?|inr|usd|eur)\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|lakh|lakhs|crore|crores|m|million)?\s*(?:[-–—]|\bto\b)\s*(?:[$\u20B9\u20AC\u00A3]|(?:rs\.?|inr|usd|eur)\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|lakh|lakhs|crore|crores|m|million)?\b/gi;
  for (const m of rangeTarget.matchAll(currencyRangeRe)) {
    const minVal = parseMagnitude(m[1], m[2] || '');
    const maxVal = parseMagnitude(m[3], m[4] || '');
    if (Number.isFinite(minVal) && Number.isFinite(maxVal) && minVal > maxVal) {
      return {
        ok: false,
        reason: `Range is reversed (${m[0].trim()}) — the minimum cannot exceed the maximum.`,
      };
    }
  }

  const dateErr = checkCalendarDates(cleaned, todayStart);
  if (dateErr) {
    return { ok: false, reason: dateErr };
  }

  if (baselineKey === 'timeline') {
    if (PAST_RELATIVE_RE.test(cleaned)) {
      return {
        ok: false,
        reason: 'Timeline cannot be in the past — enter today, a future date, or a positive duration.',
      };
    }
    if (/\b0+(?:\.0+)?\s*(?:days?|weeks?|months?|years?|din|hafte|hafta|mahine|mahina)\b/i.test(cleaned)) {
      return {
        ok: false,
        reason: 'Timeline duration must be greater than zero — enter a future date or positive timeframe.',
      };
    }
    for (const m of cleaned.matchAll(/\b(\d+)\s*(days?|weeks?|months?|years?)\b/gi)) {
      const n = Number(m[1]);
      const unit = m[2].toLowerCase();
      const approxDays = unit.startsWith('year')
        ? n * 365
        : unit.startsWith('month')
          ? n * 30
          : unit.startsWith('week')
            ? n * 7
            : n;
      if (approxDays > 3650) {
        return {
          ok: false,
          reason: `Timeline duration (${m[0]}) is unrealistically long — enter a realistic timeframe.`,
        };
      }
    }
  }

  if (baselineKey === 'budget') {
    const numMatches = [...rangeNormalized.matchAll(/(?:[$\u20B9\u20AC\u00A3]|(?:rs\.?|inr|usd|eur)\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k|lakh|lakhs|crore|crores|m|million)?/gi)];
    if (numMatches.length > 0 && numMatches.every((m) => parseMagnitude(m[1], m[2]) === 0)) {
      return {
        ok: false,
        reason: 'Budget must be greater than zero — enter a positive amount or range.',
      };
    }
  }

  if (baselineKey === 'page_count') {
    if (/^\s*0+(?:\.0+)?\s*(?:pages?|sections?|screens?)?\s*$/i.test(cleaned) || /\b0+\s*(?:pages?|sections?|screens?)\b/i.test(cleaned)) {
      return {
        ok: false,
        reason: 'Page count must be at least 1 — enter a positive number of pages or sections.',
      };
    }
  }
  if (baselineKey === 'catalog_size') {
    if (/^\s*0+(?:\.0+)?\s*(?:products?|skus?|items?)?\s*$/i.test(cleaned) || /\b0+\s*(?:products?|skus?|items?)\b/i.test(cleaned)) {
      return {
        ok: false,
        reason: 'Catalog size must be at least 1 — enter a positive number of products or SKUs.',
      };
    }
  }

  return { ok: true, reason: null };
}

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

export function verifyAnswer({ answerText, baselineKey = null, now = new Date() } = {}) {
  const cleaned = String(answerText ?? '').trim().replace(/\s+/g, ' ');
  const stripped = cleaned.replace(/[.!?,;:'"`~-]+/g, '').trim();

  if (!cleaned) {
    return {
      status: 'unresolved',
      reason: 'Empty or non-substantive response does not establish a requirement.',
      confirmedParts: [],
      missingParts: [],
    };
  }

  const constraint = validateLogicalConstraints({ answerText: cleaned, baselineKey, now });
  if (!constraint.ok) {
    return {
      status: 'unresolved',
      constraintViolation: true,
      reason: constraint.reason,
      confirmedParts: [],
      missingParts: [baselineKey || 'valid value'],
    };
  }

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
