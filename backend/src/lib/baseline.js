// Universal baseline of decisions every project needs. The MODEL does not decide what is missing;
// this fixed list does.
export const BASELINE = [
  { key: 'scope', label: 'Deliverable scope (pages / features)', priority: 1,
    question: 'Which pages or core features do you need at launch?' },
  { key: 'timeline', label: 'Timeline / deadline', priority: 2,
    question: 'Is there a specific date this has to be live by?' },
  { key: 'content', label: 'Content & asset ownership', priority: 3,
    question: 'Who will write the copy and supply images, logo and other assets?' },
  { key: 'acceptance', label: 'Definition of done', priority: 4,
    question: 'How will we both know the work is finished and accepted (for example, number of revision rounds and who signs off)?' },
  { key: 'budget', label: 'Budget & constraints', priority: 5,
    question: 'What budget range and constraints (tech stack, hosting, integrations) should I plan around?' },
];
export const BASELINE_KEYS = BASELINE.map((b) => b.key);

const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*';
export const DATE_RE = new RegExp(
  `\\b(\\d{1,2}(st|nd|rd|th)?\\s*(of\\s+)?${MONTH}|${MONTH}\\s*\\d{1,2}(st|nd|rd|th)?|\\d{1,2}[/\\-.]\\d{1,2}([/\\-.]\\d{2,4})?|(within|in|by)\\s+\\d+\\s*(day|week|month|din|hafte|hafta|mahina|mahine)s?|\\d+\\s*(day|week|month|din|hafte|hafta|mahina|mahine)s?|by\\s+(mon|tue|wed|thu|fri|sat|sun|tomorrow|today|next\\s+(?:mon|tue|wed|thu|fri|sat|sun))[a-z]*|deadline|eod|eow)\\b`, 'i');
export const BUDGET_RE = /([$\u20B9\u20AC\u00A3]\s?\d[\d,.]*)|\b(rs\.?|inr|usd|eur)\s?\d|\d[\d,.]*\s?(k|lakh|lakhs|rupees|dollars|usd|inr)\b|\bbudget\b[^.]*\d/i;
const CONTENT_RE = /\b(copy|copywriting|content|text|script|images?|photos?|videos?|logo|logos|brand\w*|colou?rs?|fonts?|assets?|graphics?|material|written|write)\b/i;
const ACCEPT_RE = /\b(revisions?|rounds? of|sign[- ]?off|approv\w*|accept\w*|done when|complete when|delivered as|testing|qa)\b/i;

// Deterministic plausibility guards: a "confirmed" item must actually look like what its slot claims.
export function guardFor(baselineKey, quote) {
  const fail = (reason) => ({ ok: false, reason });
  switch (baselineKey) {
    case 'timeline': return DATE_RE.test(quote) ? { ok: true } : fail('No concrete date or duration in this quote.');
    case 'budget': return BUDGET_RE.test(quote) ? { ok: true } : fail('No concrete amount in this quote.');
    case 'content': return CONTENT_RE.test(quote) ? { ok: true } : fail('Quote does not say who supplies content or assets.');
    case 'acceptance': return ACCEPT_RE.test(quote) ? { ok: true } : fail('Quote does not state how completion is decided.');
    default: return { ok: true };
  }
}
