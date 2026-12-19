import { useEffect, useMemo, useRef, useState } from 'react';
import { rescanReply as apiRescanReply } from '../../api.js';
import {
  buildRescanPayload,
  buildSampleReplies,
  MAX_REPLY_CHARS,
  rescanReplyLocally,
  sliceHighlightedReply,
} from '../../lib/rescanLocal.js';

function normalizeReplyForDedup(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
}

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
  existingReplies = [],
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
  const applyLockRef = useRef(false);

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
    if (!open) {
      applyLockRef.current = false;
      return undefined;
    }
    applyLockRef.current = false;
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
    if (textToScan.trim().length > MAX_REPLY_CHARS) {
      setErrorMsg(`That reply is ${textToScan.trim().length} characters. The limit is ${MAX_REPLY_CHARS}.`);
      return;
    }
    if (!isEditing && Array.isArray(existingReplies) && existingReplies.length > 0) {
      const normalized = normalizeReplyForDedup(textToScan);
      const duplicate = existingReplies.find(
        (r) => normalizeReplyForDedup(r?.text) === normalized
      );
      if (duplicate) {
        setErrorMsg(
          `This reply was already scanned and applied as ${duplicate.sourceLabel || `Client reply #${duplicate.turn}`}. Edit it from Replies instead.`
        );
        return;
      }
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
    if (applyLockRef.current || !result || !replyText.trim()) return;
    applyLockRef.current = true;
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
      className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/70 backdrop-blur-sm pt-[max(0.625rem,env(safe-area-inset-top))] pb-[max(0.625rem,env(safe-area-inset-bottom))] pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <article
        role="dialog"
        aria-modal="true"
        aria-label="Paste client reply to re-scan"
        data-testid="client-reply-modal"
        className="relative w-full max-w-[580px] max-h-full sm:max-h-[86dvh] explode-glass border border-[#F5F2EB]/[0.13] rounded-md flex flex-col text-left overflow-hidden"
      >
        {/* Header */}
        <header className="shrink-0 flex items-start justify-between gap-3 px-4 sm:px-6 pt-3.5 sm:pt-5 pb-2.5 sm:pb-3.5 border-b border-[#F5F2EB]/[0.13]">
          <div className="min-w-0">
            <span className="font-sans text-[11px] sm:text-[12px] font-medium tracking-[0.12em] uppercase text-[#FF4D2A] block mb-0.5 sm:mb-1">
              {isEditing ? `Edit client reply #${effectiveTurn}` : `Client reply #${effectiveTurn}`}
            </span>
            <h2 className="font-sans text-[19px] sm:text-[24px] leading-tight font-semibold text-[#F5F2EB] tracking-[-0.02em]">
              {isEditing ? `Edit client reply #${effectiveTurn}` : 'Paste client follow-up reply'}
            </h2>
            <p className="mt-1 sm:mt-1.5 text-[13.5px] sm:text-[15px] leading-relaxed text-[#C9C4BA] [@media(max-height:520px)]:hidden">
              {isEditing
                ? 'Update the reply text and re-scan to refresh verified quotes and citations. Empty replies cannot be saved.'
                : 'Paste a WhatsApp, Slack, or email reply. ClearScope verifies quotes verbatim and confirms only concrete answers.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reply modal"
            className="shrink-0 px-3 py-1.5 min-h-[36px] rounded border border-[#F5F2EB]/[0.13] bg-[#1C1C21] font-sans text-[13px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors"
          >
            <span className="hidden sm:inline">Esc</span>
            <span className="sm:hidden">Close</span>
          </button>
        </header>

        {/* Scrollable body */}
        <div className="overflow-y-auto overflow-x-hidden px-4 sm:px-6 py-3.5 sm:py-5 space-y-4">
          {/* Input box */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <label
                htmlFor="client-reply-textarea"
                className="font-sans text-[12px] font-medium uppercase tracking-[0.12em] text-[#969188]"
              >
                CLIENT REPLY
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {samples.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => {
                      setReplyText(s.text);
                      setErrorMsg('');
                      setResult(null);
                    }}
                    className="px-3 py-1.5 min-h-[34px] rounded border border-[#F5F2EB]/[0.13] bg-[#1C1C21] font-sans text-[13px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors"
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
              maxLength={MAX_REPLY_CHARS}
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
              className="w-full rounded bg-[#0C0C0E] border border-[#F5F2EB]/[0.13] focus:border-[#FF4D2A] focus:outline-none px-4 py-3 text-[15px] leading-relaxed text-[#F5F2EB] placeholder:text-[#969188] resize-y"
            />

            <div className="mt-1.5 flex items-center justify-end font-mono-stitch text-[12px] tabular-nums text-[#969188]">
              <span>{replyText.length.toLocaleString()} / {MAX_REPLY_CHARS.toLocaleString()}</span>
            </div>

            {errorMsg && (
              <p
                role="alert"
                className="mt-2.5 rounded-md border border-[#FF4D2A]/45 bg-[#FF4D2A]/10 px-3.5 py-2.5 text-[14px] text-[#FF4D2A]"
              >
                {errorMsg}
              </p>
            )}
          </div>

          {/* Scan Results & Clarity Diff */}
          {result && (
            <div data-testid="rescan-results" className="space-y-4">
              {/* Before / After Clarity Diff banner */}
              <section
                aria-label="Clarity changes from reply"
                className="rounded-md bg-[#1C1C21] border border-[#F5F2EB]/[0.13] px-4 py-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-sans text-[12px] font-medium uppercase tracking-wider text-[#969188] block">
                      Changes · {result.sourceLabel}
                    </span>
                    <div className="mt-1 flex items-baseline gap-2.5 font-mono-stitch">
                      <span className="text-[19px] text-[#C9C4BA] tabular-nums">
                        {result.diff.beforeClarity}%
                      </span>
                      <span className="text-[#969188]">→</span>
                      <span className="text-[23px] font-bold text-[#F5F2EB] tabular-nums">
                        {result.diff.afterClarity}%
                      </span>
                      {result.diff.delta > 0 ? (
                        <span
                          data-testid="rescan-clarity-delta"
                          className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-2.5 py-0.5 rounded border border-[#F5F2EB]/[0.13] bg-[#141417] text-[#F5F2EB] tabular-nums"
                        >
                          <span className="w-1.5 h-1.5 bg-[#F5F2EB] inline-block" aria-hidden="true" />
                          +{result.diff.delta}%
                        </span>
                      ) : (
                        <span className="font-sans text-[13px] px-2.5 py-0.5 rounded border border-[#F5F2EB]/[0.13] bg-[#141417] text-[#C9C4BA]">
                          No clarity change
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-sans text-[13px] font-medium">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#F5F2EB]/[0.13] bg-[#141417] text-[#F5F2EB]">
                      <span className="w-1.5 h-1.5 bg-[#F5F2EB] inline-block" aria-hidden="true" />
                      <span className="font-mono-stitch tabular-nums">{result.promotions.length}</span> confirmed
                    </span>
                    {result.partial.length > 0 && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#F5F2EB]/[0.13] bg-[#141417] text-[#FF4D2A]">
                        <span className="w-1.5 h-1.5 bg-[#FF4D2A] inline-block" aria-hidden="true" />
                        <span className="font-mono-stitch tabular-nums">{result.partial.length}</span> partial
                      </span>
                    )}
                    {result.rejected.length > 0 && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#F5F2EB]/[0.13] bg-[#141417] text-[#C9C4BA]">
                        <span className="w-1.5 h-1.5 bg-[#969188] inline-block" aria-hidden="true" />
                        <span className="font-mono-stitch tabular-nums">{result.rejected.length}</span> unchanged
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress bar showing before + delta */}
                <div className="mt-3 h-1.5 w-full rounded-sm bg-[#0C0C0E] overflow-hidden flex">
                  <div
                    className="h-full bg-[#C9C4BA]/50 transition-all"
                    style={{ width: `${Math.min(100, result.diff.beforeClarity)}%` }}
                  />
                  {result.diff.delta > 0 && (
                    <div
                      className="h-full bg-[#FF4D2A] transition-all"
                      style={{ width: `${Math.min(100 - result.diff.beforeClarity, result.diff.delta)}%` }}
                    />
                  )}
                </div>
              </section>

              {/* Confirmed from reply */}
              {result.promotions.length > 0 && (
                <section className="rounded-md bg-[#1C1C21] border border-[#F5F2EB]/[0.13] p-4">
                  <span className="font-sans text-[12px] font-semibold uppercase tracking-wider text-[#F5F2EB] block mb-2.5">
                    Confirmed from reply (<span className="font-mono-stitch tabular-nums">{result.promotions.length}</span>)
                  </span>
                  <ul className="space-y-2.5">
                    {result.promotions.map((p) => {
                      const isSelected =
                        activeCite &&
                        activeCite.start === p.citation.start &&
                        activeCite.end === p.citation.end;
                      return (
                        <li
                          key={`${p.targetType}:${p.targetKey}`}
                          className="flex items-start justify-between gap-3 rounded border border-[#F5F2EB]/[0.13] bg-[#141417] px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[15px] font-medium text-[#F5F2EB]">
                                {p.label}
                              </span>
                              <span className="inline-flex items-center gap-1.5 font-sans text-[11px] font-semibold uppercase tracking-wider text-[#F5F2EB]">
                                <span className="w-1.5 h-1.5 bg-[#F5F2EB] inline-block" aria-hidden="true" />
                                CONFIRMED
                              </span>
                            </div>
                            <p className="mt-1 text-[14px] text-[#C9C4BA]">
                              “{p.citation.quote}”
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveCite(p.citation)}
                            className={`shrink-0 px-3 py-1.5 rounded font-sans text-[13px] font-medium border transition-colors ${
                              isSelected
                                ? 'border-[#FF4D2A] text-[#F5F2EB] bg-[#FF4D2A]/15'
                                : 'border-[#F5F2EB]/[0.13] text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26]'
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
                <section className="rounded-md bg-[#1C1C21] border border-[#F5F2EB]/[0.13] p-4">
                  <span className="inline-flex items-center gap-1.5 font-sans text-[12px] font-semibold uppercase tracking-wider text-[#FF4D2A] mb-2.5">
                    <span className="w-1.5 h-1.5 bg-[#FF4D2A] inline-block" aria-hidden="true" />
                    Partially answered — needs follow-up (<span className="font-mono-stitch tabular-nums">{result.partial.length}</span>)
                  </span>
                  <ul className="space-y-2 text-[14px]">
                    {result.partial.map((p) => (
                      <li
                        key={`${p.targetType}:${p.targetKey}`}
                        className="flex items-start justify-between gap-3"
                      >
                        <div>
                          <span className="font-medium text-[#F5F2EB]">{p.label}:</span>{' '}
                          <span className="text-[#C9C4BA]">
                            {p.verification?.reason || `Matched "${p.citation.quote}" (partial)`}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveCite(p.citation)}
                          className="shrink-0 font-sans text-[13px] font-medium text-[#FF4D2A] hover:underline underline-offset-4"
                        >
                          View span
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Unconfirmed Vague / Non-Answers */}
              {result.rejected.length > 0 && (
                <section className="rounded-md bg-[#1C1C21] border border-[#F5F2EB]/[0.13] p-4">
                  <span className="font-sans text-[12px] font-semibold uppercase tracking-wider text-[#C9C4BA] block mb-2.5">
                    Not confirmed — needs specifics (<span className="font-mono-stitch tabular-nums">{result.rejected.length}</span>)
                  </span>
                  <ul className="space-y-2 text-[14px] text-[#C9C4BA]">
                    {result.rejected.map((r, idx) => (
                      <li key={`${r.targetKey}-${idx}`} className="flex items-start justify-between gap-3">
                        <span>
                          <strong className="text-[#F5F2EB]">{r.label}:</strong> {r.reason}
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveCite(r.citation)}
                          className="shrink-0 font-sans text-[13px] font-medium text-[#C9C4BA] hover:text-[#FF4D2A]"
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
                  <p className="rounded-md bg-[#1C1C21] border border-[#F5F2EB]/[0.13] px-4 py-3 text-[15px] text-[#C9C4BA]">
                    No open requirements were matched in this reply. Try pasting a message with concrete dates, budget numbers, deliverables, or tool choices.
                  </p>
                )}

              {/* Highlighted Source Preview */}
              {highlightParts && (
                <section className="rounded-md bg-[#0C0C0E] border border-[#F5F2EB]/[0.13] p-4">
                  <div className="flex items-center justify-between gap-2 mb-2 text-[12px] text-[#969188]">
                    <span className="font-sans font-medium">{activeCite.sourceLabel}</span>
                    <span className="font-mono-stitch tabular-nums">
                      chars {activeCite.start}–{activeCite.end}
                    </span>
                  </div>
                  <p className="text-[15px] leading-relaxed text-[#F5F2EB] whitespace-pre-wrap break-words">
                    {highlightParts.before}
                    <mark className="bg-[#FF4D2A]/25 text-[#F5F2EB] border-b border-[#FF4D2A] px-0.5 rounded-sm">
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
        <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 px-4 sm:px-6 py-3 sm:py-4 border-t border-[#F5F2EB]/[0.13] bg-[#141417]">
          <div className="flex items-center gap-2">
            {result ? (
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2 min-h-[40px] rounded border border-[#F5F2EB]/[0.16] bg-[#1C1C21] font-sans text-[14px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors"
              >
                Edit reply
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 min-h-[40px] rounded border border-[#F5F2EB]/[0.16] bg-[#1C1C21] font-sans text-[14px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors"
              >
                Cancel
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {!result ? (
              <button
                id="client-reply-scan-btn"
                data-testid="client-reply-scan-btn"
                type="button"
                disabled={scanning || isReplyEmpty}
                onClick={() => handleScan()}
                className="px-5 py-2 min-h-[42px] rounded bg-[#FF4D2A] text-[#0C0C0E] font-sans text-[14px] font-semibold hover:bg-[#FF6647] disabled:bg-[#232328] disabled:text-[#8A857C] disabled:cursor-not-allowed transition-colors"
              >
                {scanning ? 'Scanning reply...' : isEditing ? 'Re-scan edited reply' : 'Scan reply'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={scanning || isReplyEmpty}
                  onClick={() => handleScan()}
                  className="px-4 py-2 min-h-[42px] rounded border border-[#F5F2EB]/[0.16] bg-[#1C1C21] font-sans text-[14px] font-medium text-[#F5F2EB] hover:border-[#F5F2EB]/[0.32] disabled:opacity-45 transition-colors"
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
                  className="px-5 py-2 min-h-[42px] rounded bg-[#FF4D2A] text-[#0C0C0E] font-sans text-[14px] font-semibold hover:bg-[#FF6647] disabled:bg-[#232328] disabled:text-[#8A857C] disabled:cursor-not-allowed transition-colors"
                >
                  {isEditing
                    ? `Save reply #${effectiveTurn}`
                    : `Apply ${result.promotions.length > 0 ? `${result.promotions.length} confirmed` : 'updates'} to brief`}
                </button>
              </>
            )}
          </div>
        </footer>
      </article>
    </div>
  );
}
