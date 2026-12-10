import Badge from './Badge.jsx';

export default function FindingsPanel({ result, activeItem, onSelect, findingRefs }) {
  const missing = result.baseline.filter((b) => b.status === 'missing');
  return (
    <section aria-labelledby="f-h">
      <h2 id="f-h" className="text-lg font-semibold">What the message says</h2>
      <p className="mb-3 text-sm text-soft">Every quote below was checked against the original text. Select one to find it on the left.</p>
      <ul className="divide-y divide-rule rounded-lg border border-rule bg-white">
        {result.items.map((it) => (
          <li key={it.id} ref={(el) => { if (el) findingRefs.current[it.id] = el; }}>
            <button type="button" onClick={() => onSelect(it)} aria-pressed={activeItem === it.id}
              className={`flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-[#EEF2F6] ${activeItem === it.id ? 'bg-[#EEF2F6]' : ''}`}>
              <Badge status={it.status} />
              <span className="min-w-0">
                <span className="font-serif text-[16px]">“{it.quote}”</span>
                <span className="block text-sm text-soft">{it.status === 'unclear' && it.reason ? it.reason : it.label}</span>
              </span>
            </button>
          </li>
        ))}
        {missing.map((b) => (
          <li key={b.key} className="flex items-start gap-3 px-4 py-2.5">
            <Badge status="missing" />
            <span><span className="text-[15px]">{b.label}</span><span className="block text-sm text-soft">The client did not mention this.</span></span>
          </li>
        ))}
        {result.items.length === 0 && missing.length === 0 && <li className="px-4 py-3 text-sm text-soft">Nothing found.</li>}
      </ul>
      {result.rejected.length > 0 && (
        <details className="mt-2 text-sm text-soft">
          <summary className="cursor-pointer">{result.rejected.length} model claim{result.rejected.length > 1 ? 's' : ''} removed because the client never wrote them</summary>
          <ul className="mt-1 list-disc pl-5">{result.rejected.map((r, i) => <li key={i}>“{r.quote}”</li>)}</ul>
        </details>
      )}
    </section>
  );
}
