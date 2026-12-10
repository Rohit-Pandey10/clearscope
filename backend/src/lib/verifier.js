import { normalizeWithMap } from './normalize.js';

export const MIN_QUOTE_CHARS = 3;
const WORDCHAR = /[\p{L}\p{N}]/u;

// Deterministic check: does this quote exist, verbatim (after light normalization),
// inside the client's message? Returns exact offsets into the ORIGINAL text.
export function makeVerifier(source) {
  const n = normalizeWithMap(source);
  return function verify(quote) {
    if (typeof quote !== 'string') return { ok: false, reason: 'not_a_string' };
    const q = normalizeWithMap(quote).text.trim();
    // 3 characters minimum, or 2 when it contains a digit (so "8k" or "5d" can be quoted).
    const min = /\p{N}/u.test(q) ? 2 : MIN_QUOTE_CHARS;
    if (q.length < min || !WORDCHAR.test(q)) return { ok: false, reason: 'too_short' };
    let from = 0;
    while (true) {
      const idx = n.text.indexOf(q, from);
      if (idx === -1) return { ok: false, reason: 'not_found' };
      const before = n.text[idx - 1];
      const after = n.text[idx + q.length];
      const startsWord = WORDCHAR.test(q[0]);
      const endsWord = WORDCHAR.test(q[q.length - 1]);
      // A quote must not start or end in the middle of a word ("web" inside "website").
      const okStart = !startsWord || before === undefined || !WORDCHAR.test(before);
      const okEnd = !endsWord || after === undefined || !WORDCHAR.test(after);
      if (okStart && okEnd) {
        const start = n.starts[idx];
        const end = n.ends[idx + q.length - 1];
        return { ok: true, start, end, quote: source.slice(start, end) };
      }
      from = idx + 1;
    }
  };
}
