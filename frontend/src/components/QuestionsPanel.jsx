import AutoText from './AutoText.jsx';

export default function QuestionsPanel({ questions, setQuestions, result, onFocusLink, onCopyOne, onCopyAll }) {
  const edit = (id, text) => setQuestions(questions.map((q) => (q.id === id ? { ...q, text } : q)));
  const remove = (id) => setQuestions(questions.filter((q) => q.id !== id));
  const about = (q) => {
    if (q.linkedTo?.type === 'unclear') {
      const it = result.items.find((i) => i.id === q.linkedTo.itemId);
      return it ? `About “${it.quote}”` : null;
    }
    const b = result.baseline.find((x) => x.key === q.linkedTo?.key);
    return b ? `Not mentioned: ${b.label}` : null;
  };
  return (
    <section aria-labelledby="q-h">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="q-h" className="text-lg font-semibold">Questions for the client</h2>
          <p className="text-sm text-soft">Most important first. Edit, remove, then copy.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onCopyAll} disabled={!questions.length}>Copy all questions</button>
      </div>
      {questions.length === 0 ? (
        <p className="rounded-lg border border-rule bg-white px-4 py-3 text-sm text-soft">Nothing left to ask. Every decision is confirmed in the message.</p>
      ) : (
        <ol className="space-y-2">
          {questions.map((q, i) => (
            <li key={q.id} className="rounded-lg border border-rule bg-white px-4 py-3">
              <div className="flex items-start gap-3">
                <span className="mt-2 w-5 shrink-0 text-right text-sm font-semibold text-soft" aria-hidden="true">{i + 1}.</span>
                <div className="min-w-0 flex-1">
                  <AutoText value={q.text} onChange={(v) => edit(q.id, v)} aria-label={`Question ${i + 1}`} />
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <button type="button" onClick={() => onFocusLink(q)} className="text-left text-soft underline decoration-dotted underline-offset-4 hover:text-ink">{about(q)}</button>
                    <span className="flex gap-1.5">
                      <button type="button" className="btn btn-quiet !px-2.5 !py-1 !text-[13px]" onClick={() => onCopyOne(q)}>Copy</button>
                      <button type="button" className="btn btn-quiet !px-2.5 !py-1 !text-[13px]" onClick={() => remove(q.id)} aria-label={`Remove question ${i + 1}`}>Remove</button>
                    </span>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
