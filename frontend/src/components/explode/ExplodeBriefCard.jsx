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
  onExportPdf,
  onOpenFollowUp,
  onBackToExploded,
  onStartOver,
  onOpenReplyModal,
  onInspectCitation,
}) {
  const { brief, clarityScore, detectedTypes = [], selectedTypes = [], customProjectType = '', replies = [] } = model;
  const clarityDiff = brief.clarityDiff || null;

  const statusLabel = (status) => {
    if (status === 'CLEAR') return 'CONFIRMED';
    if (status === 'VAGUE') return 'UNCLEAR';
    return 'MISSING';
  };

  const statusDotClass = (status) => {
    if (status === 'CLEAR') return 'bg-[#22C55E]';
    if (status === 'VAGUE') return 'bg-[#FF4D2A]';
    return 'bg-[#969188]';
  };

  const statusTextClass = (status) => {
    if (status === 'CLEAR') return 'text-[#4ADE80]';
    if (status === 'VAGUE') return 'text-[#FF4D2A]';
    return 'text-[#C9C4BA]';
  };

  const requirementGroups =
    Array.isArray(brief.groupedBaselineStatuses) && brief.groupedBaselineStatuses.length > 0
      ? brief.groupedBaselineStatuses
      : [{ group: 'universal', heading: 'Universal', items: brief.baselineStatuses || [] }];

  const detectedSummary = detectedTypes.length
    ? detectedTypes.map((t) => PROJECT_TYPE_LABELS[t] || t).join(' + ')
    : 'Not auto-detected';
  const activeLabels = [
    ...selectedTypes.map((t) => PROJECT_TYPE_LABELS[t] || t),
    ...(String(customProjectType || '').trim() ? [String(customProjectType).trim()] : []),
  ];
  const activeSummary = activeLabels.length ? activeLabels.join(' + ') : 'Universal';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center px-4 sm:px-8 pt-20 pb-6 pointer-events-none">
      <div className="pointer-events-auto relative w-full max-w-[780px]">
        <article
          role="region"
          aria-label="Generated Project Brief"
          data-testid="explode-brief-card"
          className="explode-glass border border-[#F5F2EB]/[0.13] rounded-md flex flex-col max-h-[78dvh] text-left overflow-hidden"
        >
          <div className="overflow-y-auto overflow-x-hidden px-5 sm:px-6 pt-5 pb-4">
            <header className="flex items-start justify-between gap-4 pb-3.5 mb-4 border-b border-[#F5F2EB]/[0.13]">
              <div className="min-w-0">
                <h2 className="font-sans text-[22px] sm:text-[25px] leading-tight font-semibold text-[#F5F2EB] tracking-[-0.02em]">
                  Project Brief
                </h2>
                <span className="text-[14px] text-[#C9C4BA] block mt-1.5">
                  Checklist: {activeSummary} · Detected: {detectedSummary}
                </span>
              </div>
              <div className="shrink-0 flex flex-col items-end text-right">
                <span className="font-sans text-[12px] font-medium uppercase tracking-wider text-[#969188]">
                  CLARITY
                </span>
                <span className="font-mono-stitch text-[24px] leading-tight font-semibold text-[#FF4D2A] tabular-nums">
                  {clarityScore}%
                </span>
                {clarityDiff && clarityDiff.delta > 0 && (
                  <span
                    data-testid="brief-clarity-diff-badge"
                    className="mt-1 inline-flex items-center gap-1.5 font-mono-stitch text-[12px] px-2.5 py-0.5 rounded border border-[#F5F2EB]/[0.13] bg-[#1C1C21] text-[#F5F2EB] tabular-nums"
                  >
                    <span className="w-1.5 h-1.5 rounded-none bg-[#F5F2EB]" aria-hidden="true" />
                    <span>+{clarityDiff.delta}% · {replies.length} {replies.length === 1 ? 'reply' : 'replies'}</span>
                  </span>
                )}
              </div>
            </header>

            {/* Readiness Gate Banner */}
            <div
              data-testid="brief-readiness-gate"
              className={`mb-4 rounded border px-4 py-3 flex flex-wrap items-center justify-between gap-2 ${
                brief.openQuestions.length === 0
                  ? 'border-[#22C55E]/50 bg-[#22C55E]/10 text-[#F5F2EB]'
                  : 'border-[#FF4D2A]/50 bg-[#FF4D2A]/10 text-[#F5F2EB]'
              }`}
            >
              <div className="flex items-center gap-2 text-[14px] font-medium">
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-none shrink-0 ${
                    brief.openQuestions.length === 0 ? 'bg-[#22C55E]' : 'bg-[#FF4D2A]'
                  }`}
                />
                <span>
                  {brief.openQuestions.length === 0
                    ? 'Ready to quote — all key requirements and extracted terms are confirmed.'
                    : `Needs clarification — ${brief.openQuestions.length} open ${
                        brief.openQuestions.length === 1 ? 'question remains' : 'questions remain'
                      } before quoting.`}
                </span>
              </div>
              {brief.openQuestions.length > 0 && (
                <span className="text-[12.5px] text-[#C9C4BA]">
                  Next: Draft follow-up or Paste client reply
                </span>
              )}
            </div>

            {/* 1. Original Request */}
            <section className="rounded bg-[#1C1C21] border border-[#F5F2EB]/[0.13] px-5 py-4 mb-4">
              <span className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#FF4D2A] block mb-1.5">
                1. Original message
              </span>
              <p className="text-[17px] sm:text-[18px] font-medium leading-relaxed tracking-[-0.01em] text-[#F5F2EB]">
                “{brief.originalRequest}”
              </p>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              {/* 2. Clarified Answers */}
              <section className="rounded bg-[#1C1C21] border border-[#F5F2EB]/[0.13] p-4 sm:p-5">
                <span className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#4ADE80] block mb-3">
                  2. Confirmed answers (<span className="font-mono-stitch tabular-nums">{brief.clarifiedAnswers.length}</span>)
                </span>
                {brief.clarifiedAnswers.length > 0 ? (
                  <ul className="space-y-2.5 text-[15px] leading-snug">
                    {brief.clarifiedAnswers.map((item) => (
                      <li key={item.id} className="border-l-2 border-[#22C55E]/60 pl-3">
                        <span className="text-[#969188] block text-[12px] font-medium uppercase tracking-wide">
                          {item.source}
                        </span>
                        <span className="text-[#F5F2EB] font-medium block mt-0.5">{item.answer}</span>
                        {item.citation && onInspectCitation && (
                          <button
                            type="button"
                            data-testid="brief-citation-btn"
                            onClick={() => onInspectCitation(item.citation)}
                            className="mt-1 inline-flex items-center gap-1 font-sans text-[13px] font-medium text-[#FF4D2A] hover:underline underline-offset-4"
                          >
                            <span>↗ From {item.citation.sourceLabel}</span>
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[15px] leading-relaxed text-[#C9C4BA]">
                    No answers recorded yet. Return to the canvas and click any card to record client answers.
                  </p>
                )}
              </section>

              {/* 3. Project Requirements (grouped under Universal and <Type> specific) */}
              <section
                data-testid="brief-grouped-requirements"
                className="rounded bg-[#1C1C21] border border-[#F5F2EB]/[0.13] p-4 sm:p-5"
              >
                <span className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#C9C4BA] block mb-3">
                  3. Project requirements
                </span>
                <div className="space-y-3.5">
                  {requirementGroups.map((grp) => (
                    <div key={grp.group} data-slot-group={grp.group}>
                      <h3 className="font-sans text-[12px] font-semibold uppercase tracking-[0.1em] text-[#FF4D2A] pb-1.5 mb-2 border-b border-[#F5F2EB]/[0.13]">
                        {grp.heading}
                      </h3>
                      <ul className="divide-y divide-[#F5F2EB]/[0.08]">
                        {grp.items.map((b) => (
                          <li
                            key={b.id}
                            className="flex items-start justify-between gap-3 py-2 text-[14px] leading-snug"
                          >
                            <div className="min-w-0">
                              <span className="text-[#F5F2EB] font-medium block">{b.label}</span>
                              <span className="text-[13px] text-[#C9C4BA] block truncate">
                                {b.detail}
                              </span>
                              {b.citation && onInspectCitation && (
                                <button
                                  type="button"
                                  data-testid="brief-citation-btn"
                                  onClick={() => onInspectCitation(b.citation)}
                                  className="mt-1 inline-flex items-center gap-1 font-sans text-[13px] font-medium text-[#FF4D2A] hover:underline underline-offset-4"
                                >
                                  <span>↗ From {b.citation.sourceLabel}</span>
                                </button>
                              )}
                            </div>
                            <span
                              className={`inline-flex items-center gap-1.5 font-sans text-[11px] font-semibold uppercase tracking-wider shrink-0 mt-0.5 ${statusTextClass(
                                b.status
                              )}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-none ${statusDotClass(b.status)}`} aria-hidden="true" />
                              <span>{statusLabel(b.status)}</span>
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
            <section className="rounded bg-[#1C1C21] border border-[#F5F2EB]/[0.13] p-4 sm:p-5">
              <span className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#FF4D2A] block mb-3">
                4. Open questions (<span className="font-mono-stitch tabular-nums">{brief.openQuestions.length}</span>)
              </span>
              {brief.openQuestions.length > 0 ? (
                <ol className="space-y-2 text-[15px] leading-relaxed">
                  {brief.openQuestions.map((q) => (
                    <li key={q.id} className="flex items-start gap-2.5">
                      <span className="font-mono-stitch text-[11px] text-[#FF4D2A] border border-[#FF4D2A]/40 bg-[#141417] px-2 py-0.5 rounded shrink-0 mt-0.5 tabular-nums">
                        {q.tag}
                      </span>
                      <div>
                        <span className="font-medium text-[#C9C4BA] mr-1.5">
                          {q.topic} —
                        </span>
                        <span className="text-[#F5F2EB]">{q.question}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-[15px] text-[#F5F2EB]">
                  All extracted terms and requirements are confirmed.
                </p>
              )}
            </section>
          </div>

          {/* Pinned Actions Footer */}
          <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 px-5 sm:px-6 py-3.5 border-t border-[#F5F2EB]/[0.13] bg-[#141417]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                id="explode-back-exploded-btn"
                type="button"
                onClick={onBackToExploded}
                className="px-4 py-2 min-h-[40px] rounded border border-[#F5F2EB]/[0.16] bg-[#1C1C21] font-sans text-[14px] font-medium text-[#F5F2EB] hover:border-[#F5F2EB]/[0.32] transition-colors whitespace-nowrap"
              >
                ← Back to canvas
              </button>
              <button
                id="explode-new-prompt-btn"
                type="button"
                onClick={onStartOver}
                className="px-4 py-2 min-h-[40px] rounded border border-[#F5F2EB]/[0.13] font-sans text-[14px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors whitespace-nowrap"
              >
                Edit message
              </button>
              {onOpenReplyModal && (
                <button
                  id="brief-paste-reply-btn"
                  data-testid="brief-paste-reply-btn"
                  type="button"
                  onClick={onOpenReplyModal}
                  className="px-4 py-2 min-h-[40px] rounded border border-[#FF4D2A]/55 bg-[#1C1C21] font-sans text-[14px] font-medium text-[#FF4D2A] hover:border-[#FF4D2A] transition-colors whitespace-nowrap"
                >
                  Paste client reply
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {feedbackMsg && (
                <span
                  role="status"
                  className="font-sans text-[13px] font-medium text-[#F5F2EB]"
                >
                  {feedbackMsg}
                </span>
              )}
              {onOpenFollowUp && (
                <button
                  id="brief-draft-followup-btn"
                  data-testid="brief-draft-followup-btn"
                  type="button"
                  onClick={onOpenFollowUp}
                  className="px-4 py-2 min-h-[40px] rounded border border-[#F5F2EB]/[0.18] bg-[#1C1C21] font-sans text-[14px] font-medium text-[#F5F2EB] hover:border-[#F5F2EB]/[0.35] transition-colors whitespace-nowrap"
                >
                  Draft follow-up
                </button>
              )}
              <button
                id="explode-copy-brief-btn"
                type="button"
                onClick={onCopyBrief}
                className="px-4 py-2 min-h-[40px] rounded bg-[#1C1C21] border border-[#F5F2EB]/[0.18] font-sans text-[14px] font-semibold text-[#F5F2EB] hover:border-[#F5F2EB]/[0.35] transition-colors whitespace-nowrap"
              >
                Copy Brief
              </button>
              <button
                id="explode-download-md-btn"
                type="button"
                onClick={onDownloadMd}
                className="px-4 py-2 min-h-[40px] rounded border border-[#F5F2EB]/[0.18] bg-[#1C1C21] font-sans text-[14px] font-semibold text-[#F5F2EB] hover:border-[#F5F2EB]/[0.35] transition-colors whitespace-nowrap"
              >
                Download .md
              </button>
              {onExportPdf && (
                <button
                  id="brief-export-pdf-btn"
                  data-testid="brief-export-pdf-btn"
                  type="button"
                  onClick={onExportPdf}
                  className="px-5 py-2 min-h-[40px] rounded bg-[#FF4D2A] text-[#0C0C0E] font-sans text-[14px] font-semibold hover:bg-[#FF6647] transition-colors whitespace-nowrap"
                >
                  Export PDF
                </button>
              )}
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}

