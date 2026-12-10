// Splits the original message into plain and marked pieces using the verified offsets from the API.
export function buildSegments(source, items) {
  const sorted = [...items].filter((i) => Number.isInteger(i.start) && Number.isInteger(i.end) && i.end > i.start)
    .sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  const out = [];
  let pos = 0;
  for (const item of sorted) {
    if (item.start < pos) continue; // overlaps an earlier mark: skip rendering, it stays in the list
    if (item.start > pos) out.push({ text: source.slice(pos, item.start) });
    out.push({ text: source.slice(item.start, item.end), item });
    pos = item.end;
  }
  if (pos < source.length) out.push({ text: source.slice(pos) });
  return out;
}
