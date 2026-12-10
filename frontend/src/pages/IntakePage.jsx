import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Eye, Loader2, RotateCcw } from 'lucide-react';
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

  // Pattern D: Ruled 3-column Key-Value Ledger
  const ledgerRows = analysisResult
    ? gaps.slice(0, 4).map((g) => ({
        topic: `[${g.title.split('(')[0].trim().toUpperCase().slice(0, 18)}]`,
        status:
          g.status === 'resolved'
            ? 'RESOLVED'
            : g.risk === 'high'
              ? 'HIGH RISK'
              : g.risk === 'medium'
                ? 'MED RISK'
                : 'LOW RISK',
        resolved: g.status === 'resolved',
        action: g.status === 'resolved' ? '- Confirmed in scope' : `- ${g.recommendation || 'Review scope'}`,
      }))
    : [
        {
          topic: '[RATE LIMITING]',
          status: gaps.find((g) => g.id === 'gap-rate-limit')?.status === 'resolved' ? 'RESOLVED' : 'MED RISK',
          resolved: gaps.find((g) => g.id === 'gap-rate-limit')?.status === 'resolved',
          action: '- Add Redis caching',
        },
        {
          topic: '[EXPORT FORMATS]',
          status: questions.find((q) => q.id === 'q2')?.status === 'resolved' ? 'RESOLVED' : 'LOW RISK',
          resolved: questions.find((q) => q.id === 'q2')?.status === 'resolved',
          action: '- Markdown / GitHub',
        },
        {
          topic: '[AUTH SCOPE]',
          status: 'RESOLVED',
          resolved: true,
          action: '- GitHub OAuth',
        },
      ];

  const handleAnalyzeClick = async () => {
    const res = await runLiveAnalysis(brief);
    if (res) setShowHighlights(true);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F3F4F6]">
            Requirement Intake &amp; Clarification
          </h1>
          <p className="mt-1 font-mono text-xs text-[#6B7280]">
            Projects / {activeProject.slug} / Intake
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={resetDemoState}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={analyzing || !brief.trim()}
            onClick={handleAnalyzeClick}
          >
            {analyzing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {analyzing ? 'Analyzing...' : 'Analyze Brief'}
          </Button>
        </div>
      </div>

      {/* Clarification Progress Bar */}
      <div className="rounded-[4px] border border-[#22262E] bg-[#111418] p-4 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-medium uppercase tracking-[0.06em] text-[#F3F4F6]">
            CLARIFICATION PROGRESS: {metrics.clarityPct}%
          </span>
          <span className="font-mono text-xs text-[#6B7280]">
            {metrics.resolvedAmbiguities} OF {metrics.totalAmbiguities} AMBIGUITIES RESOLVED ·{' '}
            {metrics.pendingAmbiguities} PENDING
          </span>
        </div>
        <Progress value={metrics.clarityPct} />
      </div>

      {/* Main Two-Column Grid */}
      <div className="flex flex-col xl:flex-row gap-6 items-start">
        {/* Left Column: Intake & Dialogue */}
        <section className="w-full xl:flex-[2] flex flex-col gap-5 min-w-0">
          {/* 01 // PROJECT BRIEF */}
          <Card>
            <CardHeader className="flex-col sm:flex-row sm:items-center">
              <CardTitle>01 // PROJECT BRIEF</CardTitle>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-[#9CA3AF]">
                <span className="text-[#6B7280] mr-1">Samples:</span>
                <button
                  type="button"
                  onClick={() => {
                    setBrief(INITIAL_BRIEF);
                    setShowHighlights(false);
                  }}
                  className="hover:text-[#F3F4F6] hover:underline"
                >
                  ClearScope
                </button>
                {EXAMPLES.slice(0, 3).map((ex) => (
                  <span key={ex.name} className="inline-flex items-center gap-1.5">
                    <span className="text-[#6B7280]">/</span>
                    <button
                      type="button"
                      onClick={() => {
                        setBrief(ex.text);
                        setShowHighlights(false);
                      }}
                      className="hover:text-[#F3F4F6] hover:underline"
                    >
                      {ex.name}
                    </button>
                  </span>
                ))}
                {segments && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="text-[#6B7280]">/</span>
                    <button
                      type="button"
                      onClick={() => setShowHighlights((v) => !v)}
                      className="inline-flex items-center gap-1 text-[#F97316] hover:underline"
                    >
                      <Eye className="h-3 w-3" />
                      {showHighlights ? 'Edit text' : 'Verified quotes'}
                    </button>
                  </span>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-3">
              {showHighlights && segments ? (
                <div className="space-y-3">
                  <p
                    data-testid="source-text"
                    className="whitespace-pre-wrap rounded-[4px] border border-[#22262E] bg-[#161A20] p-4 text-[15px] leading-[1.6] text-[#F3F4F6]"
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
                              : `Unclear: ${s.item.reason ?? 'Needs concrete value'}`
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
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#6B7280]">
                    <div className="flex flex-wrap items-center gap-4">
                      <span>
                        <span className="mark mark-confirmed">SOLID UNDERLINE</span> CONFIRMED
                      </span>
                      <span>
                        <span className="mark mark-unclear">WAVY UNDERLINE</span> UNCLEAR
                      </span>
                    </div>
                    {analysisResult?.meta && (
                      <span>
                        {analysisResult.meta.provider.toUpperCase()} · {analysisResult.meta.ms}MS
                      </span>
                    )}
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
                    placeholder="Paste your raw project brief or client message..."
                    className="w-full resize-none rounded-[4px] border border-[#22262E] bg-[#161A20] p-3.5 text-[15px] leading-[1.6] text-[#F3F4F6] placeholder:text-[#6B7280] focus:border-[#323844] focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280]">
                    <span>
                      Plain text, Markdown briefs, and Hinglish analyzed via{' '}
                      <code className="font-mono text-[#9CA3AF]">/api/analyze</code>
                    </span>
                    <span className="font-mono">{brief.length} / 5000</span>
                  </div>
                </>
              )}

              {analyzeError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[4px] border border-[#323844] bg-[#161A20] px-3 py-2 text-xs text-[#F3F4F6]"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#F97316]" />
                  <span>{analyzeError}</span>
                </div>
              )}

              {analyzing && slowAnalyze && (
                <p className="font-mono text-xs text-[#6B7280]">
                  STATUS: WARMING EXTRACTOR INSTANCE...
                </p>
              )}
            </CardContent>
          </Card>

          {/* 02 // CLARIFYING QUESTIONS & REQUIREMENTS DIALOGUE */}
          <Card>
            <CardHeader>
              <CardTitle>02 // CLARIFYING QUESTIONS &amp; REQUIREMENTS DIALOGUE</CardTitle>
              <Link to="/questions" className="font-mono text-xs text-[#9CA3AF] hover:text-[#F3F4F6]">
                QUEUE →
              </Link>
            </CardHeader>

            {questions.length === 0 ? (
              <CardContent className="py-8 text-center text-sm text-[#9CA3AF]">
                No clarifying questions pending. Open{' '}
                <Link to="/deliverables" className="text-[#F97316] underline">
                  Deliverables
                </Link>{' '}
                to export your specification.
              </CardContent>
            ) : (
              <div className="divide-y divide-[#22262E]">
                {questions.map((q) => {
                  const value = draftInputs[q.id] ?? q.draftAnswer ?? q.answer ?? '';
                  const isResolved = q.status === 'resolved';
                  const statusLabel = isResolved
                    ? (q.resolvedBadge || 'RESOLVED: ADDED TO SCOPE').toUpperCase()
                    : q.kind === 'choice'
                      ? 'ALERT: MISSING REQUIREMENT'
                      : 'STATUS: PENDING INPUT';

                  return (
                    <div key={q.id} className="p-4 space-y-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="text-sm font-semibold text-[#F3F4F6]">{q.title}</div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono text-[11px] uppercase text-[#6B7280]">
                            {statusLabel}
                          </span>
                          {isResolved && (
                            <button
                              type="button"
                              onClick={() => reopenQuestion(q.id)}
                              className="font-mono text-[11px] text-[#9CA3AF] hover:text-[#F3F4F6] underline"
                            >
                              EDIT
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="text-[15px] leading-[1.6] text-[#9CA3AF]">{q.prompt}</p>

                      {isResolved ? (
                        <div className="rounded-[4px] border border-[#22262E] bg-[#161A20] px-3.5 py-2.5 text-[15px] leading-[1.6] text-[#F3F4F6]">
                          {q.answer}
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
                        <div className="space-y-3 pt-1">
                          <textarea
                            rows={2}
                            value={value}
                            onChange={(e) =>
                              setDraftInputs((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            placeholder="Type your requirement decision..."
                            className="w-full resize-none rounded-[4px] border border-[#323844] focus:border-[#F97316] bg-[#161A20] p-3 text-[15px] leading-[1.6] text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none"
                          />
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={!value.trim()}
                            onClick={() => answerQuestion(q.id, value)}
                          >
                            Submit Answer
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

        {/* Right Column: Telemetry & Spec Preview */}
        <aside className="w-full xl:flex-1 flex flex-col gap-5 min-w-0">
          {/* 01 // SCOPE CLARITY METRICS (No decorative rings) */}
          <Card>
            <CardHeader>
              <CardTitle>01 // SCOPE CLARITY METRICS</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="text-[32px] leading-none font-semibold tabular-nums text-[#F3F4F6]">
                {metrics.clarityPct}%
              </div>
              <div className="border-t border-[#22262E] pt-3 space-y-1 font-mono text-xs text-[#9CA3AF]">
                <div>
                  METRIC:{' '}
                  <span className="text-[#F3F4F6]">
                    {metrics.clarityPct >= 80
                      ? 'HIGH CLARITY'
                      : metrics.clarityPct >= 55
                        ? 'MODERATE CLARITY'
                        : 'NEEDS CLARIFICATION'}
                  </span>
                </div>
                <div>
                  DELTA: <span className="text-[#F3F4F6]">+{metrics.clarityDelta}% FROM INITIAL</span>
                </div>
                <div>
                  STATUS:{' '}
                  <span className="text-[#F3F4F6]">
                    {metrics.resolvedAmbiguities} solid · {metrics.pendingAmbiguities} remaining
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 02 // AMBIGUITY & GAP SUMMARY (Ruled 3-column key-value ledger) */}
          <Card>
            <CardHeader>
              <CardTitle>02 // AMBIGUITY &amp; GAP SUMMARY</CardTitle>
            </CardHeader>
            <div className="divide-y divide-[#22262E]">
              {ledgerRows.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-baseline gap-3 px-4 py-2.5 font-mono text-xs"
                >
                  <span className="whitespace-nowrap text-[#9CA3AF]">{row.topic}</span>
                  <span className={cn('whitespace-nowrap', row.resolved ? 'text-[#6B7280]' : 'text-[#F3F4F6]')}>
                    {row.status}
                  </span>
                  <span className="truncate text-[#9CA3AF] text-right">{row.action}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-[#22262E] px-4 py-2.5">
              <Link
                to="/gap-radar"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#9CA3AF] hover:text-[#F3F4F6]"
              >
                <span>OPEN FULL RISK MATRIX</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </Card>

          {/* 03 // SCOPE DRAFT PREVIEW */}
          <Card>
            <CardHeader>
              <CardTitle>03 // SCOPE DRAFT PREVIEW</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <pre className="rounded-[4px] border border-[#22262E] bg-[#161A20] p-3.5 font-mono text-xs leading-relaxed text-[#9CA3AF] overflow-x-auto whitespace-pre-wrap">
                <code>{`# ClearScope Spec v1.0

• Core: Brief intake & targeted questions
• Tech: React 18, Tailwind, Express API
• Output: ${questions.find((q) => q.id === 'q2')?.answer || 'Markdown & GitHub Sync'}
• Security: ${
                  gaps.find((g) => g.id === 'gap-rate-limit')?.status === 'resolved'
                    ? 'Redis Token Bucket Guard'
                    : 'Rate limiting pending audit'
                }`}</code>
              </pre>
              <Link
                to="/deliverables"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#9CA3AF] hover:text-[#F3F4F6]"
              >
                <span>OPEN DELIVERABLE FORGE</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
