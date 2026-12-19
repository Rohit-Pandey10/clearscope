import { useEffect, useRef, useState } from 'react';
import { validateLogicalConstraints } from '../../lib/answerCheck.js';
import { getPartDisplay } from './explodeParts.js';

/**
 * Zoomed-in detail inspector shown when a floating part is clicked (FOCUSED state).
 * Supports answering both Word parts (VAGUE -> CLEAR) and Baseline parts (MISSING/VAGUE -> CLEAR),
 * live suggestion chips, Prev/Next neighbor stepping without zooming out, and Zoom out button + Esc.
 */
export function ExplodeFocusPanel({
  part,
  partIndex,
  totalParts,
  compactChrome = false,
  onSaveAnswer,
  onInspectCitation,
  onZoomOut,
  onPrevPart,
  onNextPart,
  disabled,
}) {
  const existingAnswer = part?.answer || part?.effectiveAnswer || '';
  const [draft, setDraft] = useState(existingAnswer);
  const inputRef = useRef(null);
  const backdropDownRef = useRef(null);

  useEffect(() => {
    setDraft(part?.answer || part?.effectiveAnswer || '');
    const t = setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 120);
    return () => clearTimeout(t);
  }, [part?.id, part?.answer, part?.effectiveAnswer]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(48, Math.min(el.scrollHeight, 160))}px`;
  }, [draft, part?.id]);

  if (!part) return null;

  const display = getPartDisplay(part);
  const isVague = part.status === 'VAGUE';
  const isClear = part.status === 'CLEAR';

  const statusDotClass = isClear
    ? 'bg-[#22C55E]'
    : isVague
      ? 'bg-[#FF4D2A]'
      : 'bg-[#969188]';

  const statusTextClass = isClear
    ? 'text-[#4ADE80]'
    : isVague
      ? 'text-[#FF4D2A]'
      : 'text-[#C9C4BA]';

  const constraintKey = part.baselineKey || part.slotId || null;
  const liveConstraint = draft.trim()
    ? validateLogicalConstraints({ answerText: draft.trim(), baselineKey: constraintKey })
    : { ok: true, reason: null };

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || !liveConstraint.ok) return;
    onSaveAnswer(part, clean);
    onZoomOut?.();
  };

  const navControls = (
    <div className="explode-hud-chip rounded flex items-center overflow-hidden min-h-[38px] sm:min-h-[40px] shrink-0">
      <button
        id="explode-prev-part-btn"
        type="button"
        disabled={disabled}
        onClick={onPrevPart}
        aria-label="Previous part"
        className="px-2.5 sm:px-3 py-2 text-[#C9C4BA] hover:text-[#F5F2EB] hover:bg-[#1C1C21] disabled:opacity-40 transition-colors"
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
      <span className="font-mono-stitch text-[12px] sm:text-[13px] px-2 sm:px-3 text-[#C9C4BA] tabular-nums border-x border-[#F5F2EB]/[0.13] whitespace-nowrap">
        {String(partIndex + 1).padStart(2, '0')} / {String(totalParts).padStart(2, '0')}
      </span>
      <button
        id="explode-next-part-btn"
        type="button"
        disabled={disabled}
        onClick={onNextPart}
        aria-label="Next part"
        className="px-2.5 sm:px-3 py-2 text-[#C9C4BA] hover:text-[#F5F2EB] hover:bg-[#1C1C21] disabled:opacity-40 transition-colors"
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
  );

  const zoomOutBtn = (
    <button
      id="explode-zoom-out-btn"
      type="button"
      disabled={disabled}
      onClick={onZoomOut}
      className="explode-hud-chip inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 min-h-[38px] sm:min-h-[40px] rounded font-sans text-[13px] sm:text-[14px] font-medium text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
    >
      <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4 text-[#FF4D2A] shrink-0" aria-hidden="true">
        <path
          d="M15.5 10H4.5M4.5 10L9 5.5M4.5 10L9 14.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>Zoom out</span>
      <kbd className="hidden sm:inline-block font-sans text-[12px] text-[#969188] border border-[#F5F2EB]/[0.16] px-1.5 py-0.5 rounded">
        Esc
      </kbd>
    </button>
  );

  const dialogCard = (
    <article
      role="dialog"
      aria-label={`Inspecting ${part.kind === 'word' ? display.title : display.fullTitle}`}
      data-testid="explode-focus-panel"
      className={`cursor-default pointer-events-auto relative w-full max-w-[580px] ${
        compactChrome
          ? 'my-auto max-h-full'
          : 'max-h-[calc(100dvh-4.75rem)] lg:max-h-[76dvh]'
      } overflow-y-auto overflow-x-hidden explode-glass border border-[#F5F2EB]/[0.13] rounded-md p-4 sm:p-5 lg:p-6 text-left`}
    >
          {/* Header row: Category + Ruled Status */}
          <header className="flex items-center justify-between gap-3 mb-5 pb-3.5 border-b border-[#F5F2EB]/[0.13]">
            <div className="flex items-center gap-2.5">
              <span className="font-mono-stitch text-[12px] tracking-wider text-[#FF4D2A]">
                {part.category}
              </span>
            </div>
            <span
              data-testid="explode-focus-status"
              className={`inline-flex items-center gap-2 font-sans text-[12px] font-semibold uppercase tracking-wider px-3 py-1 rounded border border-[#F5F2EB]/[0.13] bg-[#1C1C21] ${statusTextClass}`}
            >
              <span className={`w-1.5 h-1.5 rounded-none ${statusDotClass}`} aria-hidden="true" />
              <span>{part.answered ? 'CONFIRMED' : isClear ? 'CONFIRMED' : isVague ? 'UNCLEAR' : 'MISSING'}</span>
            </span>
          </header>

          {/* Word or Baseline Area Heading */}
          <div className="mb-5">
            <span className="font-sans text-[12px] font-medium uppercase tracking-[0.12em] text-[#969188] block mb-1.5">
              {part.kind === 'word'
                ? display.hasUpdatedValue
                  ? `Updated from “${part.label}” in message`
                  : 'Phrase from message'
                : `${part.groupHeading || 'Universal'} requirement`}
            </span>
            <h2 className="text-[26px] sm:text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#F5F2EB]">
              {part.kind === 'word' ? display.title : display.fullTitle}
            </h2>
          </div>

          {/* Diagnostic Reason */}
          <div className="rounded bg-[#1C1C21] border border-[#F5F2EB]/[0.13] px-4 py-3.5 mb-5">
            <span className="font-sans text-[12px] font-medium uppercase tracking-[0.12em] text-[#969188] block mb-1">
              {isClear ? 'Confirmed detail' : part.kind === 'word' ? 'Needs detail' : 'Not mentioned'}
            </span>
            <p className="text-[15px] sm:text-[16px] leading-relaxed text-[#F5F2EB]">
              {part.reason}
            </p>
          </div>

          {/* Clarifying Question + Input + Suggestion Chips */}
          <div>
            <label
              htmlFor="explode-part-answer-input"
              className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#FF4D2A] block mb-1.5"
            >
              Question
            </label>
            <p className="text-[16px] leading-relaxed text-[#F5F2EB] mb-4">
              {part.question}
            </p>

            {/* Quick Suggestion Chips */}
            <div className="flex flex-wrap gap-2 mb-5">
              {part.chips.map((chip) => {
                const selected = existingAnswer === chip;
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      setDraft(chip);
                      onSaveAnswer(part, chip);
                    }}
                    className={`px-4 py-2 min-h-[38px] rounded border font-sans text-[14px] font-medium transition-colors ${
                      selected
                        ? part.answered
                          ? 'bg-[#22C55E]/15 border-[#22C55E] text-[#4ADE80]'
                          : 'bg-[#FF4D2A]/15 border-[#FF4D2A] text-[#F5F2EB]'
                        : 'bg-[#1C1C21] border-[#F5F2EB]/[0.13] text-[#C9C4BA] hover:border-[#F5F2EB]/[0.26] hover:text-[#F5F2EB]'
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>

            {/* Free-text Answer Form */}
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row sm:items-end gap-2.5 sm:gap-3">
              <textarea
                ref={inputRef}
                id="explode-part-answer-input"
                rows={1}
                value={draft}
                aria-invalid={!liveConstraint.ok ? 'true' : undefined}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing) {
                    e.preventDefault();
                    handleSubmit(e);
                  }
                }}
                placeholder="Type client's answer to lock this part..."
                className={`w-full sm:flex-1 min-w-0 min-h-[48px] max-h-[160px] resize-none overflow-y-auto bg-[#0C0C0E] border rounded px-4 py-[11px] text-[15px] leading-[24px] text-[#F5F2EB] placeholder:text-[#969188] focus:outline-none ${
                  !liveConstraint.ok
                    ? 'border-[#FF4D2A] focus:border-[#FF4D2A]'
                    : 'border-[#F5F2EB]/[0.13] focus:border-[#FF4D2A]'
                }`}
              />
              <button
                id="explode-save-answer-btn"
                type="submit"
                disabled={!draft.trim() || !liveConstraint.ok}
                className="w-full sm:w-auto h-11 sm:h-12 px-5 rounded bg-[#FF4D2A] text-[#0C0C0E] font-sans text-[15px] font-semibold hover:bg-[#FF6647] disabled:bg-[#232328] disabled:text-[#8A857C] disabled:cursor-not-allowed transition-colors shrink-0"
              >
                Confirm
              </button>
            </form>

            {!liveConstraint.ok && (
              <div
                role="alert"
                data-testid="focus-constraint-error"
                className="mt-3 rounded-md border border-[#FF4D2A]/70 bg-[#FF4D2A]/12 px-3.5 py-2.5 text-[14px] text-[#F5F2EB]"
              >
                {liveConstraint.reason}
              </div>
            )}

            {part.answered ? (
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-[14px] text-[#4ADE80]">
                <div className="flex flex-wrap items-center gap-3">
                  <span>✓ Confirmed in brief</span>
                  {part.citation && onInspectCitation && (
                    <button
                      type="button"
                      data-testid="focus-citation-btn"
                      onClick={() => onInspectCitation(part.citation)}
                      className="font-sans text-[14px] font-medium text-[#FF4D2A] hover:underline underline-offset-4"
                    >
                      ↗ {part.citation.sourceLabel}
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDraft('');
                    onSaveAnswer(part, '');
                  }}
                  className="text-[14px] text-[#C9C4BA] hover:text-[#F5F2EB] underline underline-offset-4"
                >
                  Clear answer
                </button>
              </div>
            ) : part.answer && part.verification && part.verification.status !== 'resolved' ? (
              <div
                role="alert"
                className="mt-3.5 rounded-md border border-[#FF4D2A]/45 bg-[#FF4D2A]/10 px-3.5 py-2.5 text-[14px] text-[#F5F2EB] flex items-start justify-between gap-3"
              >
                <span>
                  {part.verification.constraintViolation
                    ? `Invalid value — ${part.verification.reason}`
                    : part.verification.status === 'partial'
                      ? `Partial answer — ${part.verification.reason}`
                      : `Not counted as answered — ${part.verification.reason}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDraft('');
                    onSaveAnswer(part, '');
                  }}
                  className="shrink-0 font-sans text-[13px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] underline underline-offset-4"
                >
                  Clear
                </button>
              </div>
            ) : null}
          </div>
        </article>
  );

  if (compactChrome) {
    return (
      <div className="fixed inset-0 z-40 flex flex-col bg-[#0C0C0E]/82 backdrop-blur-[6px]">
        <div
          className="shrink-0 flex items-center justify-between gap-2 border-b border-[#F5F2EB]/[0.10] bg-[#0C0C0E]/92 backdrop-blur-md pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]"
        >
          {zoomOutBtn}
          {navControls}
        </div>

        <div
          data-testid="explode-focus-backdrop"
          onPointerDown={(e) => {
            backdropDownRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            const startedOnBackdrop = backdropDownRef.current !== false;
            backdropDownRef.current = null;
            if (!disabled && startedOnBackdrop && e.target === e.currentTarget) {
              onZoomOut?.();
            }
          }}
          className="flex-1 min-h-0 flex items-center justify-center cursor-pointer overflow-y-auto pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]"
        >
          {dialogCard}
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Top-Right Controls: Prev/Next neighbor arrows + Zoom out button */}
      <div className="fixed top-3 right-3 sm:top-5 sm:right-6 lg:top-6 lg:right-8 z-40 flex items-center gap-2 sm:gap-2.5">
        {navControls}
        {zoomOutBtn}
      </div>

      {/* Centered Expanded Detail Panel — clicking/tapping blank space zooms back out */}
      <div
        data-testid="explode-focus-backdrop"
        onPointerDown={(e) => {
          backdropDownRef.current = e.target === e.currentTarget;
        }}
        onClick={(e) => {
          const startedOnBackdrop = backdropDownRef.current !== false;
          backdropDownRef.current = null;
          if (!disabled && startedOnBackdrop && e.target === e.currentTarget) {
            onZoomOut?.();
          }
        }}
        className="fixed inset-0 z-30 flex items-center justify-center cursor-pointer px-3 sm:px-6 lg:px-8 pt-16 pb-3 lg:pt-20 lg:pb-6"
      >
        {dialogCard}
      </div>
    </>
  );
}

