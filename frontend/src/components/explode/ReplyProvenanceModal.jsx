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
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <article
        role="dialog"
        aria-modal="true"
        aria-label={`Source citation from ${headerLabel}`}
        data-testid="reply-provenance-modal"
        className="relative w-[640px] max-w-[94vw] max-h-[82dvh] explode-glass border border-white/15 rounded-xl flex flex-col text-left overflow-hidden shadow-2xl"
      >
        <header className="shrink-0 flex items-start justify-between gap-4 px-5 pt-4 pb-3.5 border-b border-white/10">
          <div>
            <span className="font-mono-stitch text-[10px] tracking-[0.14em] uppercase text-primary block mb-0.5">
              VERBATIM PROVENANCE // {headerLabel.toUpperCase()}
            </span>
            <h3 className="font-headline text-[19px] font-bold text-on-surface">
              Verified quote citation
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close citation viewer"
            className="px-2.5 py-1 rounded-md border border-white/15 bg-white/[0.04] font-mono-stitch text-[11px] text-on-surface-variant hover:text-on-surface hover:border-primary/60 transition-colors"
          >
            ESC
          </button>
        </header>

        <div className="overflow-y-auto px-5 py-4 space-y-3.5">
          {replies.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {replies.map((r) => {
                const active = r.id === matchedReply?.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    data-testid={`provenance-reply-tab-${r.turn}`}
                    onClick={() => handleSelectReplyTab(r)}
                    className={`px-2.5 py-1 rounded font-mono-stitch text-[10px] border transition-colors ${
                      active
                        ? 'border-primary text-primary bg-primary/15'
                        : 'border-white/12 text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {r.sourceLabel}
                  </button>
                );
              })}
            </div>
          )}

          <div className="rounded-lg bg-[#0D0D0D] border border-white/10 p-4">
            <div className="flex items-center justify-between gap-2 mb-2 font-mono-stitch text-[10px] text-on-surface-variant">
              <span>{headerLabel}</span>
              {parts.match && displayCite && (
                <span>
                  exact match · chars {displayCite.start}–{displayCite.end}
                </span>
              )}
            </div>
            <p
              data-testid="provenance-reply-text"
              className="text-[14px] leading-[22px] text-on-surface/90 whitespace-pre-wrap break-words"
            >
              {parts.before}
              {parts.match && (
                <mark
                  data-testid="provenance-highlighted-quote"
                  className="bg-primary/25 text-on-surface border-b border-primary px-0.5 rounded-sm"
                >
                  {parts.match}
                </mark>
              )}
              {parts.after}
            </p>
          </div>

          {replyCitations.length > 1 && (
            <div>
              <span className="font-mono-stitch text-[10px] uppercase tracking-wider text-on-surface-variant block mb-1.5">
                QUOTES VERIFIED IN THIS REPLY ({replyCitations.length})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {replyCitations.map((entry) => {
                  const c = entry.citation;
                  const isCurrent =
                    displayCite && displayCite.start === c.start && displayCite.end === c.end;
                  return (
                    <button
                      key={`${c.start}:${c.end}`}
                      type="button"
                      onClick={() => setActiveCite(c)}
                      className={`px-2.5 py-1 rounded font-mono-stitch text-[10px] border transition-colors max-w-full truncate ${
                        isCurrent
                          ? 'border-primary text-primary bg-primary/15'
                          : 'border-white/12 text-on-surface-variant hover:text-on-surface hover:border-primary/50'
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
              className="rounded-md border border-success/35 bg-success-container/30 px-3.5 py-2.5 text-[12.5px] text-on-surface"
            >
              <span className="font-mono-stitch text-[10px] uppercase tracking-wider text-on-success-container block mb-0.5">
                VERIFIED QUOTE
              </span>
              “{displayCite.quote}”
            </div>
          )}
        </div>

        <footer className="shrink-0 flex items-center justify-between gap-2 px-5 py-3 border-t border-white/10 bg-[#121212]/90">
          {matchedReply && onEditReply ? (
            <button
              type="button"
              data-testid="provenance-edit-reply-btn"
              onClick={() => onEditReply(matchedReply)}
              className="px-3.5 py-1.5 rounded-md border border-primary/50 bg-primary/10 font-label text-[13px] font-medium text-primary hover:bg-primary/20 transition-colors"
            >
              Edit reply
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-md bg-surface-container-high border border-outline font-label text-[13px] font-semibold text-on-surface hover:border-primary transition-colors"
          >
            Done
          </button>
        </footer>
      </article>
    </div>
  );
}
