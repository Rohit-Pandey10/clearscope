import { PROJECT_TYPE_LABELS } from '../../lib/slots.js';

/**
 * Collapsed Project Brief card (BRIEF state) generated dynamically from the exploded parts & answers.
 * Includes working Copy Brief and Download .md buttons plus return to exploded view.
 */
export function ExplodeBriefCard({
  model,
  feedbackMsg,
  onCopyBrief,
  onDownloadMd,
  onBackToExploded,
  onStartOver,
  onOpenReplyModal,
  onInspectCitation,
}) {
  const { brief, clarityScore, detectedTypes = [], selectedTypes = [], replies = [] } = model;
  const clarityDiff = brief.clarityDiff || null;

  const badgeClass = (status) => {
    if (status === 'CLEAR') return 'bg-success-container text-on-success-container';
    if (status === 'VAGUE') return 'bg-primary-container text-on-primary-container';
    return 'bg-white/10 text-on-surface-variant';
  };

  const requirementGroups =
    Array.isArray(brief.groupedBaselineStatuses) && brief.groupedBaselineStatuses.length > 0
      ? brief.groupedBaselineStatuses
      : [{ group: 'universal', heading: 'Universal', items: brief.baselineStatuses || [] }];

  const detectedSummary = detectedTypes.length
    ? `${detectedTypes.map((t) => PROJECT_TYPE_LABELS[t] || t).join(' + ')} (AI-assisted)`
    : 'Not auto-detected';
  const activeSummary = selectedTypes.length
    ? selectedTypes.map((t) => PROJECT_TYPE_LABELS[t] || t).join(' + ')
    : 'Universal';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6 pointer-events-none">
      <div className="pointer-events-auto relative w-[800px] max-w-[94vw]">
        <article
          role="region"
          aria-label="Generated Project Brief"
          data-testid="explode-brief-card"
          className="explode-glass border border-white/15 rounded-xl flex flex-col max-h-[86dvh] text-left overflow-hidden"
        >
          <div className="overflow-y-auto overflow-x-hidden px-4 sm:px-6 pt-5 pb-4">
            <header className="flex items-start justify-between gap-4 pb-3.5 mb-4 border-b border-white/10">
              <div className="min-w-0">
                <span className="font-mono-stitch text-[11px] tracking-[0.14em] uppercase text-primary block mb-0.5">
                  ASSEMBLED SPECIFICATION // BRIEF v1.0
                </span>
                <h2 className="font-headline text-[24px] sm:text-[26px] leading-[32px] font-bold text-on-surface tracking-tight">
                  Project Brief
                </h2>
                <span className="font-mono-stitch text-[10px] text-on-surface-variant block mt-1">
                  Checklist: {activeSummary} · Detected: {detectedSummary}
                </span>
              </div>
              <div className="text-right shrink-0">
                <span className="font-mono-stitch text-[10px] text-on-surface-variant block">
                  CLARITY SCORE
                </span>
                <span className="font-mono-stitch text-[22px] font-bold text-primary tabular-nums">
                  {clarityScore}%
                </span>
                {clarityDiff && clarityDiff.delta > 0 && (
                  <span
                    data-testid="brief-clarity-diff-badge"
                    className="mt-0.5 inline-block font-mono-stitch text-[10px] px-1.5 py-0.5 rounded bg-success-container text-on-success-container tabular-nums"
                  >
                    +{clarityDiff.delta}% · {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
                  </span>
                )}
              </div>
            </header>

            {/* 1. Original Request */}
            <section className="rounded-lg bg-white/[0.03] border border-primary/35 px-4 py-3 mb-3.5">
              <span className="font-mono-stitch text-[10px] uppercase tracking-wider text-primary block mb-1">
                1. ORIGINAL REQUEST
              </span>
              <p className="text-[17px] font-medium leading-[25px] tracking-[-0.01em] text-on-surface">
                “{brief.originalRequest}”
              </p>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mb-3.5">
              {/* 2. Clarified Answers */}
              <section className="rounded-lg bg-white/[0.03] border border-white/10 p-3.5">
                <span className="font-mono-stitch text-[10px] uppercase tracking-wider text-on-success-container block mb-2">
                  2. CLARIFIED ANSWERS ({brief.clarifiedAnswers.length})
                </span>
                {brief.clarifiedAnswers.length > 0 ? (
                  <ul className="space-y-2 text-[13px] leading-[18px]">
                    {brief.clarifiedAnswers.map((item) => (
                      <li key={item.id} className="border-l-2 border-success/60 pl-2.5">
                        <span className="text-on-surface-variant block text-[11px] font-mono-stitch">
                          {item.source}
                        </span>
                        <span className="text-on-surface font-medium block">{item.answer}</span>
                        {item.citation && onInspectCitation && (
                          <button
                            type="button"
                            data-testid="brief-citation-btn"
                            onClick={() => onInspectCitation(item.citation)}
                            className="mt-1 inline-flex items-center gap-1 font-mono-stitch text-[10px] text-primary hover:underline underline-offset-4"
                          >
                            <span>↗ {item.citation.sourceLabel}</span>
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[13px] text-on-surface-variant">
                    No parts answered yet. Return to the exploded view and click any orange or dashed part to record client answers.
                  </p>
                )}
              </section>

              {/* 3. Project Requirements (grouped under Universal and <Type> specific) */}
              <section
                data-testid="brief-grouped-requirements"
                className="rounded-lg bg-white/[0.03] border border-white/10 p-3.5"
              >
                <span className="font-mono-stitch text-[10px] uppercase tracking-wider text-on-surface-variant block mb-2">
                  3. PROJECT REQUIREMENTS
                </span>
                <div className="space-y-3">
                  {requirementGroups.map((grp) => (
                    <div key={grp.group} data-slot-group={grp.group}>
                      <h3 className="font-mono-stitch text-[10px] uppercase tracking-[0.12em] text-primary/90 pb-1 mb-1.5 border-b border-white/10">
                        {grp.heading}
                      </h3>
                      <ul className="space-y-1.5">
                        {grp.items.map((b) => (
                          <li
                            key={b.id}
                            className="flex items-start justify-between gap-2 text-[12.5px] leading-[17px]"
                          >
                            <div className="min-w-0">
                              <span className="text-on-surface font-medium block">{b.label}</span>
                              <span className="text-[11px] text-on-surface-variant block truncate">
                                {b.detail}
                              </span>
                              {b.citation && onInspectCitation && (
                                <button
                                  type="button"
                                  data-testid="brief-citation-btn"
                                  onClick={() => onInspectCitation(b.citation)}
                                  className="mt-0.5 inline-flex items-center gap-1 font-mono-stitch text-[10px] text-primary hover:underline underline-offset-4"
                                >
                                  <span>↗ {b.citation.sourceLabel}</span>
                                </button>
                              )}
                            </div>
                            <span
                              className={`font-mono-stitch text-[10px] px-2 py-0.5 rounded shrink-0 ${badgeClass(
                                b.status
                              )}`}
                            >
                              {b.status}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* 4. Questions Still Open */}
            <section className="rounded-lg bg-white/[0.03] border border-white/10 p-3.5">
              <span className="font-mono-stitch text-[10px] uppercase tracking-wider text-primary block mb-2">
                4. QUESTIONS STILL OPEN ({brief.openQuestions.length})
              </span>
              {brief.openQuestions.length > 0 ? (
                <ol className="space-y-1.5 text-[12.5px] leading-[18px]">
                  {brief.openQuestions.map((q) => (
                    <li key={q.id} className="flex items-start gap-2">
                      <span className="font-mono-stitch text-[10px] text-primary bg-primary/15 px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                        {q.tag}
                      </span>
                      <div>
                        <span className="font-mono-stitch text-[11px] text-on-surface-variant mr-1.5">
                          {q.topic} —
                        </span>
                        <span className="text-on-surface">{q.question}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-[13px] text-on-success-container">
                  All extracted terms and baseline areas are confirmed.
                </p>
              )}
            </section>
          </div>

          {/* Pinned Actions Footer (always visible without scrolling) */}
          <footer className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-t border-white/10 bg-[#121212]/90">
            <div className="flex items-center gap-2">
              <button
                id="explode-back-exploded-btn"
                type="button"
                onClick={onBackToExploded}
                className="px-3.5 py-2 rounded-md border border-white/15 bg-white/[0.04] font-label text-[13px] text-on-surface hover:border-primary/70 transition-colors"
              >
                ← Back to exploded view
              </button>
              <button
                id="explode-new-prompt-btn"
                type="button"
                onClick={onStartOver}
                className="px-3.5 py-2 rounded-md border border-white/10 font-label text-[13px] text-on-surface-variant hover:text-on-surface hover:border-white/25 transition-colors"
              >
                Edit message
              </button>
              {onOpenReplyModal && (
                <button
                  id="brief-paste-reply-btn"
                  data-testid="brief-paste-reply-btn"
                  type="button"
                  onClick={onOpenReplyModal}
                  className="px-3.5 py-2 rounded-md border border-primary/50 bg-primary/10 font-label text-[13px] font-medium text-primary hover:bg-primary/20 transition-colors"
                >
                  Paste client reply
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {feedbackMsg && (
                <span
                  role="status"
                  className="font-mono-stitch text-[12px] text-on-success-container"
                >
                  {feedbackMsg}
                </span>
              )}
              <button
                id="explode-copy-brief-btn"
                type="button"
                onClick={onCopyBrief}
                className="px-4 py-2 rounded-md bg-surface-container-high border border-outline font-label text-[13px] font-semibold text-on-surface hover:border-primary transition-colors"
              >
                Copy Brief
              </button>
              <button
                id="explode-download-md-btn"
                type="button"
                onClick={onDownloadMd}
                className="px-4 py-2 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-90 transition-opacity"
              >
                Download .md
              </button>
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}

