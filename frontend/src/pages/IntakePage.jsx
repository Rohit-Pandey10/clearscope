import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Edit3,
  Eye,
  FileText,
  HelpCircle,
  Loader2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { Progress } from '../components/ui/Progress.jsx';
import { useScope } from '../context/ScopeContext.jsx';
import { INITIAL_BRIEF } from '../data/defaultScope.js';
import { EXAMPLES } from '../examples.js';
import { buildSegments } from '../lib/segments.js';
import { cn } from '../lib/utils.js';

export default function IntakePage() {
  const {
    activeProject,
    brief,
    setBrief,
    questions,
    gaps,
    metrics,
    analysisResult,
    analyzing,
    slowAnalyze,
    analyzeError,
    activeHighlightId,
    setActiveHighlightId,
    runLiveAnalysis,
    answerQuestion,
    reopenQuestion,
    resetDemoState,
  } = useScope();

  const [draftInputs, setDraftInputs] = useState({});
  const [showHighlights, setShowHighlights] = useState(false);

  const segments =
    analysisResult?.source && analysisResult?.items
      ? buildSegments(analysisResult.source, analysisResult.items)
      : null;

  // Build Findings cards (Confirmed / Unclear / Missing) from live analysis OR sample state
  const confirmedItems = analysisResult?.items
    ? analysisResult.items.filter((i) => i.status === 'confirmed')
    : gaps
        .filter((g) => g.status === 'resolved')
        .map((g) => ({
          id: g.id,
          label: g.title,
          quote: g.description,
        }));

  const unclearItems = analysisResult?.items
    ? analysisResult.items.filter((i) => i.status === 'unclear')
    : [
        { id: 'demo-modern', label: 'modern', quote: 'We need a modern website...' },
        { id: 'demo-quickly', label: 'quickly', quote: '...that can launch quickly...' },
        { id: 'demo-customers', label: 'more customers', quote: '...help us get more customers.' },
      ];

  const missingItems = analysisResult?.baseline
    ? analysisResult.baseline.filter((b) => b.status === 'missing')
    : gaps
        .filter((g) => g.status !== 'resolved')
        .map((g) => ({
          id: g.id,
          label: g.title,
        }));

  const handleAnalyzeClick = async () => {
    const res = await runLiveAnalysis(brief);
    if (res) setShowHighlights(true);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#F2F4F7]">
              {activeProject.name}
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#222831] bg-[#12161B] px-2.5 py-0.5 text-xs font-medium text-[#F2F4F7]">
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  analysisResult || metrics.pendingAmbiguities === 0 ? 'bg-[#34D399]' : 'bg-[#F59E0B]'
                )}
              />
              {analysisResult ? 'Analyzed' : metrics.pendingAmbiguities === 0 ? 'Ready' : 'Needs Review'}
            </span>
          </div>
          <p className="mt-1 text-sm text-[#9AA4B2]">
            Paste a client message to see what is clear, what is vague, and which questions to ask next.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={resetDemoState}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset sample
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={analyzing || !brief.trim()}
            onClick={handleAnalyzeClick}
          >
            {analyzing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {analyzing ? 'Analysing...' : 'Analyse request'}
          </Button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="flex flex-col xl:flex-row gap-6 items-start">
        {/* Primary Column */}
        <section className="w-full xl:flex-[2.2] flex flex-col gap-5 min-w-0">
          {/* Original Client Message Card */}
          <Card>
            <CardHeader className="flex-col sm:flex-row sm:items-center">
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#6B7584]" />
                <span>Original client message</span>
              </CardTitle>

              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#9AA4B2]">
                <span className="text-[#6B7584] mr-1">Try sample:</span>
                <button
                  type="button"
                  onClick={() => {
                    setBrief(INITIAL_BRIEF);
                    setShowHighlights(false);
                  }}
                  className="rounded-[6px] px-2 py-0.5 hover:bg-[#181D24] hover:text-[#F2F4F7] transition-colors"
                >
                  Northstar
                </button>
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex.name}
                    type="button"
                    onClick={() => {
                      setBrief(ex.text);
                      setShowHighlights(false);
                    }}
                    className="rounded-[6px] px-2 py-0.5 hover:bg-[#181D24] hover:text-[#F2F4F7] transition-colors"
                  >
                    {ex.name}
                  </button>
                ))}
                {segments && (
                  <button
                    type="button"
                    onClick={() => setShowHighlights((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-[6px] border border-[#222831] bg-[#181D24] px-2.5 py-0.5 text-[#6EC4B4] hover:border-[#303844] ml-1"
                  >
                    {showHighlights ? <Edit3 className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    <span>{showHighlights ? 'Edit message' : 'Show highlights'}</span>
                  </button>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-3">
              {showHighlights && segments ? (
                <div className="space-y-3">
                  <p
                    data-testid="source-text"
                    className="whitespace-pre-wrap rounded-[10px] border border-[#222831] bg-[#181D24] p-4 text-[15px] leading-[1.7] text-[#F2F4F7]"
                  >
                    {segments.map((s, i) =>
                      s.item ? (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setActiveHighlightId(s.item.id)}
                          title={
                            s.item.status === 'confirmed'
                              ? `Confirmed: ${s.item.label}`
                              : `Unclear: ${s.item.reason ?? 'Needs a clear detail'}`
                          }
                          className={cn(
                            'mark',
                            s.item.status === 'confirmed' ? 'mark-confirmed' : 'mark-unclear',
                            activeHighlightId === s.item.id && 'mark-active'
                          )}
                        >
                          {s.text}
                        </button>
                      ) : (
                        <span key={i}>{s.text}</span>
                      )
                    )}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9AA4B2]">
                    <div className="flex flex-wrap items-center gap-4">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-[#34D399]" />
                        Confirmed detail
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                        Unclear wording
                      </span>
                    </div>
                    <span className="text-[#6B7584]">Click any highlighted phrase to inspect it</span>
                  </div>
                </div>
              ) : (
                <>
                  <label htmlFor="intake-brief" className="sr-only">
                    Project Brief
                  </label>
                  <textarea
                    id="intake-brief"
                    value={brief}
                    onChange={(e) => setBrief(e.target.value)}
                    rows={4}
                    maxLength={5000}
                    placeholder="Paste a client email, Slack message, or rough project note..."
                    className="w-full resize-none rounded-[10px] border border-[#222831] bg-[#181D24] p-4 text-[15px] leading-[1.65] text-[#F2F4F7] placeholder:text-[#6B7584] focus:border-[#6EC4B4] focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7584]">
                    <span>Supports English, plain notes, and Hinglish messages.</span>
                    <span>{brief.length} / 5,000 characters</span>
                  </div>
                </>
              )}

              {analyzeError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[8px] border border-[#F87171]/30 bg-[#F87171]/10 px-3.5 py-2.5 text-xs text-[#FECACA]"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#F87171]" />
                  <span>{analyzeError}</span>
                </div>
              )}

              {analyzing && slowAnalyze && (
                <p className="text-xs text-[#9AA4B2]">
                  Still reading your message — waking up the analyzer...
                </p>
              )}
            </CardContent>
          </Card>

          {/* 3-Column Findings matching reference screenshot */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 px-0.5 text-xs font-semibold text-[#9AA4B2]">
              <Sparkles className="h-3.5 w-3.5 text-[#6EC4B4]" />
              <span>Findings</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {/* Confirmed */}
              <div className="rounded-[12px] border border-[#222831] bg-[#12161B] p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#34D399]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                    <span>Confirmed</span>
                    <span className="font-normal normal-case text-[#6B7584]">
                      {confirmedItems.length} {confirmedItems.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                  <ul className="mt-2.5 space-y-1.5">
                    {confirmedItems.length === 0 ? (
                      <li className="text-xs text-[#6B7584]">No confirmed details spotted yet.</li>
                    ) : (
                      confirmedItems.slice(0, 4).map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => item.start !== undefined && setActiveHighlightId(item.id)}
                            className="text-left text-sm font-medium text-[#F2F4F7] hover:text-[#6EC4B4] transition-colors"
                          >
                            {item.label?.replace(/^(Deliverable|Feature|Content):\s*/i, '')}
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
                <div className="text-[11px] text-[#6B7584] leading-snug border-t border-[#222831] pt-2.5 truncate">
                  {confirmedItems[0]?.quote
                    ? `Source: “${confirmedItems[0].quote}”`
                    : 'Traced directly to client words'}
                </div>
              </div>

              {/* Unclear */}
              <div className="rounded-[12px] border border-[#222831] bg-[#12161B] p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#F59E0B]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
                    <span>Unclear</span>
                    <span className="font-normal normal-case text-[#6B7584]">
                      {unclearItems.length} {unclearItems.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                  <ul className="mt-2.5 space-y-1.5">
                    {unclearItems.length === 0 ? (
                      <li className="text-xs text-[#6B7584]">No vague wording detected.</li>
                    ) : (
                      unclearItems.slice(0, 4).map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => item.start !== undefined && setActiveHighlightId(item.id)}
                            className="text-left text-sm font-medium text-[#F2F4F7] hover:text-[#F59E0B] transition-colors"
                          >
                            {item.label?.replace(/^Vague wording:\s*/i, '')}
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
                <div className="text-[11px] text-[#6B7584] leading-snug border-t border-[#222831] pt-2.5 truncate">
                  {unclearItems[0]?.quote
                    ? `Source: “${unclearItems[0].quote}”`
                    : 'No ambiguous phrases found'}
                </div>
              </div>

              {/* Missing */}
              <div className="rounded-[12px] border border-[#222831] bg-[#12161B] p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#F87171]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#F87171]" />
                    <span>Missing</span>
                    <span className="font-normal normal-case text-[#6B7584]">
                      {missingItems.length} {missingItems.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                  <ul className="mt-2.5 space-y-1.5">
                    {missingItems.length === 0 ? (
                      <li className="text-xs text-[#6B7584]">All core details covered.</li>
                    ) : (
                      missingItems.slice(0, 4).map((item) => (
                        <li key={item.id || item.key} className="text-sm font-medium text-[#F2F4F7]">
                          {item.label}
                        </li>
                      ))
                    )}
                  </ul>
                </div>
                <div className="text-[11px] text-[#6B7584] leading-snug border-t border-[#222831] pt-2.5">
                  {missingItems.length > 0 ? 'No source evidence yet' : 'Ready to confirm'}
                </div>
              </div>
            </div>
          </div>

          {/* Questions to Clarify */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-[#6EC4B4]" />
                <span>Questions to clarify</span>
              </CardTitle>
              <Link to="/questions" className="text-xs font-medium text-[#6EC4B4] hover:underline">
                View all →
              </Link>
            </CardHeader>

            {questions.length === 0 ? (
              <CardContent className="py-8 text-center text-sm text-[#9AA4B2]">
                Everything looks clear! Open{' '}
                <Link to="/deliverables" className="text-[#6EC4B4] underline">
                  Briefs
                </Link>{' '}
                to review or share your report.
              </CardContent>
            ) : (
              <div className="divide-y divide-[#222831]">
                {questions.map((q) => {
                  const value = draftInputs[q.id] ?? q.draftAnswer ?? q.answer ?? '';
                  const isResolved = q.status === 'resolved';

                  return (
                    <div key={q.id} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-[#F2F4F7]">{q.title}</div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                              isResolved
                                ? 'bg-[#34D399]/12 text-[#34D399]'
                                : 'bg-[#F59E0B]/12 text-[#F59E0B]'
                            )}
                          >
                            <span
                              className={cn(
                                'h-1.5 w-1.5 rounded-full',
                                isResolved ? 'bg-[#34D399]' : 'bg-[#F59E0B]'
                              )}
                            />
                            {isResolved ? 'Answered' : 'Needs answer'}
                          </span>
                          {isResolved && (
                            <button
                              type="button"
                              onClick={() => reopenQuestion(q.id)}
                              className="text-xs text-[#9AA4B2] hover:text-[#F2F4F7] underline"
                            >
                              Edit
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="text-sm leading-relaxed text-[#9AA4B2]">{q.prompt}</p>

                      {isResolved ? (
                        <div className="flex items-start gap-2 rounded-[8px] border border-[#222831] bg-[#181D24] px-3.5 py-2.5 text-sm text-[#F2F4F7]">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399] mt-0.5" />
                          <span>{q.answer}</span>
                        </div>
                      ) : q.kind === 'choice' ? (
                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            className="whitespace-normal text-left"
                            onClick={() => answerQuestion(q.id, q.recommendedAnswer)}
                          >
                            {q.recommendedLabel}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => answerQuestion(q.id, q.skipAnswer)}
                          >
                            {q.skipLabel}
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-2.5 pt-1">
                          <textarea
                            rows={2}
                            value={value}
                            onChange={(e) =>
                              setDraftInputs((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            placeholder="Write the decision or client reply..."
                            className="w-full resize-none rounded-[8px] border border-[#2A313C] focus:border-[#6EC4B4] bg-[#181D24] p-3 text-sm text-[#F2F4F7] placeholder:text-[#6B7584] focus:outline-none"
                          />
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={!value.trim()}
                            onClick={() => answerQuestion(q.id, value)}
                          >
                            Save answer
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </section>

        {/* Quiet Right Summary Rail */}
        <aside className="w-full xl:flex-1 flex flex-col gap-5 min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>Request Readiness</CardTitle>
              <span className="text-xs font-medium text-[#6EC4B4]">{metrics.clarityPct}% clear</span>
            </CardHeader>
            <CardContent className="space-y-4">
              <Progress value={metrics.clarityPct} />
              <p className="text-xs leading-relaxed text-[#9AA4B2]">
                {metrics.pendingAmbiguities === 0
                  ? 'All follow-up questions have been answered. Your brief is ready to share.'
                  : `${metrics.pendingAmbiguities} ${
                      metrics.pendingAmbiguities === 1 ? 'question still needs' : 'questions still need'
                    } an answer before everyone is aligned.`}
              </p>
              <div className="border-t border-[#222831] pt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#9AA4B2]">Confirmed items</span>
                  <span className="font-medium text-[#F2F4F7]">{confirmedItems.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9AA4B2]">Open questions</span>
                  <span className="font-medium text-[#F2F4F7]">{metrics.pendingAmbiguities}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9AA4B2]">Missing details</span>
                  <span className="font-medium text-[#F2F4F7]">{metrics.openGapsCount}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Brief Snapshot</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <div className="rounded-[10px] border border-[#222831] bg-[#181D24] p-3.5 space-y-2 text-xs text-[#9AA4B2]">
                <div className="font-medium text-[#F2F4F7]">{activeProject.name}</div>
                <p className="leading-relaxed">
                  {questions.find((q) => q.status === 'resolved' && q.answer)?.answer ||
                    'Answer questions on the left to build a clear decision summary.'}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <Link
                  to="/gap-radar"
                  className="inline-flex items-center justify-between rounded-[8px] border border-[#222831] bg-[#181D24]/60 px-3.5 py-2.5 text-xs font-medium text-[#F2F4F7] hover:border-[#303844] transition-colors"
                >
                  <span>Review missing details</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#6EC4B4]" />
                </Link>
                <Link
                  to="/deliverables"
                  className="inline-flex items-center justify-between rounded-[8px] border border-[#222831] bg-[#181D24]/60 px-3.5 py-2.5 text-xs font-medium text-[#F2F4F7] hover:border-[#303844] transition-colors"
                >
                  <span>View full report</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#6EC4B4]" />
                </Link>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
