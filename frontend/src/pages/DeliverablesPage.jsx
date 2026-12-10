import { useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckSquare,
  Copy,
  Download,
  FileCode2,
  FileText,
  GitBranch,
  Layers,
  Printer,
  Square,
} from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { useScope } from '../context/ScopeContext.jsx';
import { SPEC_SECTIONS } from '../data/defaultScope.js';
import { cn } from '../lib/utils.js';

export default function DeliverablesPage() {
  const {
    activeProject,
    markdownSpec,
    milestones,
    toggleMilestoneTask,
    setExportOpen,
    notify,
  } = useScope();

  const [activeTab, setActiveTab] = useState('prd');
  const [activeSection, setActiveSection] = useState('sec-1');
  const [copied, setCopied] = useState(false);

  const wordCount = markdownSpec.trim().split(/\s+/).filter(Boolean).length;
  const totalTasks = milestones.reduce((acc, m) => acc + m.tasks.length, 0);
  const completedTasks = milestones.reduce(
    (acc, m) => acc + m.tasks.filter((t) => t.done).length,
    0
  );

  const downloadMarkdown = () => {
    const blob = new Blob([markdownSpec], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clearscope_project_spec.md';
    a.click();
    URL.revokeObjectURL(url);
    notify('Downloaded clearscope_project_spec.md');
  };

  const exportLinearMarkdown = async () => {
    const linearLines = milestones.flatMap((m) =>
      m.tasks.map((t) => `- [${t.done ? 'x' : ' '}] **${m.title}**: ${t.title} (@${t.owner})`)
    );
    try {
      await navigator.clipboard.writeText(linearLines.join('\n'));
      notify('Linear task checklist copied to clipboard');
    } catch {
      notify('Ready to export Linear tasks');
    }
  };

  const copySpec = async () => {
    try {
      await navigator.clipboard.writeText(markdownSpec);
      setCopied(true);
      notify('Copied clearscope_project_spec.md');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify('Copy failed — use Download PRD instead');
    }
  };

  const handleSectionSelect = (secId) => {
    setActiveSection(secId);
    setActiveTab('prd');
    const el = document.getElementById(`doc-${secId}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const markdownChunks = markdownSpec.split(/\n(?=## )/);

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC]">
          Deliverable Forge &amp; Project Specifications
        </h1>
        <p className="mt-1 text-xs text-[#94A3B8]">
          Projects / {activeProject.slug} / Deliverables
        </p>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-5 sm:gap-6 border-b border-[#242A35] overflow-x-auto">
        {[
          { id: 'prd', label: 'PRD & Specification' },
          { id: 'arch', label: 'System Architecture' },
          { id: 'tasks', label: 'Task Breakdown & Milestones' },
          { id: 'sow', label: 'SOW Timeline' },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'pb-3 text-sm font-medium transition-colors border-b-2 -mb-px whitespace-nowrap shrink-0',
                isActive
                  ? 'border-[#FF5500] text-[#FF5500]'
                  : 'border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 3-Column Forge Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Specification Sections + Quick Stats */}
        <div className="xl:col-span-3 space-y-4 min-w-0">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Specification Documents</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {SPEC_SECTIONS.map((sec) => {
                const selected = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => handleSectionSelect(sec.id)}
                    className={cn(
                      'w-full rounded-md px-3 py-2 text-left transition-colors border',
                      selected
                        ? 'border-[#373E4D] bg-[#242A35]/70 text-[#F8FAFC]'
                        : 'border-transparent bg-transparent text-[#94A3B8] hover:bg-[#0A0C10] hover:text-[#F8FAFC]'
                    )}
                  >
                    <div className="text-[11px] text-[#94A3B8]">{sec.title}</div>
                    <div className="text-xs font-medium mt-0.5">{sec.label}</div>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Quick Stats</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-xs text-[#94A3B8]">
              <div className="font-medium text-[#F8FAFC]">Document</div>
              <div className="tabular-nums">
                {wordCount} words • {totalTasks} tasks • {milestones.length} milestones
              </div>
              <div className="text-[#94A3B8]">Generated on {activeProject.updatedAt}</div>
            </CardContent>
          </Card>
        </div>

        {/* Center: Document Viewer / Architecture / Tasks / SOW */}
        <div className="xl:col-span-6 min-w-0">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-[#242A35] bg-[#0A0C10]/60 px-4 py-3">
              <div className="flex items-center gap-2 font-mono text-xs text-[#F8FAFC] min-w-0">
                <FileCode2 className="h-4 w-4 text-[#FF5500] shrink-0" />
                <span className="truncate">
                  {activeTab === 'prd'
                    ? 'clearscope_project_spec.md'
                    : activeTab === 'arch'
                      ? 'system_architecture.md'
                      : activeTab === 'tasks'
                        ? 'milestones_and_tasks.json'
                        : 'sow_delivery_timeline.md'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={downloadMarkdown}
                  title="Download Markdown"
                  className="rounded border border-[#242A35] bg-[#14171E] p-1.5 text-[#94A3B8] hover:border-[#373E4D] hover:text-[#F8FAFC]"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={copySpec}
                  title="Copy Markdown"
                  className="rounded border border-[#242A35] bg-[#14171E] p-1.5 text-[#94A3B8] hover:border-[#373E4D] hover:text-[#F8FAFC]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 max-h-[460px] xl:max-h-[640px] overflow-y-auto bg-[#0A0C10]/50">
              {activeTab === 'prd' && (
                <div className="space-y-5 font-mono text-xs leading-relaxed text-[#94A3B8]">
                  {markdownChunks.map((chunk, idx) => {
                    const secId = `sec-${idx}`;
                    const isHeading = idx === 0;
                    const highlighted = activeSection === `sec-${idx}` && !isHeading;
                    return (
                      <pre
                        key={idx}
                        id={`doc-${secId}`}
                        className={cn(
                          'whitespace-pre-wrap break-words rounded-md p-2 transition-colors',
                          highlighted ? 'bg-[#14171E] border border-[#FF5500]/30 text-[#F8FAFC]' : ''
                        )}
                      >
                        {chunk}
                      </pre>
                    );
                  })}
                </div>
              )}

              {activeTab === 'arch' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      title: 'Frontend App Shell',
                      tech: 'React 18 • Vite • Tailwind CSS • React Router',
                      detail: 'Landing playground, Intake Socratic workspace, Gap Radar, Deliverable Forge.',
                    },
                    {
                      title: 'Backend Extraction API',
                      tech: 'Node.js Express • Helmet • Rate Limiter',
                      detail: 'POST /api/analyze, POST/GET /api/drafts, GET /api/health.',
                    },
                    {
                      title: 'Failover AI Pipeline',
                      tech: 'Groq -> Gemini -> Deterministic Rules',
                      detail: 'Structured JSON extraction with automatic provider failover.',
                    },
                    {
                      title: 'Verbatim Quote Verifier',
                      tech: 'Offset Mapping & Lexicon Guards',
                      detail: 'Verifies every extracted quote against source offsets before UI render.',
                    },
                  ].map((node) => (
                    <div
                      key={node.title}
                      className="rounded-lg border border-[#242A35] bg-[#14171E] p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                        <Layers className="h-3.5 w-3.5 text-[#FF5500] shrink-0" />
                        <span>{node.title}</span>
                      </div>
                      <div className="text-xs font-medium text-[#FF5500]">{node.tech}</div>
                      <p className="text-xs text-[#94A3B8]">{node.detail}</p>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'tasks' && (
                <div className="space-y-4">
                  {milestones.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-lg border border-[#242A35] bg-[#14171E] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-[#F8FAFC]">{m.title}</div>
                        <span className="text-xs text-[#94A3B8]">{m.window}</span>
                      </div>
                      <div className="space-y-2">
                        {m.tasks.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => toggleMilestoneTask(m.id, t.id)}
                            className="flex w-full items-center justify-between gap-3 rounded border border-[#242A35] bg-[#0A0C10] px-3 py-2 text-left text-xs transition-colors hover:border-[#373E4D]"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              {t.done ? (
                                <CheckSquare className="h-4 w-4 shrink-0 text-[#10B981]" />
                              ) : (
                                <Square className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                              )}
                              <span className={cn(t.done ? 'line-through text-[#94A3B8]' : 'text-[#F8FAFC]')}>
                                {t.title}
                              </span>
                            </span>
                            <span className="shrink-0 text-xs text-[#94A3B8]">{t.owner}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'sow' && (
                <div className="space-y-3">
                  {milestones.map((m, idx) => {
                    const doneCount = m.tasks.filter((t) => t.done).length;
                    const pct = Math.round((doneCount / Math.max(1, m.tasks.length)) * 100);
                    const leftPct = Math.min(60, idx * 18);
                    const barWidth = Math.min(100 - leftPct, Math.max(18, Math.round(pct * 0.45)));
                    return (
                      <div
                        key={m.id}
                        className="rounded-lg border border-[#242A35] bg-[#14171E] p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                            <CalendarClock className="h-3.5 w-3.5 text-[#FF5500] shrink-0" />
                            <span>{m.title}</span>
                          </div>
                          <span className="text-xs text-[#94A3B8]">{m.window}</span>
                        </div>
                        <div className="relative h-2.5 w-full rounded-full bg-[#0A0C10] border border-[#242A35] overflow-hidden">
                          <div
                            className="absolute top-0 bottom-0 rounded-full bg-[#FF5500] transition-all duration-200"
                            style={{ left: `${leftPct}%`, width: `${barWidth}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-xs text-[#94A3B8] tabular-nums">
                          <span>
                            {doneCount} of {m.tasks.length} tasks ready
                          </span>
                          <span>{pct}%</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Right: Export & Integration + Export Summary */}
        <div className="xl:col-span-3 space-y-4 min-w-0">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Export &amp; Integration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Button
                variant="primary"
                size="sm"
                className="w-full justify-start whitespace-normal text-left py-2.5 px-3"
                onClick={() => setExportOpen(true)}
              >
                <GitBranch className="h-4 w-4 shrink-0" />
                <span>Sync to GitHub Issues</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-start whitespace-normal text-left py-2.5 px-3"
                onClick={exportLinearMarkdown}
              >
                <Layers className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                <span>Export to Linear</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-start whitespace-normal text-left py-2.5 px-3"
                onClick={downloadMarkdown}
              >
                <FileText className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                <span>Download PRD (Markdown)</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-start whitespace-normal text-left py-2.5 px-3"
                onClick={() => window.print()}
              >
                <Printer className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                <span>Download PDF Report</span>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Export Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div>
                <div className="text-[#94A3B8]">Target</div>
                <div className="mt-0.5 font-medium text-[#F8FAFC] break-all">{activeProject.repo}</div>
              </div>
              <div>
                <div className="text-[#94A3B8]">Issues to create</div>
                <div className="mt-0.5 text-[#F8FAFC] tabular-nums">
                  {totalTasks} tasks across {milestones.length} milestones ({completedTasks} checked)
                </div>
              </div>
              <div>
                <div className="text-[#94A3B8]">Sync Status</div>
                <div className="mt-0.5 text-[#10B981] font-medium">Ready to push</div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
