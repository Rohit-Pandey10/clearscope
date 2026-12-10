// Curated vague-word lexicon (English + common Hinglish). Deterministic: no model involved.
const GROUPS = {
  style: ['modern', 'clean', 'premium', 'sleek', 'minimal', 'minimalist', 'professional', 'attractive', 'beautiful',
    'eye-catching', 'catchy', 'creative', 'unique', 'stylish', 'elegant', 'fancy', 'trendy', 'nice', 'simple',
    'aesthetic', 'polished', 'user-friendly', 'good-looking', 'proper', 'standard', 'basic', 'badhiya', 'mast', 'sundar',
    'achha', 'accha', 'simple sa'],
  timeline: ['asap', 'as soon as possible', 'quickly', 'quick turnaround', 'quick', 'fast', 'urgent', 'urgently', 'soon',
    'immediately', 'at the earliest', 'jaldi', 'fatafat'],
  size: ['small', 'few', 'couple of', 'several', 'many', 'a bunch of', 'big', 'large', 'thoda', 'zyada'],
};

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ALL = Object.entries(GROUPS).flatMap(([kind, terms]) => terms.map((term) => ({ term, kind })));
ALL.sort((a, b) => b.term.length - a.term.length);
const KIND = new Map(ALL.map((e) => [e.term, e.kind]));
const RE = new RegExp(`(?<![\\p{L}\\p{N}])(${ALL.map((e) => esc(e.term)).join('|')})(?![\\p{L}\\p{N}])`, 'giu');

export function findVague(text) {
  const out = [];
  for (const m of text.matchAll(RE)) {
    out.push({ term: m[1], kind: KIND.get(m[1].toLowerCase()) ?? 'style', start: m.index, end: m.index + m[1].length });
  }
  return out;
}

export function vagueTermIn(quote) {
  const hits = findVague(quote);
  return hits.length ? hits[0] : null;
}

export function questionForVague(term, kind) {
  if (kind === 'timeline') return 'What exact date does this need to be live by, and what is driving that date?';
  if (kind === 'size') return `Roughly how many pages, screens or items does "${term}" mean here?`;
  if (kind === 'style' && ['modern', 'clean', 'premium', 'sleek', 'minimal', 'minimalist', 'stylish', 'elegant', 'fancy', 'trendy', 'aesthetic', 'polished', 'badhiya', 'mast', 'sundar', 'achha', 'accha', 'eye-catching', 'catchy', 'attractive', 'beautiful', 'good-looking', 'nice'].includes(term.toLowerCase()))
    return 'Could you share 2\u20133 websites or designs you like, and what you like about each?';
  return `When you say "${term}", what would that look like to you? Any example or something we can measure?`;
}
