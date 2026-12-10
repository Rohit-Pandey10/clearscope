import { useCallback, useEffect, useRef, useState } from 'react';
import { analyze, health, saveDraft, loadDraft } from './api.js';
import { buildExportText, copyText, questionsText } from './lib/export.js';
import SourcePane from './components/SourcePane.jsx';
import BriefPanel from './components/BriefPanel.jsx';
import QuestionsPanel from './components/QuestionsPanel.jsx';
import ChecklistPanel from './components/ChecklistPanel.jsx';
import FindingsPanel from './components/FindingsPanel.jsx';

const smooth = () => (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

export default function App() {
  const [text, setText] = useState('');
  const [phase, setPhase] = useState('input'); // input | loading | result
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [slow, setSlow] = useState(false);
  const [briefValues, setBriefValues] = useState({});
  const [checklist, setChecklist] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [activeItem, setActiveItem] = useState(null);
  const [flashKey, setFlashKey] = useState(null);
  const [toast, setToast] = useState('');
  const [draftsOn, setDraftsOn] = useState(false);
  const markRefs = useRef({}); const findingRefs = useRef({}); const sectionRefs = useRef({});
  const toastTimer = useRef(null);

  const say = useCallback((msg) => { setToast(msg); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 2500); }, []);

  const hydrate = useCallback((r, saved) => {
    setResult(r);
    setBriefValues(saved?.briefValues ?? Object.fromEntries(r.brief.sections.map((s) => [s.key, s.value])));
    setChecklist(saved?.checklist ?? r.checklist.map((c) => ({ id: c.id, text: c.text, done: false, kind: c.kind })));
    setQuestions(saved?.questions ?? r.questions.map((q) => ({ id: q.id, text: q.text, linkedTo: q.linkedTo })));
    setActiveItem(null);
    setPhase('result');
  }, []);

  useEffect(() => {
    health().then((h) => setDraftsOn(Boolean(h.drafts)));
    const id = new URLSearchParams(window.location.search).get('draft');
    if (id) loadDraft(id).then(({ payload }) => { setText(payload.text); hydrate(payload.result, payload); }).catch((e) => setError(e.message));
  }, [hydrate]);

  const run = async () => {
    setError(''); setSlow(false); setPhase('loading');
    const timer = setTimeout(() => setSlow(true), 4000);
    try { hydrate(await analyze(text), null); }
    catch (e) { setError(e.message); setPhase('input'); }
    finally { clearTimeout(timer); setSlow(false); }
  };

  const selectItem = (item, { fromMark = false } = {}) => {
    setActiveItem(item.id);
    const target = fromMark ? findingRefs.current[item.id] : markRefs.current[item.id];
    target?.scrollIntoView({ block: 'nearest', behavior: smooth() });
  };
  const focusQuestionLink = (q) => {
    if (q.linkedTo?.type === 'unclear') {
      const it = result.items.find((i) => i.id === q.linkedTo.itemId);
      if (it) selectItem(it);
    } else if (q.linkedTo?.key) {
      setFlashKey(null); requestAnimationFrame(() => setFlashKey(q.linkedTo.key));
      sectionRefs.current[q.linkedTo.key]?.scrollIntoView({ block: 'center', behavior: smooth() });
    }
  };

  const copyAll = async () => say((await copyText(buildExportText({ source: result.source, result, briefValues, checklist, questions }))) ? 'Brief copied' : 'Copy failed. Select the text and copy it manually.');
  const copyQs = async () => say((await copyText(questionsText(questions))) ? 'Questions copied' : 'Copy failed');
  const copyOne = async (q) => say((await copyText(q.text)) ? 'Question copied' : 'Copy failed');
  const save = async () => {
    try {
      const { id } = await saveDraft({ text, result, briefValues, checklist, questions });
      const url = `${window.location.origin}${window.location.pathname}?draft=${id}`;
      say((await copyText(url)) ? 'Draft saved. Link copied' : `Draft saved: ${url}`);
    } catch (e) { say(e.message); }
  };

  const counts = result && {
    confirmed: result.items.filter((i) => i.status === 'confirmed').length,
    unclear: result.items.filter((i) => i.status === 'unclear').length,
    missing: result.baseline.filter((b) => b.status === 'missing').length,
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-5 sm:px-6">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">ClearScope</h1>
          <p className="text-[15px] text-soft">See what a client actually said, what is vague, and what they never decided.</p>
        </div>
        {phase === 'result' && (
          <button type="button" className="btn btn-quiet" onClick={() => { setPhase('input'); setText(''); setResult(null); }}>Start a new request</button>
        )}
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <div className="lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-auto">
          <SourcePane phase={phase} text={text} setText={setText} onAnalyze={run} onEdit={() => setPhase('input')} result={result}
            activeItem={activeItem} onMarkClick={(it) => selectItem(it, { fromMark: true })} markRefs={markRefs} error={error} slow={slow} />
        </div>

        <div className="min-w-0">
          {phase !== 'result' ? (
            <div className="rounded-lg border border-dashed border-rule px-6 py-10 text-[15px] text-soft">
              <p className="font-medium text-ink">Your draft brief will appear here.</p>
              <p className="mt-1 max-w-prose">You will get the confirmed requirements, the wording that needs a decision, a deliverables checklist and the questions to send back. All of it editable and ready to copy.</p>
            </div>
          ) : (
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rule bg-white px-4 py-3">
                <p className="text-[15px]" data-testid="summary">
                  <strong>{counts.confirmed}</strong> confirmed, <strong>{counts.unclear}</strong> unclear, <strong>{counts.missing}</strong> not mentioned.
                  <span className="ml-2 text-sm text-soft">{result.meta.mode === 'llm' ? `Read with ${result.meta.provider}.` : 'Read with built-in rules.'}</span>
                </p>
                <span className="flex gap-2">
                  {draftsOn && <button type="button" className="btn btn-quiet" onClick={save}>Save draft</button>}
                  <button type="button" className="btn btn-primary" onClick={copyAll}>Copy full brief</button>
                </span>
              </div>
              {result.warnings.length > 0 && (
                <ul className="rounded-md bg-warn-bg px-4 py-2 text-sm text-warn">{result.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
              )}
              <BriefPanel result={result} values={briefValues} setValue={(k, v) => setBriefValues((p) => ({ ...p, [k]: v }))} flashKey={flashKey} sectionRefs={sectionRefs} />
              <QuestionsPanel questions={questions} setQuestions={setQuestions} result={result} onFocusLink={focusQuestionLink} onCopyOne={copyOne} onCopyAll={copyQs} />
              <ChecklistPanel checklist={checklist} setChecklist={setChecklist} />
              <FindingsPanel result={result} activeItem={activeItem} onSelect={(it) => selectItem(it)} findingRefs={findingRefs} />
            </div>
          )}
        </div>
      </div>

      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 flex justify-center">
        {toast && <span className="rounded-md bg-ink px-4 py-2 text-sm text-white shadow-lg">{toast}</span>}
      </div>
    </div>
  );
}
