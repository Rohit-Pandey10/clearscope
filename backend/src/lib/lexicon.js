// Curated vague-word lexicon (English + common Hinglish). Deterministic: no model involved.
const GROUPS = {
  style: [
    'modern', 'clean', 'premium', 'sleek', 'minimal', 'minimalist', 'professional', 'attractive', 'beautiful',
    'eye-catching', 'catchy', 'creative', 'unique', 'stylish', 'elegant', 'fancy', 'trendy', 'nice', 'simple',
    'aesthetic', 'polished', 'user-friendly', 'good-looking', 'proper', 'standard', 'basic', 'badhiya', 'mast', 'sundar',
    'achha', 'accha', 'simple sa', 'luxury',
  ],
  timeline: [
    'asap', 'as soon as possible', 'quickly', 'quick turnaround', 'quick', 'fast', 'urgent', 'urgently', 'soon',
    'immediately', 'at the earliest', 'jaldi', 'fatafat',
    'by the end of the month', 'by end of the month', 'by end of month', 'end of the month', 'end of month',
    'by end of week', 'end of week', 'next month', 'next week', 'this month', 'this week', 'right away',
  ],
  size: [
    'small', 'a few', 'few', 'some', 'couple of', 'several', 'many', 'a bunch of', 'big', 'large', 'scalable',
    'thoda', 'zyada',
  ],
  openEnded: [
    'and so on', 'and more', 'etc.', 'etc', 'and stuff', 'and things',
  ],
  people: [
    'the team', 'our team', 'my team', 'stakeholders', 'users', 'customers', 'management',
  ],
  budget: [
    'budget-friendly', 'low budget', 'tight budget', 'small budget', 'inexpensive', 'affordable',
    'reasonable', 'cheap', 'sasta', 'kam budget',
  ],
};

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ALL = Object.entries(GROUPS).flatMap(([kind, terms]) => terms.map((term) => ({ term, kind })));
ALL.sort((a, b) => b.term.length - a.term.length);
const KIND = new Map(ALL.map((e) => [e.term, e.kind]));
const RE = new RegExp(
  `(?<![\\p{L}\\p{N}])(${ALL.map((e) => esc(e.term)).join('|')})(?![\\p{L}\\p{N}])`,
  'giu'
);

export function findVague(text) {
  const out = [];
  for (const m of text.matchAll(RE)) {
    const raw = m[1];
    out.push({
      term: raw,
      kind: KIND.get(raw.toLowerCase()) ?? 'style',
      start: m.index,
      end: m.index + raw.length,
    });
  }
  return out;
}

export function vagueTermIn(quote) {
  const hits = findVague(quote);
  return hits.length ? hits[0] : null;
}

export function questionForVague(term, kind) {
  if (kind === 'timeline') return `You mentioned "${term}" — what exact date do you want this live by?`;
  if (kind === 'size') return `When you say "${term}", roughly how many pages, screens, or items do you picture?`;
  if (kind === 'openEnded') return `You wrote "${term}" — what exact items should we include in that list?`;
  if (kind === 'people') return `You mentioned "${term}" — who specifically is involved, and who gives the final okay?`;
  if (kind === 'budget') return `You mentioned "${term}" — what dollar or rupee range feels comfortable for you?`;
  if (kind === 'style') return `To make "${term}" clear, could you share 2–3 examples you like and what you like about them?`;
  return `When you say "${term}", what does that mean to you in practice?`;
}
