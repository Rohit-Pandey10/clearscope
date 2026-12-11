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
import { AutoTextarea } from '../components/ui/AutoTextarea.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { useScope } from '../context/ScopeContext.jsx';
import { SPEC_SECTIONS } from '../data/defaultScope.js';
import { copyText } from '../lib/export.js';
import { cn } from '../lib/utils.js';

export default function DeliverablesPage() {
  const {
    requestTitle,
    setRequestTitle,
    markdownSpec,
    analysisResult,
    briefValues,
    updateBriefValue,
    checklist,
    toggleChecklistItem,
    setExportOpen,
    notify,
  } = useScope();

  const [activeTab, setActiveTab] = useState('prd');
  const [activeSection, setActiveSection] = useState('sec-1');
  const [copied, setCopied] = useState(false);

  const wordCount = markdownSpec.trim().split(/\s+/).filter(Boolean).length;
  const completedTasks = checklist.filter((t) => t.done).length;
  const briefSections = analysisResult?.brief?.sections || [];

  const downloadMarkdown = () => {
    const blob = new Blob([markdownSpec], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clearscope_project_brief.md';
    a.click();
    URL.revokeObjectURL(url);
    notify('Downloaded project brief');
  };

  const copySpec = async () => {
    const ok = await copyText(markdownSpec);
    if (ok) {
      setCopied(true);
      notify('Brief copied to clipboard');
      setTimeout(() => setCopied(false), 1800);
    } else {
      notify('Copy failed. Use Download instead.');
    }
  };

  const copyChecklist = async () => {
    const lines = checklist.map((t) => `- [${t.done ? 'x' : ' '}] ${t.title}`);
    const ok = await copyText(lines.join('\n'));
    notify(ok ? 'Checklist copied' : 'Could not copy checklist');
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
          Project Brief
        </h1>
        <p className="mt-1 text-sm text-[#9AA4B2] break-words">
          Review, edit, and export the brief for <span className="text-[#F2F4F7]">{requestTitle}</span>.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-[#222831] overflow-x-auto">
        {[
          { id: 'prd', label: 'Brief Document' },
          { id: 'edit', label: 'Edit Fields' },
          { id: 'tasks', label: 'Checklist' },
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
                    <div className="text-[11px] text-[#6B7584]">Section {idx + 1}</div>
                    <div className="text-xs font-medium mt-0.5">{sec.label}</div>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-[#9AA4B2]">
              <div className="flex justify-between">
                <span>Length</span>
                <span className="text-[#F2F4F7] font-medium">{wordCount} words</span>
              </div>
              <div className="flex justify-between">
                <span>Checklist</span>
                <span className="text-[#F2F4F7] font-medium">
                  {completedTasks} of {checklist.length} ready
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Center: Document Viewer / Field Editor / Checklist */}
        <div className="xl:col-span-6 min-w-0">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-[#222831] px-4 py-3">
              <span className="truncate text-xs font-medium text-[#9AA4B2]">
                {activeTab === 'prd'
                  ? 'clearscope_project_brief.md'
                  : activeTab === 'edit'
                    ? 'Edit Brief Fields'
                    : 'Checklist'}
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

            <div className="p-4 sm:p-5 max-h-[540px] xl:max-h-[660px] overflow-y-auto bg-[#181D24]/40">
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

              {activeTab === 'edit' && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="edit-request-title" className="text-xs font-medium text-[#9AA4B2]">
                      Brief Title
                    </label>
                    <input
                      id="edit-request-title"
                      type="text"
                      value={requestTitle}
                      onChange={(e) => setRequestTitle(e.target.value)}
                      className="w-full rounded-[8px] border border-[#222831] bg-[#12161B] px-3 py-2 text-sm text-[#F2F4F7] focus:border-[#6EC4B4] focus:outline-none"
                    />
                  </div>
                  {briefSections.map((sec) => (
                    <div key={sec.key} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label htmlFor={`deliv-brief-${sec.key}`} className="min-w-0 font-medium text-[#9AA4B2] break-words">
                          {sec.label}
                        </label>
                        <span className="shrink-0 text-[11px] text-[#6B7584]">
                          {sec.status === 'covered'
                            ? 'Confirmed'
                            : sec.status === 'unclear'
                              ? 'Unclear'
                              : 'Missing'}
                        </span>
                      </div>
                      <AutoTextarea
                        id={`deliv-brief-${sec.key}`}
                        value={briefValues[sec.key] ?? sec.value ?? ''}
                        onChange={(e) => updateBriefValue(sec.key, e.target.value)}
                        className="rounded-[8px] border border-[#222831] bg-[#12161B] px-3 py-2 text-sm leading-relaxed text-[#F2F4F7] focus:border-[#6EC4B4] focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'tasks' && (
                <div className="rounded-[10px] border border-[#222831] bg-[#12161B] divide-y divide-[#222831]">
                  {checklist.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleChecklistItem(t.id)}
                      className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left text-xs transition-colors hover:bg-[#181D24]"
                    >
                      <span className="flex items-start gap-2.5 min-w-0 flex-1">
                        {t.done ? (
                          <CheckSquare className="h-4 w-4 shrink-0 text-[#6EC4B4] mt-0.5" />
                        ) : (
                          <Square className="h-4 w-4 shrink-0 text-[#6B7584] mt-0.5" />
                        )}
                        <span className={cn('min-w-0 break-words leading-relaxed', t.done ? 'line-through text-[#6B7584]' : 'text-[#F2F4F7]')}>
                          {t.title}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs text-[#6B7584]">{t.kind}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Right: Export Actions */}
        <div className="xl:col-span-3 space-y-4 min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>Export</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Button
                variant="primary"
                size="sm"
                className="w-full justify-start"
                onClick={() => setExportOpen(true)}
              >
                <Share2 className="h-4 w-4 shrink-0" />
                <span>Share or Export</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-start"
                onClick={copySpec}
              >
                <Copy className="h-4 w-4 shrink-0 text-[#9AA4B2]" />
                <span>{copied ? 'Copied Brief' : 'Copy Brief'}</span>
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
                <span>Copy Checklist</span>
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
