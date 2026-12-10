import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, FileCode2, MessageSquareMore, Radar, SlidersHorizontal } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { ClarityRing } from '../components/ui/ClarityRing.jsx';
import { Progress } from '../components/ui/Progress.jsx';
import { useScope } from '../context/ScopeContext.jsx';

export default function DashboardPage() {
  const { activeProject, projects, setActiveProjectId, metrics, questions, gaps, milestones, serverHealth } =
    useScope();

  const totalTasks = milestones.reduce((acc, m) => acc + m.tasks.length, 0);
  const doneTasks = milestones.reduce((acc, m) => acc + m.tasks.filter((t) => t.done).length, 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC]">Workspace Overview</h1>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Projects / {activeProject.slug} / Dashboard
          </p>
        </div>
        <Link to="/intake">
          <Button variant="primary" size="sm">
            <span>New Brief Intake</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[#94A3B8]">Scope Clarity</div>
              <div className="mt-1 text-2xl font-bold text-[#F8FAFC] tabular-nums">{metrics.clarityPct}%</div>
              <div className="mt-1 text-xs text-[#10B981] tabular-nums">+{metrics.clarityDelta}% vs initial draft</div>
            </div>
            <ClarityRing value={metrics.clarityPct} size={52} strokeWidth={5} />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="text-xs text-[#94A3B8]">Clarifying Questions</div>
            <div className="mt-1 text-2xl font-bold text-[#F8FAFC] tabular-nums">{questions.length} Active</div>
            <div className="mt-1 text-xs text-[#94A3B8] tabular-nums">
              {metrics.pendingAmbiguities} pending resolution
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="text-xs text-[#94A3B8]">Open Scope Gaps</div>
            <div className="mt-1 text-2xl font-bold text-[#F8FAFC] tabular-nums">{metrics.openGapsCount} Gaps</div>
            <div className="mt-1 text-xs text-[#FF5500] tabular-nums">
              {metrics.highCount} High • {metrics.medCount} Medium
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="text-xs text-[#94A3B8]">Deliverable Tasks</div>
            <div className="mt-1 text-2xl font-bold text-[#F8FAFC] tabular-nums">
              {doneTasks} / {totalTasks}
            </div>
            <div className="mt-2">
              <Progress value={Math.round((doneTasks / Math.max(1, totalTasks)) * 100)} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Workflow Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/intake"
          className="rounded-lg border border-[#242A35] bg-[#14171E] p-5 transition-colors hover:border-[#373E4D]"
        >
          <div className="flex items-center justify-between">
            <SlidersHorizontal className="h-4 w-4 text-[#FF5500]" />
            <span className="text-xs font-medium text-[#94A3B8]">01</span>
          </div>
          <h2 className="mt-3 text-sm font-semibold text-[#F8FAFC]">Requirement Intake</h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Paste raw client messages, run verbatim quote extraction, and answer Socratic questions.
          </p>
        </Link>

        <Link
          to="/gap-radar"
          className="rounded-lg border border-[#242A35] bg-[#14171E] p-5 transition-colors hover:border-[#373E4D]"
        >
          <div className="flex items-center justify-between">
            <Radar className="h-4 w-4 text-[#D97706]" />
            <span className="text-xs font-medium text-[#94A3B8]">02</span>
          </div>
          <h2 className="mt-3 text-sm font-semibold text-[#F8FAFC]">Scope Gap Radar</h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Inspect security, caching, and integration risks across the 5-axis completeness matrix.
          </p>
        </Link>

        <Link
          to="/deliverables"
          className="rounded-lg border border-[#242A35] bg-[#14171E] p-5 transition-colors hover:border-[#373E4D]"
        >
          <div className="flex items-center justify-between">
            <FileCode2 className="h-4 w-4 text-[#10B981]" />
            <span className="text-xs font-medium text-[#94A3B8]">03</span>
          </div>
          <h2 className="mt-3 text-sm font-semibold text-[#F8FAFC]">Deliverable Forge</h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Export clearscope_project_spec.md, milestones, and GitHub Issues payloads.
          </p>
        </Link>
      </div>

      {/* Active Projects & Engine Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="border-b border-[#242A35] pb-3">
            <CardTitle>Active Scoped Projects</CardTitle>
            <MessageSquareMore className="h-4 w-4 text-[#94A3B8]" />
          </CardHeader>
          <CardContent className="pt-4 space-y-2.5">
            {projects.map((p) => {
              const isCurrent = p.id === activeProject.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveProjectId(p.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-[#242A35] bg-[#0A0C10] px-4 py-3 text-left transition-colors hover:border-[#373E4D]"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#F8FAFC]">{p.name}</div>
                    <div className="mt-0.5 truncate text-xs text-[#94A3B8]">
                      {p.slug} • {p.repo}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-medium ${
                      isCurrent ? 'text-[#FF5500]' : 'text-[#94A3B8]'
                    }`}
                  >
                    {isCurrent ? 'Active' : 'Switch'}
                  </span>
                </button>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-[#242A35] pb-3">
            <CardTitle>Engine Status</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
          </CardHeader>
          <CardContent className="pt-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#94A3B8]">Backend API</span>
              <span className={`font-medium ${serverHealth.ok ? 'text-[#10B981]' : 'text-[#D97706]'}`}>
                {serverHealth.ok ? 'Online (/api/health)' : 'Local Demo Mode'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#94A3B8]">Draft Persistence</span>
              <span className="font-medium text-[#F8FAFC]">
                {serverHealth.drafts ? 'MongoDB Ready' : 'LocalStorage'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#94A3B8]">Resolved Gaps</span>
              <span className="font-medium text-[#F8FAFC] tabular-nums">
                {gaps.filter((g) => g.status === 'resolved').length}/{gaps.length}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
