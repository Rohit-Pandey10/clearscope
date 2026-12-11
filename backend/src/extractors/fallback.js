import { findVague } from '../lib/lexicon.js';
import { DATE_RE, BUDGET_RE } from '../lib/baseline.js';

const g = (re) => new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
const DELIVERABLE = /\b(landing pages?|web ?sites?|web pages?|web apps?|mobile apps?|e-?commerce (?:stores?|sites?)|online stores?|shopify stores?|stores?|portfolios?|dashboards?|logos?|branding|presentation sites?|redesign|mockups?|prototypes?|videos?|reels?|posters?|chatbots?|crm|apps?)\b/i;
const FEATURE = /\b(contact form|log-?in|sign[- ]?up|payments?|checkout|cart|booking|search|blog|newsletter|live chat|admin panel|cms|call[- ]to[- ]action|social media links?|google reviews|seo|analytics|dark mode|notifications?|menu)\b/i;
const ASSET = '(?:logos?|photos?|images?|content|copy|text|script|branding|brand \\w+|assets?)';
const CONTENT = new RegExp(`\\b(?:my|our)\\s+(?:\\w+\\s+)?${ASSET}\\b|\\b${ASSET}\\s+(?:is|are)\\s+ready\\b|\\b(?:i|we)(?:'ll| will)\\s+(?:provide|send|write|share|supply|give|upload)\\b[^.\\n]*`, 'i');
const ACCEPT = /\b\d+\s+(?:rounds? of\s+)?revisions?\b|\bsign[- ]?off\b|\bapproval\b/i;

// Rule-based extractor used when no model is reachable. Quotes are exact spans by construction.
export function fallbackExtract(text) {
  const items = [];
  const push = (re, make) => { for (const m of text.matchAll(g(re))) items.push({ ...make(m[0]), quote: m[0], start: m.index, end: m.index + m[0].length }); };
  push(DELIVERABLE, (q) => ({ label: `Deliverable: ${q}`, category: 'deliverable', baseline: 'scope', status: 'confirmed' }));
  push(FEATURE, (q) => ({ label: `Feature: ${q}`, category: 'feature', baseline: 'scope', status: 'confirmed' }));
  push(DATE_RE, (q) => ({ label: `Timing: ${q}`, category: 'date', baseline: 'timeline', status: 'confirmed' }));
  push(BUDGET_RE, (q) => ({ label: `Budget: ${q}`, category: 'constraint', baseline: 'budget', status: 'confirmed' }));
  push(CONTENT, (q) => ({ label: `Content: ${q}`, category: 'responsibility', baseline: 'content', status: 'confirmed' }));
  push(ACCEPT, (q) => ({ label: `Completion: ${q}`, category: 'constraint', baseline: 'acceptance', status: 'confirmed' }));
  for (const v of findVague(text)) {
    items.push({ label: `Vague wording: ${v.term}`, category: v.kind === 'timeline' ? 'date' : 'style',
      baseline: v.kind === 'timeline' ? 'timeline' : v.kind === 'size' ? 'scope' : 'none', status: 'unclear', quote: text.slice(v.start, v.end), start: v.start, end: v.end });
  }
  // Drop spans swallowed by a longer one.
  items.sort((a, b) => (b.end - b.start) - (a.end - a.start));
  const kept = [];
  for (const it of items) if (!kept.some((k) => it.start < k.end && k.start < it.end)) kept.push(it);
  return kept.sort((a, b) => a.start - b.start).map(({ start, end, ...rest }) => rest);
}
