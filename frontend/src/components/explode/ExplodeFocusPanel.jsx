import { useEffect, useRef, useState } from 'react';

/**
 * Zoomed-in detail inspector shown when a floating part is clicked (FOCUSED state).
 * Supports answering both Word parts (VAGUE -> CLEAR) and Baseline parts (MISSING/VAGUE -> CLEAR),
 * live suggestion chips, Prev/Next neighbor stepping without zooming out, and Zoom out button + Esc.
 */
export function ExplodeFocusPanel({
  part,
  partIndex,
  totalParts,
  onSaveAnswer,
  onZoomOut,
  onPrevPart,
  onNextPart,
  disabled,
}) {
  const [draft, setDraft] = useState(part?.answer || '');
  const inputRef = useRef(null);

  useEffect(() => {
    setDraft(part?.answer || '');
    const t = setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 120);
    return () => clearTimeout(t);
  }, [part?.id, part?.answer]);

  if (!part) return null;

  const isVague = part.status === 'VAGUE';
  const isClear = part.status === 'CLEAR';

  const statusBadgeClass = isClear
    ? 'bg-success-container text-on-success-container border-success/40'
    : isVague
      ? 'bg-primary-container text-on-primary-container border-primary/55'
      : 'bg-white/10 text-on-surface-variant border-white/20';

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    onSaveAnswer(part, clean);
  };

  return (
    <>
      {/* Top-Right Controls: Prev/Next neighbor arrows + Zoom out button */}
      <div className="fixed top-4 right-4 sm:top-7 sm:right-8 z-40 flex items-center gap-2">
        <div className="explode-hud-chip rounded-md flex items-center overflow-hidden">
          <button
            id="explode-prev-part-btn"
            type="button"
            disabled={disabled}
            onClick={onPrevPart}
            aria-label="Previous part"
            className="px-2.5 py-2 text-on-surface-variant hover:text-on-surface hover:bg-white/5 disabled:opacity-40 transition-colors"
          >
            <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4" aria-hidden="true">
              <path
                d="M12.5 5.5L8 10L12.5 14.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <span className="font-mono-stitch text-[11px] px-2 text-on-surface-variant tabular-nums border-x border-white/10">
            {String(partIndex + 1).padStart(2, '0')} / {String(totalParts).padStart(2, '0')}
          </span>
          <button
            id="explode-next-part-btn"
            type="button"
            disabled={disabled}
            onClick={onNextPart}
            aria-label="Next part"
            className="px-2.5 py-2 text-on-surface-variant hover:text-on-surface hover:bg-white/5 disabled:opacity-40 transition-colors"
          >
            <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4" aria-hidden="true">
              <path
                d="M7.5 5.5L12 10L7.5 14.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>

        <button
          id="explode-zoom-out-btn"
          type="button"
          disabled={disabled}
          onClick={onZoomOut}
          className="explode-hud-chip inline-flex items-center gap-2 px-3.5 py-2 rounded-md font-label text-[13px] font-medium text-on-surface hover:border-primary/70 disabled:opacity-45 transition-colors"
        >
          <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4 text-primary" aria-hidden="true">
            <path
              d="M15.5 10H4.5M4.5 10L9 5.5M4.5 10L9 14.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Zoom out</span>
          <kbd className="font-mono-stitch text-[10px] text-on-surface-variant border border-white/15 px-1.5 py-0.5 rounded">
            Esc
          </kbd>
        </button>
      </div>

      {/* Centered Expanded Detail Panel */}
      <div className="fixed inset-0 z-30 flex items-center justify-center pointer-events-none px-4 sm:px-8 pt-14 pb-4 sm:py-0">
        <article
          role="dialog"
          aria-label={`Inspecting ${part.label}`}
          data-testid="explode-focus-panel"
          className="pointer-events-auto relative w-[560px] max-w-[94vw] max-h-[84dvh] overflow-y-auto explode-glass border border-white/15 rounded-xl p-5 sm:p-7 text-left"
        >
          {/* Technical corner brackets around the expanded inspector */}
          <span aria-hidden="true" className="absolute -top-1.5 -left-1.5 w-4 h-4 border-t-2 border-l-2 border-primary" />
          <span aria-hidden="true" className="absolute -top-1.5 -right-1.5 w-4 h-4 border-t-2 border-r-2 border-primary" />
          <span aria-hidden="true" className="absolute -bottom-1.5 -left-1.5 w-4 h-4 border-b-2 border-l-2 border-primary" />
          <span aria-hidden="true" className="absolute -bottom-1.5 -right-1.5 w-4 h-4 border-b-2 border-r-2 border-primary" />

          {/* Header row: ID tag + Status + Category */}
          <header className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <span className="font-mono-stitch text-[11px] tracking-widest text-primary">
                {part.tag}
              </span>
              <span className="font-mono-stitch text-[11px] text-on-surface-variant">
                · {part.category}
              </span>
            </div>
            <span
              data-testid="explode-focus-status"
              className={`font-mono-stitch text-[11px] px-2.5 py-0.5 rounded border ${statusBadgeClass}`}
            >
              {part.status}
            </span>
          </header>

          {/* Word or Baseline Area Heading */}
          <div className="mb-4">
            <span className="font-mono-stitch text-[10px] uppercase tracking-widest text-on-surface-variant block mb-1">
              {part.kind === 'word' ? 'EXTRACTED PROMPT PART' : 'BASELINE COVERAGE AREA'}
            </span>
            <h2
              className={
                part.kind === 'word'
                  ? 'font-quote italic text-[32px] leading-[38px] text-on-surface'
                  : 'font-headline text-[28px] leading-[34px] font-semibold text-on-surface'
              }
            >
              {part.kind === 'word' ? `“${part.label}”` : part.label}
            </h2>
          </div>

          {/* Diagnostic Reason */}
          <div className="rounded-md bg-white/[0.04] border border-white/10 px-4 py-3 mb-5">
            <span className="font-mono-stitch text-[10px] uppercase tracking-widest text-on-surface-variant block mb-1">
              {isClear ? 'STATUS NOTE' : part.kind === 'word' ? 'WHY THIS IS VAGUE' : 'WHAT IS MISSING'}
            </span>
            <p className="text-[14px] leading-[21px] text-on-surface">
              {part.reason}
            </p>
          </div>

          {/* Clarifying Question + Input + Suggestion Chips */}
          <div>
            <label
              htmlFor="explode-part-answer-input"
              className="font-mono-stitch text-[10px] uppercase tracking-widest text-primary block mb-1.5"
            >
              CLARIFYING QUESTION
            </label>
            <p className="text-[15px] leading-[22px] text-on-surface mb-4">
              {part.question}
            </p>

            {/* Quick Suggestion Chips */}
            <div className="flex flex-wrap gap-2 mb-4">
              {part.chips.map((chip) => {
                const selected = part.answer === chip;
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      setDraft(chip);
                      onSaveAnswer(part, chip);
                    }}
                    className={`px-3 py-1.5 rounded border font-mono-stitch text-[12px] transition-colors ${
                      selected
                        ? 'bg-primary/20 border-primary text-primary'
                        : 'bg-surface-container-high border-outline text-on-surface-variant hover:border-primary hover:text-on-surface'
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>

            {/* Free-text Answer Form */}
            <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
              <input
                ref={inputRef}
                id="explode-part-answer-input"
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Type client's answer to lock this part..."
                className="flex-1 bg-[#0D0D0D] border border-white/15 focus:border-primary rounded-md px-3.5 py-2.5 text-[14px] text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none"
              />
              <button
                id="explode-save-answer-btn"
                type="submit"
                disabled={!draft.trim()}
                className="px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-90 disabled:opacity-45 transition-opacity shrink-0"
              >
                Confirm
              </button>
            </form>

            {part.answered ? (
              <div className="mt-3 flex items-center justify-between text-[12px] font-mono-stitch text-on-success-container">
                <span>✓ Locked into Project Brief (V score → 0.0)</span>
                <button
                  type="button"
                  onClick={() => {
                    setDraft('');
                    onSaveAnswer(part, '');
                  }}
                  className="text-on-surface-variant hover:text-on-surface underline underline-offset-4"
                >
                  Clear answer
                </button>
              </div>
            ) : part.answer && part.verification && part.verification.status !== 'resolved' ? (
              <div
                role="alert"
                className="mt-3 rounded-md border border-primary/45 bg-primary/10 px-3 py-2 text-[12px] text-on-surface flex items-start justify-between gap-3"
              >
                <span>
                  {part.verification.status === 'partial'
                    ? `Partial answer — ${part.verification.reason}`
                    : `Not counted as answered — ${part.verification.reason}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDraft('');
                    onSaveAnswer(part, '');
                  }}
                  className="shrink-0 font-mono-stitch text-[11px] text-on-surface-variant hover:text-on-surface underline underline-offset-4"
                >
                  Clear
                </button>
              </div>
            ) : null}
          </div>
        </article>
      </div>
    </>
  );
}

