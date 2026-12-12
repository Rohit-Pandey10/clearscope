import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, FileText, HelpCircle, Plus } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { EmptyAnalysisState } from '../components/ui/EmptyAnalysisState.jsx';
import { Progress } from '../components/ui/Progress.jsx';
import { useScope } from '../context/ScopeContext.jsx';
import { cn } from '../lib/utils.js';

export default function DashboardPage() {
  const { analysisResult, requestTitle, brief, metrics, questions, gaps, checklist } = useScope();

  if (!analysisResult) {
    return (
      <EmptyAnalysisState
        title="Overview"
        description="Analyse a client request to see baseline coverage, open questions, and checklist progress."
      />
    );
  }

  const doneCount = checklist.filter((c) => c.done).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F3EFE8]">Overview</h1>
          <p className="mt-1 text-sm text-[#A39E96]">
            {metrics.coveredCount} of {metrics.totalBaseline} baseline areas covered · {metrics.pendingQuestions}{' '}
            open {metrics.pendingQuestions === 1 ? 'question' : 'questions'}.
          </p>
        </div>
        <Link to="/intake">
          <Button variant="primary" size="sm">
            <Plus className="h-3.5 w-3.5" />
            <span>Analyse a request</span>
          </Button>
        </Link>
      </div>

      {/* Honest Derived Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#A39E96]">Baseline coverage</span>
              <span className="text-xs font-semibold text-[#FF6A1A]">
                {metrics.coveredCount} of {metrics.totalBaseline} ({metrics.clarityPct}%)
              </span>
            </div>
            <Progress value={metrics.clarityPct} />
            <p className="text-xs text-[#757068]">
              {metrics.coveredCount} covered
              {metrics.partialCount > 0 ? ` · ${metrics.partialCount} partial` : ''} ·{' '}
              {metrics.unclearCount} unclear · {metrics.missingCount} missing
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1.5">
            <div className="text-xs font-medium text-[#A39E96]">Questions to clarify</div>
            <div className="text-2xl font-semibold text-[#F3EFE8]">
              {metrics.pendingQuestions} open
            </div>
            <p className="text-xs text-[#757068]">
              {metrics.resolvedQuestions} of {metrics.totalQuestions} answered
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1.5">
            <div className="text-xs font-medium text-[#A39E96]">Checklist items</div>
            <div className="text-2xl font-semibold text-[#F3EFE8]">
              {doneCount} of {checklist.length} ready
            </div>
            <p className="text-xs text-[#757068]">
              Clear deliverables vs open items
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Active Request & Next Steps */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 min-w-0">
          <CardHeader>
            <CardTitle>Active Request</CardTitle>
            <Link to="/intake" className="shrink-0 text-xs font-medium text-[#FF6A1A] hover:underline">
              Open in analyser →
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#F3EFE8] break-words">{requestTitle}</div>
              <p className="mt-1.5 font-serif text-[16px] leading-relaxed text-[#A39E96] break-words">{brief}</p>
            </div>
            <div className="border-t border-[#2B2B2B] pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {gaps.map((g) => {
                const isOpen = g.status !== 'resolved';
                const statusLabel =
                  g.status === 'resolved' || g.baselineStatus === 'covered'
                    ? 'Covered'
                    : g.baselineStatus === 'partial'
                      ? 'Partial'
                      : g.baselineStatus === 'unclear'
                        ? 'Unclear'
                        : 'Missing';
                return (
                  <div
                    key={g.id}
                    className={cn(
                      'min-w-0 flex items-center justify-between gap-2 rounded-[8px] border border-[#2B2B2B] bg-[#1C1C1C]/60 px-3 py-2',
                      isOpen && 'border-l-2 border-l-[#FF6A1A]'
                    )}
                  >
                    <span className="min-w-0 truncate text-[#F3EFE8]">{g.title}</span>
                    <span className={cn('shrink-0', isOpen ? 'text-[#FF6A1A]' : 'text-[#A39E96]')}>
                      {statusLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Next Steps</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link
              to="/intake"
              className="flex items-start gap-3 rounded-[10px] border border-[#2B2B2B] bg-[#1C1C1C]/70 p-3.5 hover:border-[#3D3D3D] transition-colors"
            >
              <CheckCircle2 className="h-4 w-4 text-[#FF6A1A] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F3EFE8]">1. Review highlighted quotes</div>
                <p className="mt-0.5 text-xs text-[#A39E96]">
                  Inspect clear facts vs vague words in the client message.
                </p>
              </div>
            </Link>

            <Link
              to="/questions"
              className="flex items-start gap-3 rounded-[10px] border border-[#2B2B2B] bg-[#1C1C1C]/70 p-3.5 hover:border-[#3D3D3D] transition-colors"
            >
              <HelpCircle className="h-4 w-4 text-[#FF6A1A] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F3EFE8]">
                  2. Edit or copy {questions.length} questions
                </div>
                <p className="mt-0.5 text-xs text-[#A39E96]">
                  Refine tailored follow-ups and copy them to send to your client.
                </p>
              </div>
            </Link>

            <Link
              to="/deliverables"
              className="flex items-start gap-3 rounded-[10px] border border-[#2B2B2B] bg-[#1C1C1C]/70 p-3.5 hover:border-[#3D3D3D] transition-colors"
            >
              <FileText className="h-4 w-4 text-[#FF6A1A] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F3EFE8]">3. Edit &amp; export brief</div>
                <p className="mt-0.5 text-xs text-[#A39E96]">
                  Edit the 5 baseline sections and download or copy your brief.
                </p>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-[#757068] shrink-0 mt-0.5 ml-auto" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
