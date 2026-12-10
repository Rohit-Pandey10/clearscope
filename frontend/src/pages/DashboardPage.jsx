import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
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
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F3F4F6]">Workspace Overview</h1>
          <p className="mt-1 font-mono text-xs text-[#6B7280]">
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

      {/* Unified Divided KPI Strip */}
      <div className="rounded-[4px] border border-[#22262E] bg-[#111418] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#22262E]">
        <div className="p-5">
          <div className="section-header">01 // SCOPE CLARITY</div>
          <div className="mt-2 text-[32px] leading-none font-semibold text-[#F3F4F6] tabular-nums">
            {metrics.clarityPct}%
          </div>
          <div className="mt-2 font-mono text-xs text-[#6B7280]">
            DELTA: +{metrics.clarityDelta}% FROM INITIAL
          </div>
        </div>

        <div className="p-5">
          <div className="section-header">02 // QUESTIONS</div>
          <div className="mt-2 text-[32px] leading-none font-semibold text-[#F3F4F6] tabular-nums">
            {questions.length}
          </div>
          <div className="mt-2 font-mono text-xs text-[#6B7280]">
            {metrics.pendingAmbiguities} PENDING RESOLUTION
          </div>
        </div>

        <div className="p-5">
          <div className="section-header">03 // OPEN GAPS</div>
          <div className="mt-2 text-[32px] leading-none font-semibold text-[#F3F4F6] tabular-nums">
            {metrics.openGapsCount}
          </div>
          <div className="mt-2 font-mono text-xs text-[#6B7280]">
            {metrics.highCount} HIGH · {metrics.medCount} MED
          </div>
        </div>

        <div className="p-5">
          <div className="section-header">04 // DELIVERABLE TASKS</div>
          <div className="mt-2 text-[32px] leading-none font-semibold text-[#F3F4F6] tabular-nums">
            {doneTasks}/{totalTasks}
          </div>
          <div className="mt-3">
            <Progress value={Math.round((doneTasks / Math.max(1, totalTasks)) * 100)} />
          </div>
        </div>
      </div>

      {/* Quick Workflow Links */}
      <div className="rounded-[4px] border border-[#22262E] bg-[#111418] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#22262E]">
        <Link to="/intake" className="p-5 transition-colors hover:bg-[#161A20]">
          <div className="section-header">01 // REQUIREMENT INTAKE</div>
          <p className="mt-2 text-xs text-[#9CA3AF] leading-relaxed">
            Paste raw client messages, run verbatim quote extraction, and answer Socratic questions.
          </p>
        </Link>

        <Link to="/gap-radar" className="p-5 transition-colors hover:bg-[#161A20]">
          <div className="section-header">02 // SCOPE GAP RADAR</div>
          <p className="mt-2 text-xs text-[#9CA3AF] leading-relaxed">
            Inspect security, caching, and integration risks across the 5-axis completeness matrix.
          </p>
        </Link>

        <Link to="/deliverables" className="p-5 transition-colors hover:bg-[#161A20]">
          <div className="section-header">03 // DELIVERABLE FORGE</div>
          <p className="mt-2 text-xs text-[#9CA3AF] leading-relaxed">
            Export clearscope_project_spec.md, milestones, and GitHub Issues payloads.
          </p>
        </Link>
      </div>

      {/* Active Projects & Engine Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>01 // ACTIVE SCOPED PROJECTS</CardTitle>
          </CardHeader>
          <div className="divide-y divide-[#22262E]">
            {projects.map((p) => {
              const isCurrent = p.id === activeProject.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveProjectId(p.id)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#161A20]"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#F3F4F6]">{p.name}</div>
                    <div className="mt-0.5 truncate font-mono text-xs text-[#6B7280]">
                      {p.slug} · {p.repo}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-[#9CA3AF]">
                    {isCurrent ? 'ACTIVE' : 'SWITCH'}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>02 // ENGINE STATUS</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 font-mono text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6B7280]">API</span>
              <span className="text-[#F3F4F6]">
                {serverHealth.ok ? 'ONLINE (/api/health)' : 'LOCAL DEMO'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6B7280]">DRAFTS</span>
              <span className="text-[#F3F4F6]">
                {serverHealth.drafts ? 'MONGODB TTL' : 'LOCALSTORAGE'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#6B7280]">GAPS</span>
              <span className="text-[#F3F4F6]">
                {gaps.filter((g) => g.status === 'resolved').length}/{gaps.length} RESOLVED
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
