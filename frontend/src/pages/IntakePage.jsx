import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  FileText,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { ClarityRing } from '../components/ui/ClarityRing.jsx';
import { Progress } from '../components/ui/Progress.jsx';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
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

  const summaryItems = analysisResult
    ? [
        ...gaps
          .filter((g) => g.status !== 'resolved')
          .slice(0, 2)
          .map((g) => ({
            label: `${g.title.split('(')[0].trim()} - ${g.risk === 'high' ? 'High' : 'Medium'}`,
            tone: g.risk === 'high' ? 'orange' : 'amber',
          })),
        ...gaps
          .filter((g) => g.status === 'resolved')
          .slice(0, 2)
          .map((g) => ({
            label: `${g.title.split('(')[0].trim()} - Resolved`,
            tone: 'green',
          })),
      ]
    : [
        {
          label:
            gaps.find((g) => g.id === 'gap-rate-limit')?.status === 'resolved'
              ? 'Rate Limiting - Resolved'
              : 'Rate Limiting - Medium',
          tone: gaps.find((g) => g.id === 'gap-rate-limit')?.status === 'resolved' ? 'green' : 'amber',
        },
        {
          label:
            questions.find((q) => q.id === 'q2')?.status === 'resolved'
              ? 'Export Formats - Resolved'
              : 'Export Formats - Low',
          tone: questions.find((q) => q.id === 'q2')?.status === 'resolved' ? 'green' : 'neutral',
        },
        { label: 'Auth Scope - Resolved', tone: 'green' },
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
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Requirement Intake &amp; Clarification
          </h1>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Projects / {activeProject.slug} / Intake
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={resetDemoState}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={analyzing || !brief.trim()}
            onClick={handleAnalyzeClick}
          >
            {analyzing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {analyzing ? 'Analyzing Brief…' : 'Analyze Brief'}
          </Button>
        </div>
      </div>

      {/* Clarification Progress Bar */}
      <div className="rounded-lg border border-[#242A35] bg-[#14171E] p-4 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-[#F8FAFC] tabular-nums">
            Clarification Progress: {metrics.clarityPct}%
          </span>
          <span className="text-xs text-[#94A3B8] tabular-nums">
            {metrics.resolvedAmbiguities} of {metrics.totalAmbiguities} ambiguities resolved •{' '}
            {metrics.pendingAmbiguities} pending
          </span>
        </div>
        <Progress value={metrics.clarityPct} />
      </div>

      {/* Main Two-Column Grid */}
      <div className="flex flex-col xl:flex-row gap-6 items-start">
        {/* Left Column: Intake & Dialogue */}
        <section className="w-full xl:flex-[2] flex flex-col gap-5 min-w-0">
          <h2 className="text-base font-semibold text-[#F8FAFC]">Project Brief &amp; Active Dialogue</h2>

          {/* Project Brief Box */}
          <Card>
            <CardHeader className="pb-3 border-b border-[#242A35]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 w-full">
                <CardTitle>Project Brief</CardTitle>
                <div className="flex flex-wrap items-center gap-1.5">
                  {segments && (
                    <button
                      type="button"
                      onClick={() => setShowHighlights((v) => !v)}
                      className={cn(
                        'inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-medium transition-colors',
                        showHighlights
                          ? 'border-[#FF5500]/40 bg-[#FF5500]/10 text-[#FF5500]'
                          : 'border-[#242A35] bg-[#0A0C10] text-[#94A3B8] hover:text-[#F8FAFC]'
                      )}
                    >
                      <Eye className="h-3 w-3" />
                      {showHighlights ? 'Edit Brief Text' : 'View Verified Quotes'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setBrief(INITIAL_BRIEF);
                      setShowHighlights(false);
                    }}
                    className="rounded border border-[#242A35] bg-[#0A0C10] px-2 py-1 text-xs text-[#94A3B8] hover:border-[#373E4D] hover:text-[#F8FAFC]"
                  >
                    ClearScope
                  </button>
                  {EXAMPLES.slice(0, 3).map((ex) => (
                    <button
                      key={ex.name}
                      type="button"
                      onClick={() => {
                        setBrief(ex.text);
                        setShowHighlights(false);
                      }}
                      className="rounded border border-[#242A35] bg-[#0A0C10] px-2 py-1 text-xs text-[#94A3B8] hover:border-[#373E4D] hover:text-[#F8FAFC]"
                    >
                      {ex.name}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-4 space-y-3">
              {showHighlights && segments ? (
                <div className="space-y-3">
                  <p
                    data-testid="source-text"
                    className="whitespace-pre-wrap rounded-lg border border-[#242A35] bg-[#0A0C10] p-4 text-sm leading-7 text-[#F8FAFC]"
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
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
                    <div className="flex flex-wrap items-center gap-4">
                      <span>
                        <span className="mark mark-confirmed">solid green</span> confirmed requirement
                      </span>
                      <span>
                        <span className="mark mark-unclear">wavy amber</span> unclear wording
                      </span>
                    </div>
                    {analysisResult?.meta && (
                      <span className="text-xs text-[#94A3B8] tabular-nums">
                        {analysisResult.meta.provider} • {analysisResult.meta.ms}ms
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
                    className="w-full resize-none rounded-lg border border-[#242A35] bg-[#0A0C10] p-4 text-sm leading-relaxed text-[#F8FAFC] placeholder:text-[#475569] focus:border-[#FF5500] focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
                    <span>
                      Supports plain text, Markdown briefs, and Hinglish via{' '}
                      <code className="font-mono text-[#F8FAFC]">/api/analyze</code>.
                    </span>
                    <span className="tabular-nums">{brief.length} / 5000</span>
                  </div>
                </>
              )}

              {analyzeError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-[#FF5500]/40 bg-[#FF5500]/10 px-3 py-2 text-xs text-[#F8FAFC]"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#FF5500]" />
                  <span>{analyzeError}</span>
                </div>
              )}

              {analyzing && slowAnalyze && (
                <p className="text-xs text-[#94A3B8]">
                  Warming up the ClearScope extractor. First request may take a few seconds…
                </p>
              )}
            </CardContent>
          </Card>

          {/* Clarifying Questions Dialogue */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#F8FAFC]">
                Clarifying Questions &amp; Requirements Dialogue
              </h3>
              <Link to="/questions" className="text-xs font-medium text-[#FF5500] hover:underline">
                Open Question Queue →
              </Link>
            </div>

            {questions.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-[#94A3B8]">
                  No clarifying questions pending for this brief. Head to{' '}
                  <Link to="/deliverables" className="text-[#FF5500] underline">
                    Deliverables
                  </Link>{' '}
                  to export your specification.
                </CardContent>
              </Card>
            ) : (
              questions.map((q) => {
                const value = draftInputs[q.id] ?? q.draftAnswer ?? q.answer ?? '';
                const isResolved = q.status === 'resolved';

                return (
                  <div
                    key={q.id}
                    className="rounded-lg border border-[#242A35] bg-[#14171E] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-medium text-[#F8FAFC]">
                        <span>{q.title}:</span>{' '}
                        <span className="font-normal text-[#94A3B8]">{q.prompt}</span>
                      </p>
                      {isResolved && (
                        <button
                          type="button"
                          onClick={() => reopenQuestion(q.id)}
                          className="shrink-0 text-xs text-[#94A3B8] hover:text-[#F8FAFC]"
                        >
                          Edit
                        </button>
                      )}
                    </div>

                    {isResolved ? (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded border border-[#242A35] bg-[#0A0C10] p-3 text-sm text-[#94A3B8]">
                        <span>{q.answer}</span>
                        <StatusBadge tone="green">
                          <CheckCircle2 className="h-3 w-3" />
                          {q.resolvedBadge || 'Resolved: Added to Scope'}
                        </StatusBadge>
                      </div>
                    ) : q.kind === 'choice' ? (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => answerQuestion(q.id, q.recommendedAnswer)}
                          className="border border-[#FF5500]/30 hover:border-[#FF5500] bg-[#FF5500]/5 text-[#F8FAFC] px-3 py-1.5 rounded text-xs font-medium text-left transition-colors"
                        >
                          {q.recommendedLabel}
                        </button>
                        <button
                          type="button"
                          onClick={() => answerQuestion(q.id, q.skipAnswer)}
                          className="border border-[#242A35] hover:border-[#373E4D] bg-transparent text-[#94A3B8] hover:text-[#F8FAFC] px-3 py-1.5 rounded text-xs font-medium transition-colors"
                        >
                          {q.skipLabel}
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <textarea
                          rows={2}
                          value={value}
                          onChange={(e) =>
                            setDraftInputs((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          placeholder="Type your requirement decision..."
                          className="w-full resize-none rounded border border-[#FF5500]/50 focus:border-[#FF5500] bg-[#0A0C10] p-3 text-sm text-[#F8FAFC] placeholder:text-[#475569] focus:outline-none"
                        />
                        <div className="flex items-center gap-2">
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={!value.trim()}
                            onClick={() => answerQuestion(q.id, value)}
                          >
                            Submit Answer
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right Column: Metrics & Telemetry */}
        <aside className="w-full xl:flex-1 flex flex-col gap-5 min-w-0">
          <h2 className="text-base font-semibold text-[#F8FAFC]">Requirement Status &amp; Telemetry</h2>

          {/* Scope Clarity Metrics */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Scope Clarity Metrics</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <ClarityRing value={metrics.clarityPct} size={62} strokeWidth={5.5} />
                <div>
                  <div className="text-base font-semibold text-[#F8FAFC]">
                    {metrics.clarityPct >= 80
                      ? 'High Clarity'
                      : metrics.clarityPct >= 55
                        ? 'Moderate Clarity'
                        : 'Needs Clarification'}
                  </div>
                  <div className="text-xs text-[#10B981] font-medium mt-0.5 tabular-nums">
                    +{metrics.clarityDelta}% from initial draft
                  </div>
                </div>
              </div>
              <div className="border-t border-[#242A35] pt-3 text-xs text-[#94A3B8] tabular-nums">
                {metrics.resolvedAmbiguities} Requirements solidified • {metrics.pendingAmbiguities}{' '}
                {metrics.pendingAmbiguities === 1 ? 'Ambiguity' : 'Ambiguities'} remaining
              </div>
            </CardContent>
          </Card>

          {/* Ambiguity & Gap Summary */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Ambiguity &amp; Gap Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {summaryItems.map((b, idx) => (
                  <StatusBadge key={idx} tone={b.tone}>
                    {b.label}
                  </StatusBadge>
                ))}
              </div>
              <div className="mt-4 pt-3 border-t border-[#242A35]">
                <Link
                  to="/gap-radar"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FF5500] hover:underline"
                >
                  <span>Inspect full Risk Matrix on Gap Radar</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Scope Draft Preview */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Scope Draft Preview</CardTitle>
              <FileText className="h-4 w-4 text-[#94A3B8]" />
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-lg border border-[#242A35] bg-[#0A0C10] p-3.5 font-mono text-xs leading-relaxed text-[#94A3B8] overflow-x-auto">
                <div className="text-[#F8FAFC] font-semibold"># ClearScope Spec v1.0</div>
                <div className="mt-2 space-y-1">
                  <div>• Core: Brief intake &amp; targeted questions</div>
                  <div>• Tech: React 18, Tailwind, Express API</div>
                  <div>
                    • Output:{' '}
                    {questions.find((q) => q.id === 'q2')?.answer || 'Markdown & GitHub Sync'}
                  </div>
                  <div>
                    • Security:{' '}
                    {gaps.find((g) => g.id === 'gap-rate-limit')?.status === 'resolved'
                      ? 'Redis Token Bucket Guard'
                      : 'Rate limiting pending audit'}
                  </div>
                </div>
              </div>
              <Link
                to="/deliverables"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F8FAFC] hover:text-[#FF5500]"
              >
                <span>Open Deliverable Forge</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
