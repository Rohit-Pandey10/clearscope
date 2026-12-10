import { buildSegments } from '../lib/segments.js';
import { EXAMPLES } from '../examples.js';

const MAX = 5000;

export default function SourcePane({ phase, text, setText, onAnalyze, onEdit, result, activeItem, onMarkClick, markRefs, error, slow }) {
  const busy = phase === 'loading';

  if (phase === 'result' && result) {
    const segs = buildSegments(result.source, result.items);
    return (
      <section aria-labelledby="src-h" className="rounded-lg border border-rule bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-rule px-5 py-3">
          <h2 id="src-h" className="text-base font-semibold">Client message</h2>
          <button type="button" className="btn btn-quiet !py-1.5" onClick={onEdit}>Edit message</button>
        </div>
        <p className="whitespace-pre-wrap px-5 py-5 font-serif text-[17px] leading-8" data-testid="source-text">
          {segs.map((s, i) => s.item ? (
            <button key={i} type="button" ref={(el) => { if (el) markRefs.current[s.item.id] = el; }}
              onClick={() => onMarkClick(s.item)}
              aria-label={`${s.item.status === 'confirmed' ? 'Confirmed' : 'Unclear'}: ${s.text}`}
              title={s.item.status === 'confirmed' ? 'Confirmed' : `Unclear: ${s.item.reason ?? ''}`}
              className={`mark ${s.item.status === 'confirmed' ? 'mark-confirmed' : 'mark-unclear'} ${activeItem === s.item.id ? 'mark-active' : ''}`}>
              {s.text}
            </button>
          ) : <span key={i}>{s.text}</span>)}
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-rule px-5 py-3 text-sm text-soft">
          <span><span className="mark mark-confirmed">solid underline</span> confirmed by the client</span>
          <span><span className="mark mark-unclear">wavy underline</span> unclear wording</span>
          <span>Select any mark to see why.</span>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="src-h" className="rounded-lg border border-rule bg-white">
      <div className="border-b border-rule px-5 py-3">
        <h2 id="src-h" className="text-base font-semibold">Paste the client's message</h2>
        <p className="mt-0.5 text-sm text-soft">Exactly as they sent it. ClearScope never rewrites it.</p>
      </div>
      <div className="px-5 py-4">
        <label htmlFor="msg" className="sr-only">Client message</label>
        <textarea id="msg" value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX} rows={9} disabled={busy}
          placeholder={'For example: Build a modern website quickly.'}
          className="field min-h-[12rem] font-serif text-[17px] leading-8" />
        <div className="mt-1 flex justify-between text-xs text-soft">
          <span>Works with English and Hinglish.</span><span>{text.length} / {MAX}</span>
        </div>
        {error && <p role="alert" className="mt-3 rounded-md bg-gap-bg px-3 py-2 text-sm text-gap">{error}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-primary" disabled={busy || !text.trim()} onClick={onAnalyze}>
            {busy ? 'Reading the message…' : 'Review this request'}
          </button>
          {busy && slow && <span className="text-sm text-soft">The server may be waking up. The first request can take up to a minute.</span>}
        </div>
        <div className="mt-6 border-t border-rule pt-4">
          <p className="mb-2 text-sm font-medium">No message handy? Try an example</p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button key={ex.name} type="button" disabled={busy} onClick={() => setText(ex.text)} className="btn btn-quiet !py-1.5 !text-[13px]">{ex.name}</button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
