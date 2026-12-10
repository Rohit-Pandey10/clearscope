import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, FileText, HelpCircle, Plus } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { Progress } from '../components/ui/Progress.jsx';
import { useScope } from '../context/ScopeContext.jsx';
import { cn } from '../lib/utils.js';

export default function DashboardPage() {
  const { activeProject, projects, setActiveProjectId, metrics, questions, gaps, milestones } =
    useScope();

  const totalTasks = milestones.reduce((acc, m) => acc + m.tasks.length, 0);
  const doneTasks = milestones.reduce((acc, m) => acc + m.tasks.filter((t) => t.done).length, 0);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F2F4F7]">Inbox</h1>
          <p className="mt-1 text-sm text-[#9AA4B2]">
            Keep track of incoming client requests, open questions, and ready-to-share briefs.
          </p>
        </div>
        <Link to="/intake">
          <Button variant="primary" size="sm">
            <Plus className="h-3.5 w-3.5" />
            <span>Analyse a request</span>
          </Button>
        </Link>
      </div>

      {/* Calm Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#9AA4B2]">Current brief clarity</span>
              <span className="text-xs font-semibold text-[#6EC4B4]">{metrics.clarityPct}%</span>
            </div>
            <Progress value={metrics.clarityPct} />
            <p className="text-xs text-[#6B7584]">
              {metrics.pendingAmbiguities === 0
                ? 'All questions answered'
                : `${metrics.pendingAmbiguities} question(s) waiting for a reply`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1.5">
            <div className="text-xs font-medium text-[#9AA4B2]">Missing details</div>
            <div className="text-2xl font-semibold text-[#F2F4F7]">
              {metrics.openGapsCount === 0 ? 'All clear' : `${metrics.openGapsCount} to confirm`}
            </div>
            <p className="text-xs text-[#6B7584]">
              {gaps.filter((g) => g.status === 'resolved').length} of {gaps.length} baseline areas covered
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1.5">
            <div className="text-xs font-medium text-[#9AA4B2]">Action checklist</div>
            <div className="text-2xl font-semibold text-[#F2F4F7]">
              {doneTasks} of {totalTasks} done
            </div>
            <p className="text-xs text-[#6B7584]">
              Across {milestones.length} project phases
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Active Requests & Guided Next Steps */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent Requests</CardTitle>
            <Link to="/intake" className="text-xs font-medium text-[#6EC4B4] hover:underline">
              Open active request →
            </Link>
          </CardHeader>
          <div className="divide-y divide-[#222831]">
            {projects.map((p) => {
              const isCurrent = p.id === activeProject.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveProjectId(p.id)}
                  className={cn(
                    'flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors',
                    isCurrent ? 'bg-[#6EC4B4]/[0.07]' : 'hover:bg-[#181D24]'
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#F2F4F7]">{p.name}</span>
                      {isCurrent && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#34D399]/14 px-2 py-0.5 text-[11px] font-medium text-[#34D399]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                          Active
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-[#9AA4B2]">
                      {p.repo} · Updated {p.updatedAt}
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-[#9AA4B2]">
                    {isCurrent ? 'Selected' : 'Switch'}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recommended Next Steps</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link
              to="/intake"
              className="flex items-start gap-3 rounded-[10px] border border-[#222831] bg-[#181D24]/70 p-3.5 hover:border-[#303844] transition-colors"
            >
              <CheckCircle2 className="h-4 w-4 text-[#6EC4B4] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F2F4F7]">1. Review highlighted message</div>
                <p className="mt-0.5 text-xs text-[#9AA4B2]">
                  Check what’s confirmed and what wording needs clarity.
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
                  2. Answer {questions.filter((q) => q.status !== 'resolved').length} open questions
                </div>
                <p className="mt-0.5 text-xs text-[#9AA4B2]">
                  Turn vague expectations into simple agreed decisions.
                </p>
              </div>
            </Link>

            <Link
              to="/deliverables"
              className="flex items-start gap-3 rounded-[10px] border border-[#222831] bg-[#181D24]/70 p-3.5 hover:border-[#303844] transition-colors"
            >
              <FileText className="h-4 w-4 text-[#34D399] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F2F4F7]">3. Share final brief</div>
                <p className="mt-0.5 text-xs text-[#9AA4B2]">
                  Download or copy a clean summary for your team and client.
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
