import { createPortal } from 'react-dom';
import { rankUnresolvedQuestions } from '../../lib/followUpComposer.js';
import { PROJECT_TYPE_LABELS } from '../../lib/slots.js';

/**
 * Light-paper monochrome + #FF4D2A Technical Spec Instrument printable brief.
 * Rendered in a dedicated document.body portal (#clearscope-print-root) and revealed
 * exclusively via @media print when the user clicks "Export PDF".
 */
export function PrintableBrief({ model, generatedAt = null }) {
  if (!model || !model.brief || typeof document === 'undefined') return null;

  const {
    brief,
    clarityScore = 0,
    detectedTypes = [],
    selectedTypes = [],
    replies = [],
    counts = {},
    wordParts = [],
    baselineParts = [],
  } = model;

  const rankedQuestions = rankUnresolvedQuestions(model);
  const baselineStatuses = Array.isArray(brief.baselineStatuses) ? brief.baselineStatuses : [];
  const groupedRequirements =
    Array.isArray(brief.groupedBaselineStatuses) && brief.groupedBaselineStatuses.length > 0
      ? brief.groupedBaselineStatuses
      : [{ group: 'universal', heading: 'Universal', items: baselineStatuses }];
  const clarifiedAnswers = Array.isArray(brief.clarifiedAnswers) ? brief.clarifiedAnswers : [];
  const clarityDiff = brief.clarityDiff || null;

  const unconfirmedSlots = baselineStatuses.filter((b) => b.status !== 'CLEAR');
  const confirmedSlots = baselineStatuses.filter((b) => b.status === 'CLEAR');
  const partialOrVagueBlockers = [
    ...wordParts
      .filter((w) => w.status === 'VAGUE')
      .map((w) => ({
        id: w.id,
        label: `“${w.label}” (${w.category})`,
        status: 'VAGUE',
        detail: w.reason,
      })),
    ...baselineParts
      .filter((b) => b.status !== 'CLEAR')
      .map((b) => ({
        id: b.id,
        label: `${b.label} (${b.groupHeading})`,
        status: b.verification?.status === 'partial' ? 'PARTIAL' : b.status,
        detail:
          b.verification?.status === 'partial' && b.verification?.reason
            ? b.verification.reason
            : b.reason || 'To be confirmed',
      })),
  ];

  const isQuoteReady = rankedQuestions.length === 0 && unconfirmedSlots.length === 0;

  const activeChecklistLabel = selectedTypes.length
    ? selectedTypes.map((t) => PROJECT_TYPE_LABELS[t] || t).join(' + ')
    : 'Universal baseline';
  const detectedLabel = detectedTypes.length
    ? detectedTypes.map((t) => PROJECT_TYPE_LABELS[t] || t).join(' + ')
    : 'None auto-detected';

  const timestampStr =
    generatedAt ||
    new Date().toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

  return createPortal(
    <div
      id="clearscope-print-root"
      data-testid="printable-brief-root"
      aria-hidden="true"
      className="cs-print-sheet"
    >
      {/* Top Technical Spec Header */}
      <header className="cs-print-block cs-print-section border-b-2 border-[#0B0D10] pb-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="cs-print-mono text-[9px] uppercase tracking-[0.16em] text-[#FF4D2A] font-semibold">
              ClearScope · Project Brief
            </div>
            <h1 className="text-[22px] font-semibold tracking-tight text-[#0B0D10] mt-0.5">
              Project Scoping Brief
            </h1>
            <div className="cs-print-mono text-[9.5px] text-[#4A4E54] mt-1">
              Checklist: {activeChecklistLabel} · Detected: {detectedLabel} · Generated {timestampStr}
            </div>
          </div>

          <div className="text-right shrink-0 border border-[#0B0D10] px-3 py-1.5 bg-[#FAF9F6]">
            <div className="cs-print-mono text-[8.5px] uppercase tracking-[0.14em] text-[#4A4E54]">
              Clarity
            </div>
            <div className="cs-print-mono text-[20px] font-semibold text-[#0B0D10] tabular-nums leading-tight">
              {clarityScore}%
            </div>
            {clarityDiff && clarityDiff.delta > 0 && (
              <div className="cs-print-mono text-[8.5px] text-[#FF4D2A] tabular-nums">
                +{clarityDiff.delta}% across {replies.length}{' '}
                {replies.length === 1 ? 'reply' : 'replies'}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Readiness Gate */}
      <section
        data-testid="printable-readiness-gate"
        className="cs-print-block cs-print-section cs-print-accent-bar bg-[#FAF9F6] border border-[#D6D3CB] px-3.5 py-2.5"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="cs-print-mono text-[9px] uppercase tracking-[0.14em] text-[#FF4D2A] font-semibold">
              {isQuoteReady ? 'Ready to quote — scope confirmed' : 'Needs clarification — open questions remain'}
            </div>
            <p className="text-[11px] text-[#0B0D10] mt-0.5">
              {isQuoteReady
                ? `All ${confirmedSlots.length} checklist requirements are confirmed from client messages with 0 open gaps.`
                : `${confirmedSlots.length} of ${baselineStatuses.length} requirements confirmed · ${unconfirmedSlots.length} unconfirmed · ${rankedQuestions.length} open ${rankedQuestions.length === 1 ? 'question' : 'questions'} before locking scope.`}
            </p>
          </div>
          <div className="cs-print-mono text-[9.5px] shrink-0 text-[#4A4E54] tabular-nums">
            {counts.clear ?? confirmedSlots.length} CONFIRMED · {counts.vague ?? 0} UNCLEAR ·{' '}
            {counts.missing ?? 0} MISSING
          </div>
        </div>
      </section>

      {/* Confirmed Requirements & Checklist Matrix with Verbatim Quotes */}
      <section className="cs-print-section">
        <h2 className="cs-print-mono text-[9.5px] uppercase tracking-[0.14em] text-[#0B0D10] font-semibold border-b border-[#D6D3CB] pb-1 mb-2">
          1. Confirmed Scope
        </h2>

        <div className="space-y-3">
          {groupedRequirements.map((grp) => (
            <div key={grp.group} className="cs-print-block">
              <h3 className="cs-print-mono text-[9px] uppercase tracking-[0.12em] text-[#FF4D2A] font-semibold mb-1">
                {grp.heading}
              </h3>
              <table className="w-full border-collapse text-[10.5px]">
                <thead>
                  <tr className="border-b border-[#0B0D10] text-left cs-print-mono text-[8.5px] uppercase tracking-wider text-[#4A4E54]">
                    <th className="py-1 pr-2 w-[26%]">Requirement</th>
                    <th className="py-1 pr-2 w-[14%]">Status</th>
                    <th className="py-1 pr-2 w-[38%]">Confirmed Value / Quote</th>
                    <th className="py-1 w-[22%]">Source Provenance</th>
                  </tr>
                </thead>
                <tbody>
                  {grp.items.map((item) => {
                    const isClear = item.status === 'CLEAR';
                    const provenance = item.citation
                      ? `${item.citation.sourceLabel} (“${item.citation.quote}”)`
                      : isClear
                        ? 'Original client message'
                        : 'Unresolved gap';
                    const valueDisplay = isClear
                      ? item.detail && item.detail !== 'To be confirmed'
                        ? item.detail
                        : 'Confirmed in source'
                      : item.status === 'VAGUE' && item.detail && item.detail !== 'To be confirmed'
                        ? `Partial/Unclear: ${item.detail} — To be confirmed`
                        : 'To be confirmed';
                    return (
                      <tr key={item.id} className="border-b border-[#E5E2DA] align-top">
                        <td className="py-1.5 pr-2 font-semibold text-[#0B0D10]">
                          {item.label}
                        </td>
                        <td className="py-1.5 pr-2 cs-print-mono text-[9px]">
                          <span
                            className={
                              isClear
                                ? 'font-semibold text-[#0B0D10]'
                                : 'font-semibold text-[#FF4D2A]'
                            }
                          >
                            [{item.status}]
                          </span>
                        </td>
                        <td className="py-1.5 pr-2 text-[#0B0D10]">{valueDisplay}</td>
                        <td className="py-1.5 text-[9.5px] text-[#4A4E54]">{provenance}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
        </div>

        {clarifiedAnswers.length > 0 && (
          <div className="cs-print-block mt-3 border border-[#D6D3CB] bg-[#FAF9F6] p-2.5">
            <div className="cs-print-mono text-[9px] uppercase tracking-[0.12em] text-[#0B0D10] font-semibold mb-1.5">
              Verified Inline &amp; Reply Clarifications ({clarifiedAnswers.length})
            </div>
            <ul className="space-y-1 text-[10.5px]">
              {clarifiedAnswers.map((ans) => (
                <li key={ans.id} className="flex items-baseline justify-between gap-3">
                  <div>
                    <span className="font-semibold text-[#0B0D10]">{ans.source}:</span>{' '}
                    <span className="text-[#0B0D10]">{ans.answer}</span>
                  </div>
                  {ans.citation && (
                    <span className="cs-print-mono text-[8.5px] text-[#4A4E54] shrink-0">
                      {ans.citation.sourceLabel}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Open Blockers / Partial Items */}
      {partialOrVagueBlockers.length > 0 && (
        <section data-testid="printable-open-blockers" className="cs-print-block cs-print-section">
          <h2 className="cs-print-mono text-[9.5px] uppercase tracking-[0.14em] text-[#0B0D10] font-semibold border-b border-[#D6D3CB] pb-1 mb-2">
            2. Open Gaps &amp; Partial Answers ({partialOrVagueBlockers.length})
          </h2>
          <ul className="space-y-1 text-[10.5px]">
            {partialOrVagueBlockers.map((blocker) => (
              <li key={blocker.id} className="flex items-baseline gap-2">
                <span className="cs-print-mono text-[9px] font-semibold text-[#FF4D2A] shrink-0">
                  [{blocker.status}]
                </span>
                <div>
                  <span className="font-semibold text-[#0B0D10]">{blocker.label}:</span>{' '}
                  <span className="text-[#4A4E54]">{blocker.detail}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Ranked Open Questions */}
      <section className="cs-print-block cs-print-section">
        <h2 className="cs-print-mono text-[9.5px] uppercase tracking-[0.14em] text-[#0B0D10] font-semibold border-b border-[#D6D3CB] pb-1 mb-2">
          {partialOrVagueBlockers.length > 0 ? '3' : '2'}. Open Questions ({rankedQuestions.length})
        </h2>
        {rankedQuestions.length > 0 ? (
          <ol className="space-y-1.5 text-[10.5px]">
            {rankedQuestions.map((q, idx) => (
              <li key={q.id} className="flex items-start gap-2">
                <span className="cs-print-mono text-[9px] font-semibold text-[#FF4D2A] shrink-0 mt-0.5 tabular-nums">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <div>
                  <span className="cs-print-mono text-[9.5px] font-semibold text-[#0B0D10] mr-1.5">
                    [{q.topic}]
                  </span>
                  <span className="text-[#0B0D10]">{q.question}</span>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-[10.5px] text-[#0B0D10]">
            All extracted terms and checklist requirements are confirmed.
          </p>
        )}
      </section>

      {/* Verbatim Source Appendix */}
      <section className="cs-print-block cs-print-section">
        <h2 className="cs-print-mono text-[9.5px] uppercase tracking-[0.14em] text-[#0B0D10] font-semibold border-b border-[#D6D3CB] pb-1 mb-2">
          {partialOrVagueBlockers.length > 0 ? '4' : '3'}. Client Messages
        </h2>

        <div className="border border-[#D6D3CB] bg-[#FAF9F6] p-2.5 mb-2">
          <div className="cs-print-mono text-[8.5px] uppercase tracking-wider text-[#4A4E54] mb-1">
            ORIGINAL MESSAGE
          </div>
          <p className="text-[10.5px] text-[#0B0D10] whitespace-pre-wrap">
            “{brief.originalRequest}”
          </p>
        </div>

        {replies.length > 0 && (
          <div className="space-y-1.5">
            {replies.map((r) => (
              <div key={r.id} className="border border-[#D6D3CB] bg-[#FFFFFF] p-2.5">
                <div className="flex items-center justify-between gap-2 cs-print-mono text-[8.5px] uppercase tracking-wider text-[#4A4E54] mb-1">
                  <span>{r.sourceLabel}</span>
                  {r.delta > 0 && <span className="text-[#FF4D2A] tabular-nums">+{r.delta}% clarity</span>}
                </div>
                <p className="text-[10.5px] text-[#0B0D10] whitespace-pre-wrap">“{r.text}”</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sign-Off Footer */}
      <footer className="cs-print-block border-t-2 border-[#0B0D10] pt-3 mt-4">
        <div className="grid grid-cols-3 gap-6 text-[10px]">
          <div>
            <div className="cs-print-mono text-[8.5px] uppercase tracking-wider text-[#4A4E54] mb-5">
              CLIENT SIGN-OFF
            </div>
            <div className="border-t border-[#0B0D10] pt-1 text-[#4A4E54]">
              Name &amp; Signature
            </div>
          </div>
          <div>
            <div className="cs-print-mono text-[8.5px] uppercase tracking-wider text-[#4A4E54] mb-5">
              PROVIDER / FREELANCER
            </div>
            <div className="border-t border-[#0B0D10] pt-1 text-[#4A4E54]">
              Name &amp; Signature
            </div>
          </div>
          <div>
            <div className="cs-print-mono text-[8.5px] uppercase tracking-wider text-[#4A4E54] mb-5">
              DATE LOCKED
            </div>
            <div className="border-t border-[#0B0D10] pt-1 text-[#4A4E54]">
              YYYY-MM-DD
            </div>
          </div>
        </div>
        <div className="cs-print-mono text-[8.5px] text-[#4A4E54] mt-3 flex items-center justify-between">
          <span>ClearScope Brief — Unconfirmed items remain “To be confirmed”.</span>
          <span>ClearScope</span>
        </div>
      </footer>
    </div>,
    document.body
  );
}
