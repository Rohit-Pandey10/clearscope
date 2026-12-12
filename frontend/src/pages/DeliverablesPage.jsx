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
import { EmptyAnalysisState } from '../components/ui/EmptyAnalysisState.jsx';
import { useScope } from '../context/ScopeContext.jsx';
import { SPEC_SECTIONS } from '../data/defaultScope.js';
import { copyText } from '../lib/export.js';
import { cn } from '../lib/utils.js';

export default function DeliverablesPage() {
  const {
    requestTitle,
    setRequestTitle,
    brief,
    gaps,
    markdownSpec,
    followUpMessage,
    metrics,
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
  const [copiedFollowUp, setCopiedFollowUp] = useState(false);

  if (!analysisResult) {
    return (
      <EmptyAnalysisState
        title="Project Brief"
        description="Analyse a client request to generate and edit a structured project brief."
      />
    );
  }

  const originalQuote = String(analysisResult.source || brief || '').trim();
  const wordCount = markdownSpec.trim().split(/\s+/).filter(Boolean).length;
  const completedTasks = checklist.filter((t) => t.done).length;
  const briefSections = analysisResult?.brief?.sections || [];

  const getSectionStatusLabel = (sec) => {
    const gapMatch = gaps.find((g) => g.key === sec.key);
    const baselineMatch = (analysisResult.baseline || []).find((b) => b.key === sec.key);
    const status = gapMatch?.baselineStatus || baselineMatch?.status || sec.status;
    if (gapMatch?.status === 'resolved' || status === 'covered') return 'Covered';
    if (status === 'partial') return 'Partial';
    if (status === 'unclear') return 'Unclear';
    return 'Missing';
  };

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
    const lines = checklist
      .map((t) => ({ ...t, text: String(t?.text ?? t?.title ?? '').trim() }))
      .filter((t) => t.text.length > 0)
      .map((t) => `- [${t.done ? 'x' : ' '}] ${t.text}`);
    const ok = await copyText(lines.join('\n'));
    notify(ok ? 'Checklist copied' : 'Could not copy checklist');
  };

  const copyFollowUp = async () => {
    const ok = await copyText(followUpMessage);
    if (ok) {
      setCopiedFollowUp(true);
      notify('Follow-up message copied');
      setTimeout(() => setCopiedFollowUp(false), 1800);
    } else {
      notify('Could not copy follow-up message');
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F3EFE8]">
            Project Brief
          </h1>
          <p className="mt-1 text-sm text-[#A39E96] break-words">
            Review, edit, and export the brief for <span className="text-[#F3EFE8]">{requestTitle}</span>.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={copyFollowUp}>
          {copiedFollowUp ? <Check className="h-3.5 w-3.5 text-[#FF6A1A]" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copiedFollowUp ? 'Follow-up copied' : 'Copy follow-up message'}</span>
        </Button>
      </div>

      {/* Original Request Quote at the top */}
      {originalQuote && (
        <section
          aria-label="Original request quote"
          className="rounded-[10px] border border-[#2B2B2B] bg-[#131313] px-4 py-3.5 space-y-1.5"
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#FF6A1A]">
            Original Request
          </div>
          <blockquote className="font-serif text-[16px] leading-relaxed text-[#F3EFE8] break-words">
            “{originalQuote}”
          </blockquote>
        </section>
      )}

      {/* Readiness Gate */}
      {metrics.readiness && (
        <div
          className={cn(
            'rounded-[10px] border px-4 py-3 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2',
            metrics.allBaselineCovered
              ? 'border-[#2B2B2B] bg-[#131313] text-[#F3EFE8]'
              : 'border-[#2B2B2B] border-l-2 border-l-[#FF6A1A] bg-[#131313] text-[#F3EFE8]'
          )}
        >
          <span className="font-semibold tracking-wide">
            {metrics.readiness.banner}
          </span>
          <span className="text-xs text-[#A39E96]">
            {metrics.allBaselineCovered
              ? 'All baseline areas covered from client statements.'
              : 'Do not assume unconfirmed items — send the follow-up message first.'}
          </span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-[#2B2B2B] overflow-x-auto">
        {[
          { id: 'prd', label: 'Brief Document' },
          { id: 'followup', label: 'Follow-Up Message' },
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
                  ? 'border-[#FF6A1A] text-[#F3EFE8]'
                  : 'border-transparent text-[#A39E96] hover:text-[#F3EFE8]'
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
            <div className="divide-y divide-[#2B2B2B]">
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
                        ? 'border-[#FF6A1A] bg-[#FF6A1A]/[0.08] text-[#F3EFE8]'
                        : 'border-transparent text-[#A39E96] hover:bg-[#1C1C1C] hover:text-[#F3EFE8]'
                    )}
                  >
                    <div className="text-[11px] text-[#757068]">Section {idx + 1}</div>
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
            <CardContent className="space-y-2 text-xs text-[#A39E96]">
              <div className="flex justify-between">
                <span>Length</span>
                <span className="text-[#F3EFE8] font-medium">{wordCount} words</span>
              </div>
              <div className="flex justify-between">
                <span>Checklist</span>
                <span className="text-[#F3EFE8] font-medium">
                  {completedTasks} of {checklist.length} ready
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Center: Document Viewer / Field Editor / Checklist */}
        <div className="xl:col-span-6 min-w-0">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-[#2B2B2B] px-4 py-3">
              <span className="min-w-0 truncate text-xs font-medium text-[#A39E96]">
                {activeTab === 'prd'
                  ? 'clearscope_project_brief.md'
                  : activeTab === 'followup'
                    ? 'Client Follow-Up Message (WhatsApp / Email / Slack)'
                    : activeTab === 'edit'
                      ? 'Edit Brief Fields'
                      : 'Checklist'}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={downloadMarkdown}
                  title="Download brief"
                  className="rounded-[6px] border border-[#2B2B2B] bg-[#1C1C1C] p-1.5 text-[#A39E96] hover:border-[#3D3D3D] hover:text-[#F3EFE8]"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={copySpec}
                  title="Copy brief"
                  className="rounded-[6px] border border-[#2B2B2B] bg-[#1C1C1C] p-1.5 text-[#A39E96] hover:border-[#3D3D3D] hover:text-[#F3EFE8]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#FF6A1A]" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 max-h-[540px] xl:max-h-[660px] overflow-y-auto bg-[#1C1C1C]/40">
              {activeTab === 'prd' && (
                <div className="space-y-4 text-sm leading-relaxed text-[#A39E96]">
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
                            ? 'bg-[#1C1C1C] border-[#FF6A1A]/50 text-[#F3EFE8]'
                            : 'border-transparent'
                        )}
                      >
                        {chunk}
                      </pre>
                    );
                  })}
                </div>
              )}

              {activeTab === 'followup' && (
                <div className="space-y-4">
                  <p className="text-xs text-[#A39E96]">
                    Pulls only unresolved, partial, or still-open items so you can paste directly to your client without inventing scope.
                  </p>
                  <pre className="whitespace-pre-wrap break-words rounded-[10px] border border-[#2B2B2B] bg-[#131313] p-4 font-sans text-xs sm:text-sm leading-relaxed text-[#F3EFE8]">
                    {followUpMessage}
                  </pre>
                  <Button variant="primary" size="sm" onClick={copyFollowUp}>
                    {copiedFollowUp ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedFollowUp ? 'Copied follow-up' : 'Copy follow-up message'}</span>
                  </Button>
                </div>
              )}

              {activeTab === 'edit' && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="edit-request-title" className="text-xs font-medium text-[#A39E96]">
                      Brief Title
                    </label>
                    <input
                      id="edit-request-title"
                      type="text"
                      value={requestTitle}
                      onChange={(e) => setRequestTitle(e.target.value)}
                      className="w-full rounded-[8px] border border-[#2B2B2B] bg-[#131313] px-3 py-2 text-sm text-[#F3EFE8] focus:border-[#FF6A1A] focus:outline-none"
                    />
                  </div>
                  {briefSections.map((sec) => (
                    <div key={sec.key} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label htmlFor={`deliv-brief-${sec.key}`} className="min-w-0 font-medium text-[#A39E96] break-words">
                          {sec.label}
                        </label>
                        <span className="shrink-0 text-[11px] text-[#757068]">
                          {getSectionStatusLabel(sec)}
                        </span>
                      </div>
                      <AutoTextarea
                        id={`deliv-brief-${sec.key}`}
                        value={briefValues[sec.key] ?? sec.value ?? ''}
                        onChange={(e) => updateBriefValue(sec.key, e.target.value)}
                        className="rounded-[8px] border border-[#2B2B2B] bg-[#131313] px-3 py-2 text-sm leading-relaxed text-[#F3EFE8] focus:border-[#FF6A1A] focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'tasks' && (
                <div className="rounded-[10px] border border-[#2B2B2B] bg-[#131313] divide-y divide-[#2B2B2B]">
                  {checklist.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleChecklistItem(t.id)}
                      className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left text-xs transition-colors hover:bg-[#1C1C1C]"
                    >
                      <span className="flex items-start gap-2.5 min-w-0 flex-1">
                        {t.done ? (
                          <CheckSquare className="h-4 w-4 shrink-0 text-[#FF6A1A] mt-0.5" />
                        ) : (
                          <Square className="h-4 w-4 shrink-0 text-[#757068] mt-0.5" />
                        )}
                        <span className={cn('min-w-0 break-words leading-relaxed', t.done ? 'line-through text-[#757068]' : 'text-[#F3EFE8]')}>
                          {t.text ?? t.title}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs text-[#757068]">{t.kind}</span>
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
                <Copy className="h-4 w-4 shrink-0 text-[#A39E96]" />
                <span>{copied ? 'Copied Brief' : 'Copy Brief'}</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-start"
                onClick={downloadMarkdown}
              >
                <FileText className="h-4 w-4 shrink-0 text-[#A39E96]" />
                <span>Download Brief (.md)</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-start"
                onClick={copyChecklist}
              >
                <Copy className="h-4 w-4 shrink-0 text-[#A39E96]" />
                <span>Copy Checklist</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start"
                onClick={() => window.print()}
              >
                <Printer className="h-4 w-4 shrink-0 text-[#A39E96]" />
                <span>Print / Save as PDF</span>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
