import { useState } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  Download,
  FileText,
  Printer,
  Share2,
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
    notify('Downloaded project brief');
  };

  const copySpec = async () => {
    try {
      await navigator.clipboard.writeText(markdownSpec);
      setCopied(true);
      notify('Brief copied to clipboard');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify('Copy failed. Use Download instead.');
    }
  };

  const copyChecklist = async () => {
    const lines = milestones.flatMap((m) =>
      m.tasks.map((t) => `- [${t.done ? 'x' : ' '}] ${m.title}: ${t.title} (${t.owner})`)
    );
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      notify('Action checklist copied');
    } catch {
      notify('Could not copy checklist');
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
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F2F4F7]">
          Project Brief &amp; Action Plan
        </h1>
        <p className="mt-1 text-sm text-[#9AA4B2]">
          A single, agreed-upon summary for <span className="text-[#F2F4F7]">{activeProject.name}</span>.
        </p>
      </div>

      {/* Clean Tabs */}
      <div className="flex items-center gap-6 border-b border-[#222831] overflow-x-auto">
        {[
          { id: 'prd', label: 'Project Brief' },
          { id: 'tasks', label: 'Action Checklist' },
          { id: 'sow', label: 'Timeline' },
          { id: 'arch', label: 'How It Works' },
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
                  ? 'border-[#6EC4B4] text-[#F2F4F7]'
                  : 'border-transparent text-[#9AA4B2] hover:text-[#F2F4F7]'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 3-Column Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Sections + Summary */}
        <div className="xl:col-span-3 space-y-4 min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>Sections</CardTitle>
            </CardHeader>
            <div className="divide-y divide-[#222831]">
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
                        ? 'border-[#6EC4B4] bg-[#6EC4B4]/[0.08] text-[#F2F4F7]'
                        : 'border-transparent text-[#9AA4B2] hover:bg-[#181D24] hover:text-[#F2F4F7]'
                    )}
                  >
                    <div className="text-[11px] text-[#6B7584]">Part {idx + 1}</div>
                    <div className="text-xs font-medium mt-0.5">{sec.label}</div>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>At a Glance</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-[#9AA4B2]">
              <div className="flex justify-between">
                <span>Length</span>
                <span className="text-[#F2F4F7] font-medium">{wordCount} words</span>
              </div>
              <div className="flex justify-between">
                <span>Checklist</span>
                <span className="text-[#F2F4F7] font-medium">
                  {completedTasks} / {totalTasks} done
                </span>
              </div>
              <div className="flex justify-between">
                <span>Updated</span>
                <span className="text-[#F2F4F7] font-medium">{activeProject.updatedAt}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Center: Document Viewer */}
        <div className="xl:col-span-6 min-w-0">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-[#222831] px-4 py-3">
              <span className="truncate text-xs font-medium text-[#9AA4B2]">
                {activeTab === 'prd'
                  ? 'clearscope_project_spec.md'
                  : activeTab === 'tasks'
                    ? 'Action Checklist'
                    : activeTab === 'sow'
                      ? 'Project Timeline'
                      : 'How ClearScope Works'}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={downloadMarkdown}
                  title="Download brief"
                  className="rounded-[6px] border border-[#222831] bg-[#181D24] p-1.5 text-[#9AA4B2] hover:border-[#303844] hover:text-[#F2F4F7]"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={copySpec}
                  title="Copy brief"
                  className="rounded-[6px] border border-[#222831] bg-[#181D24] p-1.5 text-[#9AA4B2] hover:border-[#303844] hover:text-[#F2F4F7]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#34D399]" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 max-h-[480px] xl:max-h-[640px] overflow-y-auto bg-[#181D24]/40">
              {activeTab === 'prd' && (
                <div className="space-y-4 text-sm leading-relaxed text-[#9AA4B2]">
                  {markdownChunks.map((chunk, idx) => {
                    const secId = `sec-${idx}`;
                    const isHeading = idx === 0;
                    const highlighted = activeSection === `sec-${idx}` && !isHeading;
                    return (
                      <pre
                        key={idx}
                        id={`doc-${secId}`}
                        className={cn(
                          'whitespace-pre-wrap break-words rounded-[10px] p-3 transition-colors border font-sans text-xs sm:text-sm leading-relaxed',
                          highlighted
                            ? 'bg-[#181D24] border-[#6EC4B4]/40 text-[#F2F4F7]'
                            : 'border-transparent'
                        )}
                      >
                        {chunk}
                      </pre>
                    );
                  })}
                </div>
              )}

              {activeTab === 'tasks' && (
                <div className="space-y-4">
                  {milestones.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-[10px] border border-[#222831] bg-[#12161B]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#222831] px-4 py-3">
                        <div className="text-xs font-semibold text-[#F2F4F7]">{m.title}</div>
                        <span className="text-xs text-[#6B7584]">{m.window}</span>
                      </div>
                      <div className="divide-y divide-[#222831]">
                        {m.tasks.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => toggleMilestoneTask(m.id, t.id)}
                            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs transition-colors hover:bg-[#181D24]"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              {t.done ? (
                                <CheckSquare className="h-4 w-4 shrink-0 text-[#6EC4B4]" />
                              ) : (
                                <Square className="h-4 w-4 shrink-0 text-[#6B7584]" />
                              )}
                              <span className={cn(t.done ? 'line-through text-[#6B7584]' : 'text-[#F2F4F7]')}>
                                {t.title}
                              </span>
                            </span>
                            <span className="shrink-0 rounded-full bg-[#181D24] px-2 py-0.5 text-[11px] text-[#9AA4B2]">
                              {t.owner}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'sow' && (
                <div className="divide-y divide-[#222831] border border-[#222831] rounded-[10px] bg-[#12161B]">
                  {milestones.map((m, idx) => {
                    const doneCount = m.tasks.filter((t) => t.done).length;
                    const pct = Math.round((doneCount / Math.max(1, m.tasks.length)) * 100);
                    const leftPct = Math.min(56, idx * 20);
                    const barWidth = Math.min(100 - leftPct, Math.max(22, Math.round(pct * 0.45)));
                    return (
                      <div key={m.id} className="p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-semibold text-[#F2F4F7]">{m.title}</div>
                          <span className="text-xs text-[#6B7584]">{m.window}</span>
                        </div>
                        <div className="relative h-2 w-full rounded-full bg-[#1C222A] overflow-hidden">
                          <div
                            className="absolute top-0 bottom-0 rounded-full bg-[#6EC4B4] transition-[left,width] duration-200 ease-out"
                            style={{ left: `${leftPct}%`, width: `${barWidth}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[11px] text-[#6B7584]">
                          <span>
                            {doneCount} of {m.tasks.length} items ready
                          </span>
                          <span>{pct}%</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'arch' && (
                <div className="divide-y divide-[#222831] border border-[#222831] rounded-[10px] bg-[#12161B]">
                  {[
                    {
                      title: '1. Word-for-Word Highlighting',
                      detail: 'Every confirmed item links back to the exact phrase the client wrote.',
                    },
                    {
                      title: '2. Vague Phrase Detection',
                      detail: 'Adjectives like “modern”, “fast”, or “simple” are flagged so nothing is assumed.',
                    },
                    {
                      title: '3. Missing Baseline Check',
                      detail: 'Checks five essentials: scope, timeline, content ownership, sign-off, and budget.',
                    },
                    {
                      title: '4. Decision Brief Export',
                      detail: 'Turns your answers into a clear summary you can share with clients or teammates.',
                    },
                  ].map((node) => (
                    <div key={node.title} className="p-4 space-y-1">
                      <div className="text-sm font-semibold text-[#F2F4F7]">{node.title}</div>
                      <p className="text-xs text-[#9AA4B2] leading-relaxed">{node.detail}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Right: Share & Download */}
        <div className="xl:col-span-3 space-y-4 min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>Share &amp; Download</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Button
                variant="primary"
                size="sm"
                className="w-full justify-start"
                onClick={() => setExportOpen(true)}
              >
                <Share2 className="h-4 w-4 shrink-0" />
                <span>Share Brief</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-start"
                onClick={downloadMarkdown}
              >
                <FileText className="h-4 w-4 shrink-0 text-[#9AA4B2]" />
                <span>Download Brief (.md)</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-start"
                onClick={copyChecklist}
              >
                <Copy className="h-4 w-4 shrink-0 text-[#9AA4B2]" />
                <span>Copy Action Checklist</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={() => window.print()}
              >
                <Printer className="h-4 w-4 shrink-0 text-[#9AA4B2]" />
                <span>Print / Save as PDF</span>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
