import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  FileText,
  HelpCircle,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { AutoTextarea } from '../components/ui/AutoTextarea.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { Progress } from '../components/ui/Progress.jsx';
import { useScope } from '../context/ScopeContext.jsx';
import { INITIAL_BRIEF, INITIAL_TITLE } from '../data/defaultScope.js';
import { EXAMPLES } from '../examples.js';
import { copyText, questionsText } from '../lib/export.js';
import { buildSegments } from '../lib/segments.js';
import { cn } from '../lib/utils.js';

export default function IntakePage() {
  const {
    requestTitle,
    setRequestTitle,
    brief,
    setBrief,
    questions,
    gaps,
    briefValues,
    metrics,
    markdownSpec,
    analysisResult,
    analyzing,
    slowAnalyze,
    analyzeError,
    activeHighlightId,
    setActiveHighlightId,
    runLiveAnalysis,
    updateBriefValue,
    updateQuestionPrompt,
    answerQuestion,
    reopenQuestion,
    resetDemoState,
    notify,
  } = useScope();

  const [draftInputs, setDraftInputs] = useState({});
  const [showHighlights, setShowHighlights] = useState(false);
  const [copiedQuestions, setCopiedQuestions] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);

  const segments =
    analysisResult?.source && analysisResult?.items
      ? buildSegments(analysisResult.source, analysisResult.items)
      : null;

  const confirmedItems = (analysisResult?.items || []).filter((i) => i.status === 'confirmed');
  const unclearItems = (analysisResult?.items || []).filter((i) => i.status === 'unclear');
  const missingItems = gaps.filter((g) => g.status !== 'resolved' && g.baselineStatus === 'missing');
  const briefSections = analysisResult?.brief?.sections || [];

  const handleAnalyzeClick = async () => {
    const res = await runLiveAnalysis(brief);
    if (res) setShowHighlights(true);
  };

  const handleCopyAllQuestions = async () => {
    const text = questionsText(questions.map((q) => ({ text: q.prompt })));
    const ok = await copyText(text);
    if (ok) {
      setCopiedQuestions(true);
      notify('Copied all questions');
      setTimeout(() => setCopiedQuestions(false), 1800);
    } else {
      notify('Could not copy questions');
    }
  };

  const handleCopyBrief = async () => {
    const ok = await copyText(markdownSpec);
    if (ok) {
      setCopiedBrief(true);
      notify('Brief copied to clipboard');
      setTimeout(() => setCopiedBrief(false), 1800);
    } else {
      notify('Could not copy brief');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#F2F4F7] break-words">
            {requestTitle}
          </h1>
          <p className="mt-1 text-sm text-[#9AA4B2]">
            Paste a client message to see what is confirmed, what is vague, and what to clarify.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={resetDemoState}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset sample
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={analyzing || !brief.trim()}
            onClick={handleAnalyzeClick}
          >
            {analyzing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {analyzing ? 'Analysing...' : 'Analyse request'}
          </Button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="flex flex-col xl:flex-row gap-6 items-start">
        {/* Primary Column */}
        <section className="w-full xl:flex-[2.1] flex flex-col gap-5 min-w-0">
          {/* Original Client Message Card */}
          <Card>
            <CardHeader className="flex-col sm:flex-row sm:items-center">
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#6B7584]" />
                <span>Original client message</span>
              </CardTitle>

              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#9AA4B2]">
                <span className="text-[#6B7584] mr-1">Samples:</span>
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex.name}
                    type="button"
                    onClick={() => {
                      setBrief(ex.text);
                      setRequestTitle(ex.name === 'One-liner' ? INITIAL_TITLE : ex.name);
                      setShowHighlights(false);
                    }}
                    className="rounded-[6px] px-2 py-0.5 hover:bg-[#181D24] hover:text-[#F2F4F7] transition-colors"
                  >
                    {ex.name}
                  </button>
                ))}
                {segments && (
                  <button
                    type="button"
                    onClick={() => setShowHighlights((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-[6px] border border-[#222831] bg-[#181D24] px-2.5 py-0.5 text-[#6EC4B4] hover:border-[#303844] ml-1"
                  >
                    {showHighlights ? <Edit3 className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    <span>{showHighlights ? 'Edit message' : 'Show highlights'}</span>
                  </button>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-3">
              {showHighlights && segments ? (
                <div className="space-y-3">
                  <p
                    data-testid="source-text"
                    className="whitespace-pre-wrap break-words rounded-[10px] border border-[#222831] bg-[#181D24] p-4 text-[15px] leading-[1.7] text-[#F2F4F7]"
                  >
                    {segments.map((s, i) =>
                      s.item ? (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setActiveHighlightId(s.item.id)}
                          title={
                            s.item.status === 'confirmed'
                              ? `Confirmed: ${s.item.label}`
                              : `Unclear: ${s.item.reason ?? 'Needs a clear detail'}`
                          }
                          className={cn(
                            'mark',
                            s.item.status === 'confirmed' ? 'mark-confirmed' : 'mark-unclear',
                            activeHighlightId === s.item.id && 'mark-active'
                          )}
                        >
                          {s.text}
                        </button>
                      ) : (
                        <span key={i}>{s.text}</span>
                      )
                    )}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9AA4B2]">
                    <div className="flex flex-wrap items-center gap-4">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-[#34D399]" />
                        Confirmed detail
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                        Unclear wording
                      </span>
                    </div>
                    <span className="text-[#6B7584]">Click any highlighted phrase to inspect it</span>
                  </div>
                </div>
              ) : (
                <>
                  <label htmlFor="intake-brief" className="sr-only">
                    Project Brief
                  </label>
                  <textarea
                    id="intake-brief"
                    value={brief}
                    onChange={(e) => setBrief(e.target.value)}
                    rows={4}
                    maxLength={5000}
                    placeholder="Paste a client email, chat message, or rough project note..."
                    className="w-full resize-none rounded-[10px] border border-[#222831] bg-[#181D24] p-4 text-[15px] leading-[1.65] text-[#F2F4F7] placeholder:text-[#6B7584] focus:border-[#6EC4B4] focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7584]">
                    <span>Supports English, plain notes, and Hinglish messages.</span>
                    <span>{brief.length} / 5,000 characters</span>
                  </div>
                </>
              )}

              {analyzeError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[8px] border border-[#F87171]/30 bg-[#F87171]/10 px-3.5 py-2.5 text-xs text-[#FECACA]"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#F87171]" />
                  <span>{analyzeError}</span>
                </div>
              )}

              {analyzing && slowAnalyze && (
                <p className="text-xs text-[#9AA4B2]">
                  Still reading your message — waking up the analyzer...
                </p>
              )}
            </CardContent>
          </Card>

          {/* 3-Column Findings */}
          <div className="space-y-2.5">
            <div className="px-0.5 text-xs font-semibold text-[#9AA4B2]">Findings</div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {/* Confirmed */}
              <div className="min-w-0 rounded-[12px] border border-[#222831] bg-[#12161B] p-4 flex flex-col justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#34D399]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                    <span>Confirmed</span>
                    <span className="font-normal normal-case text-[#6B7584]">
                      {confirmedItems.length} {confirmedItems.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                  <ul className="mt-2.5 space-y-1.5">
                    {confirmedItems.length === 0 ? (
                      <li className="text-xs text-[#6B7584]">No confirmed details spotted yet.</li>
                    ) : (
                      confirmedItems.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setShowHighlights(true);
                              setActiveHighlightId(item.id);
                            }}
                            className="w-full text-left text-sm font-medium text-[#F2F4F7] hover:text-[#6EC4B4] transition-colors break-words"
                          >
                            {item.label}
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
                <div className="text-[11px] text-[#6B7584] leading-snug border-t border-[#222831] pt-2.5 break-words">
                  {confirmedItems[0]?.quote
                    ? `Source: “${confirmedItems[0].quote}”`
                    : 'No confirmed quotes yet'}
                </div>
              </div>

              {/* Unclear */}
              <div className="min-w-0 rounded-[12px] border border-[#222831] bg-[#12161B] p-4 flex flex-col justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#F59E0B]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
                    <span>Unclear</span>
                    <span className="font-normal normal-case text-[#6B7584]">
                      {unclearItems.length} {unclearItems.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                  <ul className="mt-2.5 space-y-1.5">
                    {unclearItems.length === 0 ? (
                      <li className="text-xs text-[#6B7584]">No vague wording detected.</li>
                    ) : (
                      unclearItems.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setShowHighlights(true);
                              setActiveHighlightId(item.id);
                            }}
                            className="w-full text-left text-sm font-medium text-[#F2F4F7] hover:text-[#F59E0B] transition-colors break-words"
                          >
                            “{item.quote}”
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
                <div className="text-[11px] text-[#6B7584] leading-snug border-t border-[#222831] pt-2.5 break-words">
                  {unclearItems[0]?.reason || 'No ambiguous phrases found'}
                </div>
              </div>

              {/* Missing */}
              <div className="min-w-0 rounded-[12px] border border-[#222831] bg-[#12161B] p-4 flex flex-col justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#F87171]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#F87171]" />
                    <span>Missing</span>
                    <span className="font-normal normal-case text-[#6B7584]">
                      {missingItems.length} {missingItems.length === 1 ? 'area' : 'areas'}
                    </span>
                  </div>
                  <ul className="mt-2.5 space-y-1.5">
                    {missingItems.length === 0 ? (
                      <li className="text-xs text-[#6B7584]">All 5 baseline areas addressed.</li>
                    ) : (
                      missingItems.map((item) => (
                        <li key={item.id} className="text-sm font-medium text-[#F2F4F7] break-words">
                          {item.title}
                        </li>
                      ))
                    )}
                  </ul>
                </div>
                <div className="text-[11px] text-[#6B7584] leading-snug border-t border-[#222831] pt-2.5 break-words">
                  {missingItems.length > 0 ? 'Not mentioned in message' : 'All baseline areas covered'}
                </div>
              </div>
            </div>
          </div>

          {/* Questions to Clarify (Editable + Copy all questions) */}
          <Card>
            <CardHeader className="flex-wrap">
              <CardTitle className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-[#6EC4B4]" />
                <span>Questions to clarify</span>
              </CardTitle>
              <div className="flex items-center gap-3">
                {questions.length > 0 && (
                  <Button variant="secondary" size="xs" onClick={handleCopyAllQuestions}>
                    {copiedQuestions ? (
                      <Check className="h-3 w-3 text-[#34D399]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedQuestions ? 'Copied' : 'Copy all questions'}</span>
                  </Button>
                )}
                <Link to="/questions" className="text-xs font-medium text-[#6EC4B4] hover:underline">
                  View all →
                </Link>
              </div>
            </CardHeader>

            {questions.length === 0 ? (
              <CardContent className="py-8 text-center text-sm text-[#9AA4B2]">
                No open questions — all 5 baseline areas are covered.
              </CardContent>
            ) : (
              <div className="divide-y divide-[#222831]">
                {questions.map((q) => {
                  const value = draftInputs[q.id] ?? q.draftAnswer ?? q.answer ?? '';
                  const isResolved = q.status === 'resolved';

                  return (
                    <div key={q.id} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0 text-sm font-semibold text-[#F2F4F7] break-words">{q.title}</div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span
                            className={cn(
                              'text-xs font-medium',
                              isResolved ? 'text-[#34D399]' : 'text-[#9AA4B2]'
                            )}
                          >
                            {isResolved ? 'Answered' : 'Open'}
                          </span>
                          {isResolved && (
                            <button
                              type="button"
                              onClick={() => reopenQuestion(q.id)}
                              className="text-xs text-[#9AA4B2] hover:text-[#F2F4F7] underline"
                            >
                              Edit answer
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Directly editable question wording */}
                      <div>
                        <label htmlFor={`q-prompt-${q.id}`} className="block text-[11px] text-[#6B7584] mb-1">
                          Question wording (editable before copying)
                        </label>
                        <AutoTextarea
                          id={`q-prompt-${q.id}`}
                          value={q.prompt}
                          onChange={(e) => updateQuestionPrompt(q.id, e.target.value)}
                          className="rounded-[8px] border border-[#222831] bg-[#181D24]/70 px-3 py-2 text-sm leading-relaxed text-[#F2F4F7] focus:border-[#6EC4B4] focus:outline-none"
                        />
                      </div>

                      {isResolved ? (
                        <div className="flex items-start gap-2 rounded-[8px] border border-[#222831] bg-[#181D24] px-3.5 py-2.5 text-sm text-[#F2F4F7]">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399] mt-0.5" />
                          <span className="min-w-0 flex-1 break-words">{q.answer}</span>
                        </div>
                      ) : (
                        <div className="space-y-2.5 pt-1">
                          <textarea
                            rows={2}
                            value={value}
                            onChange={(e) =>
                              setDraftInputs((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            placeholder="Record the client's answer here..."
                            className="w-full resize-none rounded-[8px] border border-[#2A313C] focus:border-[#6EC4B4] bg-[#181D24] p-3 text-sm text-[#F2F4F7] placeholder:text-[#6B7584] focus:outline-none"
                          />
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={!value.trim()}
                            onClick={() => answerQuestion(q.id, value)}
                          >
                            Save answer
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </section>

        {/* Right Column: Honest Baseline Coverage & Directly Editable Brief */}
        <aside className="w-full xl:flex-[1.1] flex flex-col gap-5 min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>Baseline Coverage</CardTitle>
              <span className="text-xs font-medium text-[#6EC4B4]">
                {metrics.coveredCount} of {metrics.totalBaseline} ({metrics.clarityPct}%)
              </span>
            </CardHeader>
            <CardContent className="space-y-4">
              <Progress value={metrics.clarityPct} />
              <p className="text-xs leading-relaxed text-[#9AA4B2]">
                Derived from the 5 baseline areas: {metrics.coveredCount} covered, {metrics.unclearCount}{' '}
                unclear, {metrics.missingCount} missing.
              </p>
              <div className="border-t border-[#222831] pt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#9AA4B2]">Confirmed quotes</span>
                  <span className="font-medium text-[#F2F4F7]">{confirmedItems.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9AA4B2]">Unclear phrases</span>
                  <span className="font-medium text-[#F2F4F7]">{unclearItems.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9AA4B2]">Open questions</span>
                  <span className="font-medium text-[#F2F4F7]">{metrics.pendingQuestions}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Editable Brief</CardTitle>
              <Button variant="secondary" size="xs" onClick={handleCopyBrief}>
                {copiedBrief ? <Check className="h-3 w-3 text-[#34D399]" /> : <Copy className="h-3 w-3" />}
                <span>{copiedBrief ? 'Copied' : 'Copy brief'}</span>
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {briefSections.map((sec) => (
                <div key={sec.key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label htmlFor={`brief-${sec.key}`} className="min-w-0 font-medium text-[#9AA4B2] break-words">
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
                    id={`brief-${sec.key}`}
                    value={briefValues[sec.key] ?? sec.value ?? ''}
                    onChange={(e) => updateBriefValue(sec.key, e.target.value)}
                    className="rounded-[8px] border border-[#222831] bg-[#181D24] px-3 py-2 text-xs leading-relaxed text-[#F2F4F7] focus:border-[#6EC4B4] focus:outline-none"
                  />
                </div>
              ))}

              <div className="pt-1 flex flex-col gap-2">
                <Link
                  to="/gap-radar"
                  className="inline-flex items-center justify-between rounded-[8px] border border-[#222831] bg-[#181D24]/60 px-3.5 py-2.5 text-xs font-medium text-[#F2F4F7] hover:border-[#303844] transition-colors"
                >
                  <span>Check baseline coverage</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#6EC4B4]" />
                </Link>
                <Link
                  to="/deliverables"
                  className="inline-flex items-center justify-between rounded-[8px] border border-[#222831] bg-[#181D24]/60 px-3.5 py-2.5 text-xs font-medium text-[#F2F4F7] hover:border-[#303844] transition-colors"
                >
                  <span>Open full brief</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#6EC4B4]" />
                </Link>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
