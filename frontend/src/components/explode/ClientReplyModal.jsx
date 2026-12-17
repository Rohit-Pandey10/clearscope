import { useEffect, useMemo, useRef, useState } from 'react';
import { rescanReply as apiRescanReply } from '../../api.js';
import {
  buildRescanPayload,
  buildSampleReplies,
  rescanReplyLocally,
  sliceHighlightedReply,
} from '../../lib/rescanLocal.js';

/**
 * Multi-turn Client-Reply Re-Scan Modal:
 * Paste a client's WhatsApp / Slack / email reply, run deterministic verbatim quote
 * verification + zero-assumption guards, inspect before/after clarity diff and
 * clickable verbatim highlights, then apply promoted items to the brief.
 */
export function ClientReplyModal({
  open,
  model,
  turn = 1,
  editingReply = null,
  backendOnline = false,
  onApply,
  onClose,
}) {
  const [replyText, setReplyText] = useState('');
  const [scanning, setScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState(null);
  const [activeCite, setActiveCite] = useState(null);
  const textareaRef = useRef(null);

  const isEditing = Boolean(editingReply?.id);
  const effectiveTurn = isEditing ? editingReply.turn : turn;
  const isReplyEmpty = !replyText.trim();
  const samples = useMemo(() => buildSampleReplies(model), [model]);

  // Clear stale draft/results whenever the user switches to a different project message
  useEffect(() => {
    setReplyText('');
    setResult(null);
    setActiveCite(null);
    setErrorMsg('');
  }, [model?.text]);

  // Pre-fill textarea when opening in Edit Reply mode
  useEffect(() => {
    if (!open) return;
    if (editingReply?.id) {
      setReplyText(editingReply.text || '');
      setResult(null);
      setActiveCite(null);
      setErrorMsg('');
    }
  }, [open, editingReply]);

  useEffect(() => {
    if (!open) return undefined;
    setErrorMsg('');
    const t = setTimeout(() => textareaRef.current?.focus(), 40);
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleScan = async (overrideText) => {
    const textToScan = typeof overrideText === 'string' ? overrideText : replyText;
    if (!textToScan.trim()) {
      setErrorMsg('Reply cannot be empty — paste the client’s follow-up message first.');
      return;
    }

    setScanning(true);
    setErrorMsg('');
    setActiveCite(null);

    try {
      const payload = buildRescanPayload({
        replyText: textToScan,
        turn: effectiveTurn,
        replyId: isEditing ? editingReply.id : null,
        model,
      });
      let scanRes = null;

      if (backendOnline) {
        try {
          scanRes = await apiRescanReply(payload);
        } catch (err) {
          // Graceful local fallback on network / server error; surface 422/400 validation errors directly
          if (err?.status === 400 || err?.status === 422 || err?.status === 429) {
            throw err;
          }
          scanRes = rescanReplyLocally({
            replyText: textToScan,
            turn: effectiveTurn,
            replyId: payload.replyId,
            model,
          });
        }
      } else {
        scanRes = rescanReplyLocally({
          replyText: textToScan,
          turn: effectiveTurn,
          replyId: payload.replyId,
          model,
        });
      }

      setResult(scanRes);
      const firstCite =
        scanRes.promotions?.[0]?.citation ||
        scanRes.partial?.[0]?.citation ||
        scanRes.rejected?.[0]?.citation ||
        null;
      setActiveCite(firstCite);
    } catch (err) {
      setErrorMsg(err?.message || 'Could not scan that reply. Check the message and try again.');
      setResult(null);
    } finally {
      setScanning(false);
    }
  };

  const handleApply = () => {
    if (!result || !replyText.trim()) return;
    onApply?.(result);
    setReplyText('');
    setResult(null);
    setActiveCite(null);
    setErrorMsg('');
  };

  const handleReset = () => {
    setResult(null);
    setActiveCite(null);
    setErrorMsg('');
    setTimeout(() => textareaRef.current?.focus(), 20);
  };

  const highlightParts = result && activeCite
    ? sliceHighlightedReply(result.replyText, activeCite.start, activeCite.end)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <article
        role="dialog"
        aria-modal="true"
        aria-label="Paste client reply to re-scan"
        data-testid="client-reply-modal"
        className="relative w-[760px] max-w-[95vw] max-h-[88dvh] explode-glass border border-white/15 rounded-xl flex flex-col text-left overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <header className="shrink-0 flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-white/10">
          <div>
            <span className="font-mono-stitch text-[10px] tracking-[0.14em] uppercase text-primary block mb-0.5">
              {isEditing ? `EDIT CLIENT REPLY #${effectiveTurn}` : `CLIENT REPLY #${effectiveTurn}`} // MULTI-TURN RE-SCAN
            </span>
            <h2 className="font-headline text-[22px] leading-[28px] font-bold text-on-surface tracking-tight">
              {isEditing ? `Edit client reply #${effectiveTurn}` : 'Paste client follow-up reply'}
            </h2>
            <p className="mt-1 text-[13px] text-on-surface-variant">
              {isEditing
                ? 'Update the reply text and re-scan to refresh verified quotes and citations. Empty replies cannot be saved.'
                : 'Paste a WhatsApp, Slack, or email reply. ClearScope verifies quotes verbatim and promotes only concrete answers.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reply modal"
            className="shrink-0 px-2.5 py-1.5 rounded-md border border-white/15 bg-white/[0.04] font-mono-stitch text-[11px] text-on-surface-variant hover:text-on-surface hover:border-primary/60 transition-colors"
          >
            ESC
          </button>
        </header>

        {/* Scrollable body */}
        <div className="overflow-y-auto px-6 py-4 space-y-4">
          {/* Input box */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label
                htmlFor="client-reply-textarea"
                className="font-mono-stitch text-[10px] uppercase tracking-wider text-on-surface-variant"
              >
                VERBATIM CLIENT REPLY
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {samples.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => {
                      setReplyText(s.text);
                      setErrorMsg('');
                      setResult(null);
                    }}
                    className="px-2.5 py-1 rounded border border-white/12 bg-white/[0.03] font-mono-stitch text-[10px] text-on-surface-variant hover:text-on-surface hover:border-primary/60 transition-colors"
                  >
                    Try: {s.label}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              id="client-reply-textarea"
              ref={textareaRef}
              rows={4}
              value={replyText}
              onChange={(e) => {
                const nextVal = e.target.value;
                setReplyText(nextVal);
                if (result) {
                  setResult(null);
                  setActiveCite(null);
                }
                if (isEditing && !nextVal.trim()) {
                  setErrorMsg('Reply cannot be empty — enter the client’s message or click Cancel.');
                } else if (errorMsg) {
                  setErrorMsg('');
                }
              }}
              placeholder="e.g. Launch by Oct 15, budget is ₹40,000. We need Home, Menu, and Contact pages. Style like linear.app..."
              className="w-full rounded-lg bg-[#0E0E0E] border border-white/15 focus:border-primary/80 focus:outline-none px-3.5 py-2.5 text-[14px] leading-[21px] text-on-surface placeholder:text-on-surface-variant/60 resize-y"
            />

            {errorMsg && (
              <p
                role="alert"
                className="mt-2 rounded-md border border-primary/45 bg-primary/10 px-3 py-2 text-[12px] text-primary"
              >
                {errorMsg}
              </p>
            )}
          </div>

          {/* Scan Results & Clarity Diff */}
          {result && (
            <div data-testid="rescan-results" className="space-y-3.5">
              {/* Before / After Clarity Diff banner */}
              <section
                aria-label="Before and after clarity diff"
                className="rounded-lg bg-white/[0.03] border border-primary/35 px-4 py-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-mono-stitch text-[10px] uppercase tracking-wider text-primary block">
                      CLARITY DIFF · {result.sourceLabel.toUpperCase()}
                    </span>
                    <div className="mt-1 flex items-baseline gap-2.5 font-mono-stitch">
                      <span className="text-[18px] text-on-surface-variant tabular-nums">
                        {result.diff.beforeClarity}%
                      </span>
                      <span className="text-on-surface-variant">→</span>
                      <span className="text-[22px] font-bold text-on-surface tabular-nums">
                        {result.diff.afterClarity}%
                      </span>
                      {result.diff.delta > 0 ? (
                        <span
                          data-testid="rescan-clarity-delta"
                          className="text-[12px] font-semibold px-2 py-0.5 rounded bg-success-container text-on-success-container tabular-nums"
                        >
                          +{result.diff.delta}%
                        </span>
                      ) : (
                        <span className="text-[11px] px-2 py-0.5 rounded bg-white/10 text-on-surface-variant">
                          No clarity change
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-mono-stitch text-[11px]">
                    <span className="px-2 py-1 rounded bg-success-container text-on-success-container">
                      {result.promotions.length} promoted
                    </span>
                    {result.partial.length > 0 && (
                      <span className="px-2 py-1 rounded bg-primary-container text-on-primary-container">
                        {result.partial.length} partial
                      </span>
                    )}
                    {result.rejected.length > 0 && (
                      <span className="px-2 py-1 rounded bg-white/10 text-on-surface-variant">
                        {result.rejected.length} rejected
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress bar showing before + delta */}
                <div className="mt-2.5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden flex">
                  <div
                    className="h-full bg-white/40 transition-all"
                    style={{ width: `${Math.min(100, result.diff.beforeClarity)}%` }}
                  />
                  {result.diff.delta > 0 && (
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${Math.min(100 - result.diff.beforeClarity, result.diff.delta)}%` }}
                    />
                  )}
                </div>
              </section>

              {/* Promoted to Confirmed */}
              {result.promotions.length > 0 && (
                <section className="rounded-lg bg-white/[0.03] border border-white/10 p-3.5">
                  <span className="font-mono-stitch text-[10px] uppercase tracking-wider text-on-success-container block mb-2">
                    PROMOTED TO CONFIRMED ({result.promotions.length})
                  </span>
                  <ul className="space-y-2">
                    {result.promotions.map((p) => {
                      const isSelected =
                        activeCite &&
                        activeCite.start === p.citation.start &&
                        activeCite.end === p.citation.end;
                      return (
                        <li
                          key={`${p.targetType}:${p.targetKey}`}
                          className="flex items-start justify-between gap-3 rounded-md border border-white/10 bg-white/[0.02] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[13px] font-medium text-on-surface">
                                {p.label}
                              </span>
                              <span className="font-mono-stitch text-[10px] text-on-surface-variant">
                                {p.beforeStatus} →
                              </span>
                              <span className="font-mono-stitch text-[10px] px-1.5 py-0.5 rounded bg-success-container text-on-success-container">
                                CLEAR
                              </span>
                            </div>
                            <p className="mt-0.5 text-[12px] text-on-surface-variant">
                              “{p.citation.quote}”
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveCite(p.citation)}
                            className={`shrink-0 px-2 py-1 rounded font-mono-stitch text-[10px] border transition-colors ${
                              isSelected
                                ? 'border-primary text-primary bg-primary/15'
                                : 'border-white/15 text-on-surface-variant hover:text-on-surface hover:border-primary/60'
                            }`}
                          >
                            Highlight quote
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {/* Partial Matches */}
              {result.partial.length > 0 && (
                <section className="rounded-lg bg-white/[0.03] border border-primary/30 p-3.5">
                  <span className="font-mono-stitch text-[10px] uppercase tracking-wider text-primary block mb-2">
                    PARTIALLY ANSWERED — STILL NEEDS FOLLOW-UP ({result.partial.length})
                  </span>
                  <ul className="space-y-2 text-[12.5px]">
                    {result.partial.map((p) => (
                      <li
                        key={`${p.targetType}:${p.targetKey}`}
                        className="flex items-start justify-between gap-3"
                      >
                        <div>
                          <span className="font-medium text-on-surface">{p.label}:</span>{' '}
                          <span className="text-on-surface-variant">
                            {p.verification?.reason || `Matched "${p.citation.quote}" (partial)`}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveCite(p.citation)}
                          className="shrink-0 font-mono-stitch text-[10px] text-primary hover:underline underline-offset-4"
                        >
                          View span
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Rejected Vague / Non-Answers */}
              {result.rejected.length > 0 && (
                <section className="rounded-lg bg-white/[0.02] border border-white/10 p-3.5">
                  <span className="font-mono-stitch text-[10px] uppercase tracking-wider text-on-surface-variant block mb-2">
                    NOT PROMOTED — ZERO-ASSUMPTION GUARD ({result.rejected.length})
                  </span>
                  <ul className="space-y-1.5 text-[12px] text-on-surface-variant">
                    {result.rejected.map((r, idx) => (
                      <li key={`${r.targetKey}-${idx}`} className="flex items-start justify-between gap-3">
                        <span>
                          <strong className="text-on-surface">{r.label}:</strong> {r.reason}
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveCite(r.citation)}
                          className="shrink-0 font-mono-stitch text-[10px] text-on-surface-variant hover:text-primary"
                        >
                          Inspect
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* No matches fallback */}
              {result.promotions.length === 0 &&
                result.partial.length === 0 &&
                result.rejected.length === 0 && (
                  <p className="rounded-lg bg-white/[0.03] border border-white/10 px-4 py-3 text-[13px] text-on-surface-variant">
                    No open requirements were matched in this reply. Try pasting a message with concrete dates, budget numbers, deliverables, or tool choices.
                  </p>
                )}

              {/* Verbatim Highlight Preview */}
              {highlightParts && (
                <section className="rounded-lg bg-[#0D0D0D] border border-white/10 p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-1.5 font-mono-stitch text-[10px] text-on-surface-variant">
                    <span>VERBATIM AUDIT TRAIL · {activeCite.sourceLabel.toUpperCase()}</span>
                    <span>
                      chars {activeCite.start}–{activeCite.end}
                    </span>
                  </div>
                  <p className="text-[13.5px] leading-[21px] text-on-surface/90 whitespace-pre-wrap break-words">
                    {highlightParts.before}
                    <mark className="bg-primary/25 text-on-surface border-b border-primary px-0.5 rounded-sm">
                      {highlightParts.match}
                    </mark>
                    {highlightParts.after}
                  </p>
                </section>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <footer className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-t border-white/10 bg-[#121212]/90">
          <div className="flex items-center gap-2">
            {result ? (
              <button
                type="button"
                onClick={handleReset}
                className="px-3.5 py-2 rounded-md border border-white/15 bg-white/[0.04] font-label text-[13px] text-on-surface-variant hover:text-on-surface transition-colors"
              >
                Edit reply
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-md border border-white/15 bg-white/[0.04] font-label text-[13px] text-on-surface-variant hover:text-on-surface transition-colors"
              >
                Cancel
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {!result ? (
              <button
                id="client-reply-scan-btn"
                data-testid="client-reply-scan-btn"
                type="button"
                disabled={scanning || isReplyEmpty}
                onClick={() => handleScan()}
                className="px-4 py-2 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                {scanning ? 'Scanning reply...' : isEditing ? 'Re-scan edited reply' : 'Scan reply'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={scanning || isReplyEmpty}
                  onClick={() => handleScan()}
                  className="px-3.5 py-2 rounded-md border border-white/15 bg-white/[0.04] font-label text-[13px] text-on-surface hover:border-primary/70 disabled:opacity-45 transition-colors"
                >
                  Re-scan
                </button>
                <button
                  id="client-reply-apply-btn"
                  data-testid="client-reply-apply-btn"
                  type="button"
                  disabled={
                    isReplyEmpty ||
                    (!isEditing && result.promotions.length === 0 && result.partial.length === 0)
                  }
                  onClick={handleApply}
                  className="px-4 py-2 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-90 disabled:opacity-45 transition-opacity"
                >
                  {isEditing
                    ? `Save reply #${effectiveTurn}`
                    : `Apply ${result.promotions.length > 0 ? `${result.promotions.length} promoted` : 'updates'} to brief`}
                </button>
              </>
            )}
          </div>
        </footer>
      </article>
    </div>
  );
}
