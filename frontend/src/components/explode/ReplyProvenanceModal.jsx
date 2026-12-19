import { useEffect, useMemo, useState } from 'react';
import { sliceHighlightedReply } from '../../lib/rescanLocal.js';

/**
 * Clickable Provenance Modal:
 * Opens when a user clicks any "Client reply #N" citation pill on a Brief requirement
 * or Clarified Answer, highlighting the exact verified [start, end] span in the verbatim reply.
 * Switching between reply tabs preserves the original clicked highlight and lets the user
 * inspect every verified quote from each reply turn.
 */
export function ReplyProvenanceModal({
  citation,
  replies = [],
  allCitations = [],
  onEditReply,
  onClose,
}) {
  const [selectedReplyKey, setSelectedReplyKey] = useState(null);
  const [activeCite, setActiveCite] = useState(citation);

  // Sync when a new citation is opened from the Brief
  useEffect(() => {
    if (!citation) {
      setSelectedReplyKey(null);
      setActiveCite(null);
      return;
    }
    setSelectedReplyKey(citation.replyId || `turn:${citation.turn}`);
    setActiveCite(citation);
  }, [citation]);

  useEffect(() => {
    if (!citation) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [citation, onClose]);

  const citationsByReply = useMemo(() => {
    const map = new Map();
    const seen = new Set();
    const add = (entry) => {
      const c = entry?.citation || entry;
      if (!c || typeof c.quote !== 'string' || !(c.end > c.start)) return;
      const rKey = c.replyId || `turn:${c.turn}`;
      const dedupKey = `${rKey}:${c.start}:${c.end}`;
      if (seen.has(dedupKey)) return;
      seen.add(dedupKey);
      if (!map.has(rKey)) map.set(rKey, []);
      map.get(rKey).push({
        label: entry?.label || c.label || null,
        citation: c,
      });
    };
    if (citation) add({ label: citation.label || null, citation });
    for (const item of allCitations) add(item);
    return map;
  }, [citation, allCitations]);

  if (!citation) return null;

  const matchedReply =
    replies.find((r) => r.id === selectedReplyKey || `turn:${r.turn}` === selectedReplyKey) ||
    replies.find((r) => r.id === citation.replyId || r.turn === citation.turn) ||
    null;

  const currentReplyKey =
    matchedReply?.id || selectedReplyKey || citation.replyId || `turn:${citation.turn}`;

  const replyCitations =
    citationsByReply.get(currentReplyKey) ||
    (matchedReply ? citationsByReply.get(`turn:${matchedReply.turn}`) : null) ||
    [];

  const displayCite =
    activeCite &&
    (activeCite.replyId === currentReplyKey ||
      (matchedReply && activeCite.turn === matchedReply.turn))
      ? activeCite
      : replyCitations[0]?.citation || null;

  const fullText = matchedReply?.text || displayCite?.quote || citation.quote || '';
  const hasHighlight = Boolean(displayCite && displayCite.end > displayCite.start);
  const parts = hasHighlight
    ? sliceHighlightedReply(fullText, displayCite.start, displayCite.end)
    : { before: fullText, match: '', after: '' };

  const headerLabel = matchedReply?.sourceLabel || displayCite?.sourceLabel || citation.sourceLabel || 'CLIENT REPLY';

  const handleSelectReplyTab = (r) => {
    const nextKey = r.id || `turn:${r.turn}`;
    setSelectedReplyKey(nextKey);

    // Returning to the original clicked citation's reply restores that exact quote highlight
    if (r.id === citation.replyId || r.turn === citation.turn) {
      setActiveCite(citation);
      return;
    }

    const forTab =
      citationsByReply.get(r.id) || citationsByReply.get(`turn:${r.turn}`) || [];
    setActiveCite(forTab[0]?.citation || null);
  };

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
        aria-label={`Source citation from ${headerLabel}`}
        data-testid="reply-provenance-modal"
        className="relative w-full max-w-[580px] max-h-full sm:max-h-[84dvh] explode-glass border border-[#F5F2EB]/[0.13] rounded-md flex flex-col text-left overflow-hidden"
      >
        <header className="shrink-0 flex items-start justify-between gap-3 px-4 sm:px-6 pt-3.5 sm:pt-5 pb-2.5 sm:pb-3.5 border-b border-[#F5F2EB]/[0.13]">
          <div className="min-w-0">
            <span className="font-sans text-[11px] sm:text-[12px] font-medium tracking-[0.12em] uppercase text-[#FF4D2A] block mb-0.5 sm:mb-1">
              From {headerLabel}
            </span>
            <h3 className="font-sans text-[19px] sm:text-[22px] font-semibold text-[#F5F2EB] tracking-[-0.015em]">
              Quoted from reply
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close citation viewer"
            className="shrink-0 px-3 py-1.5 min-h-[36px] rounded border border-[#F5F2EB]/[0.13] bg-[#1C1C21] font-sans text-[13px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors"
          >
            <span className="hidden sm:inline">Esc</span>
            <span className="sm:hidden">Close</span>
          </button>
        </header>

        <div className="overflow-y-auto overflow-x-hidden px-4 sm:px-6 py-3.5 sm:py-5 space-y-4">
          {replies.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              {replies.map((r) => {
                const active = r.id === matchedReply?.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    data-testid={`provenance-reply-tab-${r.turn}`}
                    onClick={() => handleSelectReplyTab(r)}
                    className={`px-3.5 py-1.5 min-h-[36px] rounded font-sans text-[13px] font-medium border transition-colors ${
                      active
                        ? 'border-[#FF4D2A] text-[#F5F2EB] bg-[#FF4D2A]/15'
                        : 'border-[#F5F2EB]/[0.13] text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26]'
                    }`}
                  >
                    {r.sourceLabel}
                  </button>
                );
              })}
            </div>
          )}

          <div className="rounded-md bg-[#0C0C0E] border border-[#F5F2EB]/[0.13] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-2 text-[12px] text-[#969188]">
              <span className="font-sans font-medium">{headerLabel}</span>
              {parts.match && displayCite && (
                <span className="font-mono-stitch tabular-nums">
                  exact match · chars {displayCite.start}–{displayCite.end}
                </span>
              )}
            </div>
            <p
              data-testid="provenance-reply-text"
              className="text-[15px] sm:text-[16px] leading-relaxed text-[#F5F2EB] whitespace-pre-wrap break-words"
            >
              {parts.before}
              {parts.match && (
                <mark
                  data-testid="provenance-highlighted-quote"
                  className="bg-[#FF4D2A]/25 text-[#F5F2EB] border-b border-[#FF4D2A] px-0.5 rounded-sm"
                >
                  {parts.match}
                </mark>
              )}
              {parts.after}
            </p>
          </div>

          {replyCitations.length > 1 && (
            <div>
              <span className="font-sans text-[12px] font-semibold uppercase tracking-wider text-[#969188] block mb-2">
                QUOTES VERIFIED IN THIS REPLY (<span className="font-mono-stitch tabular-nums">{replyCitations.length}</span>)
              </span>
              <div className="flex flex-wrap gap-2">
                {replyCitations.map((entry) => {
                  const c = entry.citation;
                  const isCurrent =
                    displayCite && displayCite.start === c.start && displayCite.end === c.end;
                  return (
                    <button
                      key={`${c.start}:${c.end}`}
                      type="button"
                      onClick={() => setActiveCite(c)}
                      className={`px-3 py-1.5 min-h-[34px] rounded font-sans text-[13px] font-medium border transition-colors max-w-full truncate ${
                        isCurrent
                          ? 'border-[#FF4D2A] text-[#F5F2EB] bg-[#FF4D2A]/15'
                          : 'border-[#F5F2EB]/[0.13] text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26]'
                      }`}
                    >
                      {entry.label ? `${entry.label}: ` : ''}“{c.quote}”
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {hasHighlight && displayCite?.quote && (
            <div
              data-testid="provenance-verified-quote-box"
              className="rounded-md border border-[#F5F2EB]/[0.13] bg-[#1C1C21] px-4 py-3 text-[15px] text-[#F5F2EB]"
            >
              <span className="inline-flex items-center gap-1.5 font-sans text-[12px] font-semibold uppercase tracking-wider text-[#C9C4BA] mb-1">
                <span className="w-1.5 h-1.5 bg-[#F5F2EB] inline-block" aria-hidden="true" />
                Quoted text
              </span>
              <div className="text-[#F5F2EB]">“{displayCite.quote}”</div>
            </div>
          )}
        </div>

        <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 sm:py-4 border-t border-[#F5F2EB]/[0.13] bg-[#141417]">
          {matchedReply && onEditReply ? (
            <button
              type="button"
              data-testid="provenance-edit-reply-btn"
              onClick={() => onEditReply(matchedReply)}
              className="px-4 py-2 min-h-[40px] rounded border border-[#F5F2EB]/[0.18] bg-[#1C1C21] font-sans text-[14px] font-medium text-[#F5F2EB] hover:border-[#F5F2EB]/[0.35] transition-colors"
            >
              Edit reply
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 min-h-[40px] rounded bg-[#1C1C21] border border-[#F5F2EB]/[0.18] font-sans text-[14px] font-semibold text-[#F5F2EB] hover:border-[#F5F2EB]/[0.35] transition-colors"
          >
            Done
          </button>
        </footer>
      </article>
    </div>
  );
}
