const STYLES = {
  confirmed: { label: 'Confirmed', glyph: '\u2713', cls: 'bg-ok-bg text-ok' },
  covered: { label: 'Confirmed', glyph: '\u2713', cls: 'bg-ok-bg text-ok' },
  unclear: { label: 'Unclear', glyph: '?', cls: 'bg-warn-bg text-warn' },
  missing: { label: 'Missing', glyph: '!', cls: 'bg-gap-bg text-gap' },
};

// Always a text label plus a glyph, so status is never conveyed by color alone.
export default function Badge({ status }) {
  const s = STYLES[status] ?? STYLES.unclear;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold ${s.cls}`}>
      <span aria-hidden="true">{s.glyph}</span>{s.label}
    </span>
  );
}
