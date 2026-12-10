import Badge from './Badge.jsx';
import AutoText from './AutoText.jsx';

export default function BriefPanel({ result, values, setValue, flashKey, sectionRefs }) {
  return (
    <section aria-labelledby="brief-h">
      <h2 id="brief-h" className="text-lg font-semibold">Draft brief</h2>
      <p className="mb-3 text-sm text-soft">Built only from what the client confirmed. Edit anything; open items stay marked “To be confirmed”.</p>
      <div className="divide-y divide-rule rounded-lg border border-rule bg-white">
        {result.brief.sections.map((s) => (
          <div key={s.key} ref={(el) => { if (el) sectionRefs.current[s.key] = el; }}
            className={`px-4 py-3 ${flashKey === s.key ? 'flash' : ''}`}>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <label htmlFor={`b-${s.key}`} className="text-sm font-semibold">{s.label}</label>
              <Badge status={s.status} />
            </div>
            <AutoText id={`b-${s.key}`} value={values[s.key] ?? s.value} onChange={(v) => setValue(s.key, v)}
              className={(values[s.key] ?? s.value) === 'To be confirmed' ? 'italic text-soft' : ''} />
          </div>
        ))}
      </div>
      {result.brief.otherConfirmed.length > 0 && (
        <div className="mt-3 rounded-lg border border-rule bg-white px-4 py-3">
          <h3 className="mb-1 text-sm font-semibold">Other details the client confirmed</h3>
          <ul className="list-disc space-y-0.5 pl-5 text-[15px]">{result.brief.otherConfirmed.map((o) => <li key={o.itemId}>{o.text}</li>)}</ul>
        </div>
      )}
    </section>
  );
}
