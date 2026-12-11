import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, FileText, HelpCircle, Plus } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { Progress } from '../components/ui/Progress.jsx';
import { useScope } from '../context/ScopeContext.jsx';

export default function DashboardPage() {
  const { requestTitle, brief, metrics, questions, gaps, checklist } = useScope();

  const doneCount = checklist.filter((c) => c.done).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F2F4F7]">Overview</h1>
          <p className="mt-1 text-sm text-[#9AA4B2]">
            Current request status derived directly from the 5 baseline project areas.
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
              <span className="text-xs font-medium text-[#9AA4B2]">Baseline coverage</span>
              <span className="text-xs font-semibold text-[#6EC4B4]">
                {metrics.coveredCount} of {metrics.totalBaseline} ({metrics.clarityPct}%)
              </span>
            </div>
            <Progress value={metrics.clarityPct} />
            <p className="text-xs text-[#6B7584]">
              {metrics.coveredCount} covered · {metrics.unclearCount} unclear · {metrics.missingCount} missing
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1.5">
            <div className="text-xs font-medium text-[#9AA4B2]">Questions to clarify</div>
            <div className="text-2xl font-semibold text-[#F2F4F7]">
              {metrics.pendingQuestions} open
            </div>
            <p className="text-xs text-[#6B7584]">
              {metrics.resolvedQuestions} of {metrics.totalQuestions} answered
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1.5">
            <div className="text-xs font-medium text-[#9AA4B2]">Checklist items</div>
            <div className="text-2xl font-semibold text-[#F2F4F7]">
              {doneCount} of {checklist.length} ready
            </div>
            <p className="text-xs text-[#6B7584]">
              Confirmed deliverables vs open items
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Active Request & Next Steps */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 min-w-0">
          <CardHeader>
            <CardTitle>Active Request</CardTitle>
            <Link to="/intake" className="shrink-0 text-xs font-medium text-[#6EC4B4] hover:underline">
              Open in analyser →
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#F2F4F7] break-words">{requestTitle}</div>
              <p className="mt-1.5 text-sm text-[#9AA4B2] leading-relaxed break-words">{brief}</p>
            </div>
            <div className="border-t border-[#222831] pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {gaps.map((g) => (
                <div key={g.id} className="min-w-0 flex items-center justify-between gap-2 rounded-[8px] border border-[#222831] bg-[#181D24]/60 px-3 py-2">
                  <span className="min-w-0 truncate text-[#F2F4F7]">{g.title}</span>
                  <span className="shrink-0 text-[#9AA4B2]">
                    {g.status === 'resolved' ? 'Covered' : g.baselineStatus === 'unclear' ? 'Unclear' : 'Missing'}
                  </span>
                </div>
              ))}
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
              className="flex items-start gap-3 rounded-[10px] border border-[#222831] bg-[#181D24]/70 p-3.5 hover:border-[#303844] transition-colors"
            >
              <CheckCircle2 className="h-4 w-4 text-[#6EC4B4] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F2F4F7]">1. Review highlighted quotes</div>
                <p className="mt-0.5 text-xs text-[#9AA4B2]">
                  Inspect confirmed facts vs vague words in the client message.
                </p>
              </div>
            </Link>

            <Link
              to="/questions"
              className="flex items-start gap-3 rounded-[10px] border border-[#222831] bg-[#181D24]/70 p-3.5 hover:border-[#303844] transition-colors"
            >
              <HelpCircle className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F2F4F7]">
                  2. Edit or copy {questions.length} questions
                </div>
                <p className="mt-0.5 text-xs text-[#9AA4B2]">
                  Customize follow-ups and copy them to send to your client.
                </p>
              </div>
            </Link>

            <Link
              to="/deliverables"
              className="flex items-start gap-3 rounded-[10px] border border-[#222831] bg-[#181D24]/70 p-3.5 hover:border-[#303844] transition-colors"
            >
              <FileText className="h-4 w-4 text-[#34D399] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F2F4F7]">3. Edit &amp; export brief</div>
                <p className="mt-0.5 text-xs text-[#9AA4B2]">
                  Edit the 5 baseline sections and download or copy your brief.
                </p>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-[#6B7584] shrink-0 mt-0.5 ml-auto" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
