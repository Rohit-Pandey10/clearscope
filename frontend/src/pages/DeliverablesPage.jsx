import { useState } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  Download,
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
      notify('Linear checklist copied');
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
      notify('Copy failed. Use Download PRD instead.');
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
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F3F4F6]">
          Deliverable Forge &amp; Project Specifications
        </h1>
        <p className="mt-1 font-mono text-xs text-[#6B7280]">
          Projects / {activeProject.slug} / Deliverables
        </p>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-6 border-b border-[#22262E] overflow-x-auto">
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
                  ? 'border-[#F97316] text-[#F3F4F6]'
                  : 'border-transparent text-[#9CA3AF] hover:text-[#F3F4F6]'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 3-Column Forge Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Sections + Quick Stats */}
        <div className="xl:col-span-3 space-y-4 min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>01 // SPEC SECTIONS</CardTitle>
            </CardHeader>
            <div className="divide-y divide-[#22262E]">
              {SPEC_SECTIONS.map((sec, idx) => {
                const selected = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => handleSectionSelect(sec.id)}
                    className={cn(
                      'w-full px-4 py-2.5 text-left transition-colors border-l-2',
                      selected
                        ? 'border-[#F97316] bg-[#161A20] text-[#F3F4F6]'
                        : 'border-transparent text-[#9CA3AF] hover:bg-[#161A20]/60 hover:text-[#F3F4F6]'
                    )}
                  >
                    <div className="font-mono text-[11px] text-[#6B7280]">
                      0{idx + 1} // SECTION
                    </div>
                    <div className="text-xs font-medium mt-0.5">{sec.label}</div>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>02 // DOCUMENT STATS</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 font-mono text-xs text-[#9CA3AF]">
              <div>WORDS: {wordCount}</div>
              <div>TASKS: {totalTasks}</div>
              <div>MILESTONES: {milestones.length}</div>
              <div className="text-[#6B7280]">DATE: {activeProject.updatedAt}</div>
            </CardContent>
          </Card>
        </div>

        {/* Center: Document Viewer / Architecture / Tasks / SOW */}
        <div className="xl:col-span-6 min-w-0">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-[#22262E] px-4 py-2.5">
              <code className="truncate font-mono text-xs text-[#9CA3AF]">
                {activeTab === 'prd'
                  ? 'clearscope_project_spec.md'
                  : activeTab === 'arch'
                    ? 'system_architecture.md'
                    : activeTab === 'tasks'
                      ? 'milestones_and_tasks.json'
                      : 'sow_delivery_timeline.md'}
              </code>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={downloadMarkdown}
                  title="Download Markdown"
                  className="rounded-[2px] border border-[#22262E] bg-[#161A20] p-1.5 text-[#9CA3AF] hover:border-[#323844] hover:text-[#F3F4F6]"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={copySpec}
                  title="Copy Markdown"
                  className="rounded-[2px] border border-[#22262E] bg-[#161A20] p-1.5 text-[#9CA3AF] hover:border-[#323844] hover:text-[#F3F4F6]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#F3F4F6]" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 max-h-[460px] xl:max-h-[640px] overflow-y-auto bg-[#161A20]/60">
              {activeTab === 'prd' && (
                <div className="space-y-4 font-mono text-xs leading-relaxed text-[#9CA3AF]">
                  {markdownChunks.map((chunk, idx) => {
                    const secId = `sec-${idx}`;
                    const isHeading = idx === 0;
                    const highlighted = activeSection === `sec-${idx}` && !isHeading;
                    return (
                      <pre
                        key={idx}
                        id={`doc-${secId}`}
                        className={cn(
                          'whitespace-pre-wrap break-words rounded-[4px] p-2.5 transition-colors border',
                          highlighted
                            ? 'bg-[#161A20] border-[#323844] text-[#F3F4F6]'
                            : 'border-transparent'
                        )}
                      >
                        <code>{chunk}</code>
                      </pre>
                    );
                  })}
                </div>
              )}

              {activeTab === 'arch' && (
                <div className="divide-y divide-[#22262E] border border-[#22262E] rounded-[4px] bg-[#111418]">
                  {[
                    {
                      title: '01 // FRONTEND SHELL',
                      tech: 'React 18 · Vite · Tailwind CSS · React Router',
                      detail: 'Landing playground, Intake Socratic workspace, Gap Radar, Deliverable Forge.',
                    },
                    {
                      title: '02 // EXTRACTION API',
                      tech: 'Node.js Express · Helmet · Rate Limiter',
                      detail: 'POST /api/analyze, POST/GET /api/drafts, GET /api/health.',
                    },
                    {
                      title: '03 // FAILOVER CHAIN',
                      tech: 'Groq -> Gemini -> Deterministic Rules',
                      detail: 'Structured JSON extraction with automatic provider failover.',
                    },
                    {
                      title: '04 // QUOTE VERIFIER',
                      tech: 'Offset Mapping & Lexicon Guards',
                      detail: 'Verifies every extracted quote against source offsets before UI render.',
                    },
                  ].map((node) => (
                    <div key={node.title} className="p-4 space-y-1">
                      <div className="section-header">{node.title}</div>
                      <div className="font-mono text-xs text-[#F3F4F6]">{node.tech}</div>
                      <p className="text-xs text-[#9CA3AF]">{node.detail}</p>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'tasks' && (
                <div className="space-y-4">
                  {milestones.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-[4px] border border-[#22262E] bg-[#111418]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#22262E] px-4 py-2.5">
                        <div className="text-xs font-semibold text-[#F3F4F6]">{m.title}</div>
                        <span className="font-mono text-[11px] text-[#6B7280]">{m.window}</span>
                      </div>
                      <div className="divide-y divide-[#22262E]">
                        {m.tasks.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => toggleMilestoneTask(m.id, t.id)}
                            className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-xs transition-colors hover:bg-[#161A20]"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              {t.done ? (
                                <CheckSquare className="h-4 w-4 shrink-0 text-[#F97316]" />
                              ) : (
                                <Square className="h-4 w-4 shrink-0 text-[#6B7280]" />
                              )}
                              <span className={cn(t.done ? 'line-through text-[#6B7280]' : 'text-[#F3F4F6]')}>
                                {t.title}
                              </span>
                            </span>
                            <span className="shrink-0 font-mono text-[11px] text-[#6B7280]">{t.owner}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'sow' && (
                <div className="divide-y divide-[#22262E] border border-[#22262E] rounded-[4px] bg-[#111418]">
                  {milestones.map((m, idx) => {
                    const doneCount = m.tasks.filter((t) => t.done).length;
                    const pct = Math.round((doneCount / Math.max(1, m.tasks.length)) * 100);
                    const leftPct = Math.min(60, idx * 18);
                    const barWidth = Math.min(100 - leftPct, Math.max(18, Math.round(pct * 0.45)));
                    return (
                      <div key={m.id} className="p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-semibold text-[#F3F4F6]">{m.title}</div>
                          <span className="font-mono text-[11px] text-[#6B7280]">{m.window}</span>
                        </div>
                        <div className="relative h-1.5 w-full rounded-[2px] bg-[#22262E] overflow-hidden">
                          <div
                            className="absolute top-0 bottom-0 rounded-[2px] bg-[#F97316] transition-[left,width] duration-200 ease-out"
                            style={{ left: `${leftPct}%`, width: `${barWidth}%` }}
                          />
                        </div>
                        <div className="flex justify-between font-mono text-[11px] text-[#6B7280]">
                          <span>
                            {doneCount} / {m.tasks.length} TASKS READY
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
            <CardHeader>
              <CardTitle>03 // EXPORT &amp; SYNC</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-start whitespace-normal text-left py-2 px-3"
                onClick={() => setExportOpen(true)}
              >
                <GitBranch className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                <span>Sync to GitHub Issues</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-start whitespace-normal text-left py-2 px-3"
                onClick={exportLinearMarkdown}
              >
                <Layers className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                <span>Export to Linear</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-start whitespace-normal text-left py-2 px-3"
                onClick={downloadMarkdown}
              >
                <FileText className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                <span>Download PRD (Markdown)</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-start whitespace-normal text-left py-2 px-3"
                onClick={() => window.print()}
              >
                <Printer className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                <span>Print / PDF Report</span>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>04 // EXPORT SUMMARY</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 font-mono text-xs text-[#9CA3AF]">
              <div>
                <div className="text-[11px] text-[#6B7280]">TARGET</div>
                <div className="mt-0.5 text-[#F3F4F6] break-all">{activeProject.repo}</div>
              </div>
              <div>
                <div className="text-[11px] text-[#6B7280]">PAYLOAD</div>
                <div className="mt-0.5 text-[#F3F4F6]">
                  {totalTasks} TASKS / {milestones.length} MILESTONES ({completedTasks} DONE)
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#6B7280]">STATUS</div>
                <div className="mt-0.5 text-[#F3F4F6]">READY TO PUSH</div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
