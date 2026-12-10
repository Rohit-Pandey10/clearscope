// Normalizes text for quote matching while remembering where every
// normalized character came from in the ORIGINAL text, so highlights stay exact.
const MAP = {
  '\u2018': "'", '\u2019': "'", '\u201A': "'", '\u201B': "'",
  '\u201C': '"', '\u201D': '"', '\u201E': '"', '\u201F': '"',
  '\u2013': '-', '\u2014': '-', '\u2212': '-', '\u00A0': ' ',
};
const ZERO_WIDTH = /[\u200B-\u200D\u2060\uFEFF]/;

export function normalizeWithMap(input) {
  let text = '';
  const starts = []; // starts[i] = original start index of normalized UTF-16 unit i
  const ends = [];   // ends[i]   = original end index (exclusive)
  let lastSpace = true; // true at start so leading whitespace is dropped
  let pos = 0;
  for (const ch of String(input)) {
    const start = pos;
    const end = pos + ch.length;
    pos = end;
    if (ZERO_WIDTH.test(ch)) continue;
    const mapped = (MAP[ch] ?? ch).normalize('NFKC').toLowerCase();
    for (const piece of mapped) {
      if (/\s/u.test(piece)) {
        if (lastSpace) continue;
        text += ' ';
        starts.push(start); ends.push(end);
        lastSpace = true;
      } else {
        text += piece;
        for (let k = 0; k < piece.length; k++) { starts.push(start); ends.push(end); }
        lastSpace = false;
      }
    }
  }
  return { text, starts, ends };
}
