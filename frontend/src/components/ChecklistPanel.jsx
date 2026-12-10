import { useState } from 'react';

export default function ChecklistPanel({ checklist, setChecklist }) {
  const [draft, setDraft] = useState('');
  const update = (id, patch) => setChecklist(checklist.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const add = (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setChecklist([...checklist, { id: `c-new-${Date.now()}`, text, done: false, kind: 'deliverable' }]);
    setDraft('');
  };
  return (
    <section aria-labelledby="c-h">
      <h2 id="c-h" className="text-lg font-semibold">Deliverables checklist</h2>
      <p className="mb-3 text-sm text-soft">What was asked for, plus the decisions still to settle with the client.</p>
      <ul className="divide-y divide-rule rounded-lg border border-rule bg-white">
        {checklist.map((c) => (
          <li key={c.id} className="flex items-center gap-3 px-4 py-2">
            <input type="checkbox" checked={c.done} onChange={(e) => update(c.id, { done: e.target.checked })} aria-label={`Done: ${c.text}`} className="h-4 w-4 shrink-0 accent-[#14213D]" />
            <input type="text" value={c.text} onChange={(e) => update(c.id, { text: e.target.value })} aria-label="Checklist item"
              className={`min-w-0 flex-1 bg-transparent py-1 text-[15px] ${c.done ? 'text-soft line-through' : ''} ${c.kind === 'open' ? 'italic' : ''}`} />
            <button type="button" className="text-sm text-soft hover:text-gap" onClick={() => setChecklist(checklist.filter((x) => x.id !== c.id))} aria-label={`Remove ${c.text}`}>Remove</button>
          </li>
        ))}
        {checklist.length === 0 && <li className="px-4 py-3 text-sm text-soft">No items yet. Add one below.</li>}
      </ul>
      <form onSubmit={add} className="mt-2 flex gap-2">
        <label htmlFor="new-c" className="sr-only">Add a checklist item</label>
        <input id="new-c" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add an item" className="field !py-1.5" />
        <button type="submit" className="btn btn-quiet">Add item</button>
      </form>
    </section>
  );
}
