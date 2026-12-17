import { useRef, useState } from 'react';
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
    clearWorkspace,
    notify,
  } = useScope();

  const [draftInputs, setDraftInputs] = useState({});
  const [selectedSample, setSelectedSample] = useState(EXAMPLES[0]);
  const [showHighlights, setShowHighlights] = useState(false);
  const [copiedQuestions, setCopiedQuestions] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const briefInputRef = useRef(null);

  const segments =
    analysisResult?.source && analysisResult?.items
      ? buildSegments(analysisResult.source, analysisResult.items)
      : null;

  const confirmedItems = (analysisResult?.items || []).filter((i) => i.status === 'confirmed');
  const unclearItems = (analysisResult?.items || []).filter((i) => i.status === 'unclear');
  const missingItems = gaps.filter((g) => g.status !== 'resolved' && g.baselineStatus === 'missing');
  const briefSections = analysisResult?.brief?.sections || [];

  const isLockedAfterAnalyze = Boolean(analysisResult) && showHighlights;

  const handleAnalyzeClick = async () => {
    if (analyzing || !brief.trim() || isLockedAfterAnalyze) return;
    const res = await runLiveAnalysis(brief);
    if (res) setShowHighlights(true);
  };

  const handleReset = () => {
    clearWorkspace();
    setDraftInputs({});
    setShowHighlights(false);
    setTimeout(() => briefInputRef.current?.focus(), 0);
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

  const summarySentence = `${confirmedItems.length} ${
    confirmedItems.length === 1 ? 'detail is' : 'details are'
  } clear, ${unclearItems.length} ${unclearItems.length === 1 ? 'is' : 'are'} vague, and ${
    missingItems.length
  } ${missingItems.length === 1 ? "hasn't" : "haven't"} been mentioned yet.`;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#F3EFE8] break-words">
            {requestTitle}
          </h1>
          <p className="mt-1 text-sm text-[#A39E96]">
            {analysisResult ? summarySentence : 'Paste a client message to see what is clear, vague, and missing.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={analyzing || !brief.trim() || isLockedAfterAnalyze}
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
                <FileText className="h-4 w-4 text-[#757068]" />
                <span>Original client message</span>
              </CardTitle>

              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#A39E96]">
                <span className="text-[#757068] mr-1">Samples:</span>
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex.name}
                    type="button"
                    onClick={() => {
                      setSelectedSample(ex);
                      setBrief('');
                      setShowHighlights(false);
                      briefInputRef.current?.focus();
                    }}
                    className={cn(
                      'rounded-[6px] px-2 py-0.5 transition-colors',
                      selectedSample.name === ex.name
                        ? 'bg-[#1C1C1C] text-[#F3EFE8]'
                        : 'hover:bg-[#1C1C1C] hover:text-[#F3EFE8]'
                    )}
                  >
                    {ex.name}
                  </button>
                ))}
                {segments && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = !showHighlights;
                      setShowHighlights(next);
                      if (!next) setTimeout(() => briefInputRef.current?.focus(), 0);
                    }}
                    className="inline-flex items-center gap-1 rounded-[6px] border border-[#2B2B2B] bg-[#1C1C1C] px-2.5 py-0.5 text-[#F07030] hover:border-[#3D3D3D] ml-1"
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
                    className="whitespace-pre-wrap break-words rounded-[10px] border border-[#2B2B2B] bg-[#1C1C1C] p-4 font-serif text-[17px] leading-[1.85] text-[#F3EFE8]"
                  >
                    {segments.map((s, i) =>
                      s.item ? (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setActiveHighlightId(s.item.id)}
                          title={
                            s.item.status === 'confirmed'
                              ? `Stated clearly: ${s.item.label}`
                              : `Vague: ${s.item.reason ?? 'Needs a clear detail'}`
                          }
                          className={cn(
                            'mark',
                            s.item.status === 'confirmed' ? 'mark-clear' : 'mark-vague',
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
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A39E96]">
                    <span>
                      <span className="mark-clear">Underlined</span> = stated clearly ·{' '}
                      <span className="mark-vague">Orange</span> = vague wording
                    </span>
                    <span className="text-[#757068]">Click any highlighted phrase to inspect it</span>
                  </div>
                </div>
              ) : (
                <>
                  <label htmlFor="intake-brief" className="sr-only">
                    Project Brief
                  </label>
                  <textarea
                    ref={briefInputRef}
                    id="intake-brief"
                    value={brief}
                    onChange={(e) => setBrief(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Tab' && !e.shiftKey && !brief.trim()) {
                        e.preventDefault();
                        setBrief(selectedSample.text);
                        setRequestTitle(
                          selectedSample.name === 'One-liner' ? INITIAL_TITLE : selectedSample.name
                        );
                        return;
                      }
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleAnalyzeClick();
                      }
                    }}
                    rows={4}
                    maxLength={5000}
                    placeholder={selectedSample.text}
                    className="w-full resize-none rounded-[10px] border border-[#2B2B2B] bg-[#1C1C1C] p-4 font-serif text-[16px] leading-[1.75] text-[#F3EFE8] placeholder:text-[#757068] focus:border-[#F07030] focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#757068]">
                    <span>
                      English and Hinglish both work.
                      {!brief.trim() ? (
                        <span className="text-[#A39E96]"> · Press Tab to fill sample</span>
                      ) : (
                        <span className="text-[#A39E96]"> · Press Enter to analyse</span>
                      )}
                    </span>
                    <span>{brief.length} / 5,000 characters</span>
                  </div>
                </>
              )}

              {analyzeError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-[8px] border border-[#2B2B2B] border-l-2 border-l-[#FF6A1A] bg-[#1C1C1C] px-3.5 py-2.5 text-xs text-[#F3EFE8]"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#FF6A1A]" />
                  <span>{analyzeError}</span>
                </div>
              )}

              {analyzing && slowAnalyze && (
                <p className="text-xs text-[#A39E96]">
                  Still reading your message — waking up the analyzer...
                </p>
              )}
            </CardContent>
          </Card>

          {/* 3-Column Findings & Questions (hidden until a request is analysed) */}
          {analysisResult && (
            <>
              {/* 3-Column Findings */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* Stated clearly */}
            <div className="workspace-glass min-w-0 rounded-[14px] border border-white/[0.08] p-4 flex flex-col justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#F3EFE8]">
                  <span>Stated clearly</span>
                  <span className="font-normal normal-case text-[#757068]">
                    {confirmedItems.length} {confirmedItems.length === 1 ? 'item' : 'items'}
                  </span>
                </div>
                <ul className="mt-2.5 space-y-1.5">
                  {confirmedItems.length === 0 ? (
                    <li className="text-xs text-[#757068]">No clear details spotted yet.</li>
                  ) : (
                    confirmedItems.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setShowHighlights(true);
                            setActiveHighlightId(item.id);
                          }}
                          className="w-full text-left text-sm font-medium text-[#F3EFE8] hover:text-[#FF6A1A] transition-colors break-words"
                        >
                          {item.label}
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              </div>
              <div className="text-[11px] text-[#757068] leading-snug border-t border-[#2B2B2B] pt-2.5 break-words">
                {confirmedItems[0]?.quote
                  ? `Source: “${confirmedItems[0].quote}”`
                  : 'No confirmed quotes yet'}
              </div>
            </div>

            {/* Vague wording */}
            <div className="workspace-glass min-w-0 rounded-[14px] border border-white/[0.08] border-l-2 border-l-[#F07030] p-4 flex flex-col justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#FF6A1A]">
                  <span>Vague wording</span>
                  <span className="font-normal normal-case text-[#757068]">
                    {unclearItems.length} {unclearItems.length === 1 ? 'item' : 'items'}
                  </span>
                </div>
                <ul className="mt-2.5 space-y-1.5">
                  {unclearItems.length === 0 ? (
                    <li className="text-xs text-[#757068]">No vague wording detected.</li>
                  ) : (
                    unclearItems.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setShowHighlights(true);
                            setActiveHighlightId(item.id);
                          }}
                          className="w-full text-left text-sm font-medium text-[#F3EFE8] hover:text-[#FF6A1A] transition-colors break-words"
                        >
                          “{item.quote}”
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              </div>
              <div className="text-[11px] text-[#757068] leading-snug border-t border-[#2B2B2B] pt-2.5 break-words">
                {unclearItems[0]?.reason || 'No ambiguous phrases found'}
              </div>
            </div>

            {/* Not mentioned */}
            <div className="workspace-glass min-w-0 rounded-[14px] border border-white/[0.08] border-l-2 border-l-[#F07030] p-4 flex flex-col justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#A39E96]">
                  <span>Not mentioned</span>
                  <span className="font-normal normal-case text-[#757068]">
                    {missingItems.length} {missingItems.length === 1 ? 'area' : 'areas'}
                  </span>
                </div>
                <ul className="mt-2.5 space-y-1.5">
                  {missingItems.length === 0 ? (
                    <li className="text-xs text-[#757068]">
                      {metrics.allBaselineCovered
                        ? 'All baseline areas covered.'
                        : 'No unmentioned areas — clarify remaining vague items.'}
                    </li>
                  ) : (
                    missingItems.map((item) => (
                      <li key={item.id} className="text-sm font-medium text-[#F3EFE8] break-words">
                        {item.title}
                      </li>
                    ))
                  )}
                </ul>
              </div>
              <div className="text-[11px] text-[#757068] leading-snug border-t border-[#2B2B2B] pt-2.5 break-words">
                {missingItems.length > 0
                  ? 'Not mentioned in message'
                  : metrics.allBaselineCovered
                    ? 'All baseline areas covered'
                    : 'Some areas still need clarification'}
              </div>
            </div>
          </div>

          {/* Questions to Clarify (Editable + Copy all questions) */}
          <Card>
            <CardHeader className="flex-wrap">
              <CardTitle className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-[#FF6A1A]" />
                <span>Questions to clarify</span>
              </CardTitle>
              <div className="flex items-center gap-3">
                {questions.length > 0 && (
                  <Button variant="secondary" size="xs" onClick={handleCopyAllQuestions}>
                    {copiedQuestions ? (
                      <Check className="h-3 w-3 text-[#FF6A1A]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedQuestions ? 'Copied' : 'Copy all questions'}</span>
                  </Button>
                )}
                <Link to="/questions" className="text-xs font-medium text-[#FF6A1A] hover:underline">
                  View all →
                </Link>
              </div>
            </CardHeader>

            {questions.length === 0 ? (
              <CardContent className="py-8 text-center text-sm text-[#A39E96]">
                {metrics.allBaselineCovered
                  ? 'No open questions — all baseline areas covered.'
                  : 'No open questions generated for this message.'}
              </CardContent>
            ) : (
              <div className="divide-y divide-[#2B2B2B]">
                {questions.map((q, idx) => {
                  const value = draftInputs[q.id] ?? q.draftAnswer ?? q.answer ?? '';
                  const isResolved = q.status === 'resolved';
                  const isFlagged = q.status === 'partial' || q.status === 'unresolved';
                  const statusText = isResolved
                    ? 'Confirmed'
                    : q.status === 'partial'
                      ? 'Partial'
                      : q.status === 'unresolved'
                        ? 'Unresolved'
                        : 'Open';

                  return (
                    <div key={q.id} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-xs font-semibold text-[#FF6A1A] shrink-0">
                            {idx + 1}.
                          </span>
                          <span className="min-w-0 text-sm font-semibold text-[#F3EFE8] break-words">
                            {q.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span
                            className={cn(
                              'text-xs font-medium',
                              isResolved ? 'text-[#F3EFE8]' : 'text-[#FF6A1A]'
                            )}
                          >
                            {statusText}
                          </span>
                          {isResolved && (
                            <button
                              type="button"
                              onClick={() => reopenQuestion(q.id)}
                              className="text-xs text-[#A39E96] hover:text-[#F3EFE8] underline"
                            >
                              Edit answer
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Directly editable question wording */}
                      <div>
                        <label htmlFor={`q-prompt-${q.id}`} className="block text-[11px] text-[#757068] mb-1">
                          Question wording (editable before copying)
                        </label>
                        <AutoTextarea
                          id={`q-prompt-${q.id}`}
                          value={q.prompt}
                          onChange={(e) => updateQuestionPrompt(q.id, e.target.value)}
                          className="rounded-[8px] border border-[#2B2B2B] bg-[#1C1C1C]/70 px-3 py-2 text-sm leading-relaxed text-[#F3EFE8] focus:border-[#FF6A1A] focus:outline-none"
                        />
                      </div>

                      {isResolved ? (
                        <div className="flex items-start gap-2 rounded-[8px] border border-[#2B2B2B] bg-[#1C1C1C] px-3.5 py-2.5 text-sm text-[#F3EFE8]">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FF6A1A] mt-0.5" />
                          <span className="min-w-0 flex-1 break-words">{q.answer}</span>
                        </div>
                      ) : (
                        <div className="space-y-2.5 pt-1">
                          {isFlagged && q.verification?.reason && (
                            <div
                              role="status"
                              className="flex items-start gap-2 rounded-[8px] border border-[#2B2B2B] border-l-2 border-l-[#FF6A1A] bg-[#1C1C1C] px-3.5 py-2.5 text-xs text-[#F3EFE8]"
                            >
                              <AlertTriangle className="h-4 w-4 shrink-0 text-[#FF6A1A] mt-0.5" />
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="font-semibold text-[#FF6A1A]">
                                  {q.status === 'partial'
                                    ? 'Partial answer — still missing details'
                                    : 'Unresolved — not marked confirmed'}
                                </div>
                                <p className="text-[#A39E96] break-words">{q.verification.reason}</p>
                              </div>
                            </div>
                          )}
                          <textarea
                            rows={2}
                            value={value}
                            onChange={(e) =>
                              setDraftInputs((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing) {
                                e.preventDefault();
                                if (value.trim()) {
                                  answerQuestion(q.id, value);
                                }
                              }
                            }}
                            placeholder="Record the client's answer here..."
                            className="w-full resize-none rounded-[8px] border border-[#2B2B2B] focus:border-[#FF6A1A] bg-[#1C1C1C] p-3 text-sm text-[#F3EFE8] placeholder:text-[#757068] focus:outline-none"
                          />
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={!value.trim()}
                            onClick={() => answerQuestion(q.id, value)}
                          >
                            {isFlagged ? 'Re-check answer' : 'Save answer'}
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
            </>
          )}
        </section>

        {/* Right Column: Quiet Baseline Coverage & Editable Brief */}
        {analysisResult && (
        <aside className="w-full xl:flex-[1.1] flex flex-col gap-5 min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>Baseline Coverage</CardTitle>
              <span className="text-xs font-medium text-[#FF6A1A]">
                {metrics.coveredCount} of {metrics.totalBaseline} ({metrics.clarityPct}%)
              </span>
            </CardHeader>
            <CardContent className="space-y-3">
              <Progress value={metrics.clarityPct} />
              <p className="text-xs leading-relaxed text-[#A39E96]">
                {metrics.coveredCount} covered
                {metrics.partialCount > 0 ? ` · ${metrics.partialCount} partial` : ''} ·{' '}
                {metrics.unclearCount} unclear · {metrics.missingCount} missing.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Editable Brief</CardTitle>
              <Button variant="secondary" size="xs" onClick={handleCopyBrief}>
                {copiedBrief ? <Check className="h-3 w-3 text-[#FF6A1A]" /> : <Copy className="h-3 w-3" />}
                <span>{copiedBrief ? 'Copied' : 'Copy brief'}</span>
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {briefSections.map((sec) => {
                const gapMatch = gaps.find((g) => g.key === sec.key);
                const status = gapMatch?.baselineStatus || sec.status;
                const statusLabel =
                  gapMatch?.status === 'resolved' || status === 'covered'
                    ? 'Covered'
                    : status === 'partial'
                      ? 'Partial'
                      : status === 'unclear'
                        ? 'Unclear'
                        : 'Missing';
                return (
                <div key={sec.key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label htmlFor={`brief-${sec.key}`} className="min-w-0 font-medium text-[#A39E96] break-words">
                      {sec.label}
                    </label>
                    <span className="shrink-0 text-[11px] text-[#757068]">
                      {statusLabel}
                    </span>
                  </div>
                  <AutoTextarea
                    id={`brief-${sec.key}`}
                    value={briefValues[sec.key] ?? sec.value ?? ''}
                    onChange={(e) => updateBriefValue(sec.key, e.target.value)}
                    className="rounded-[8px] border border-[#2B2B2B] bg-[#1C1C1C] px-3 py-2 text-xs leading-relaxed text-[#F3EFE8] focus:border-[#FF6A1A] focus:outline-none"
                  />
                </div>
                );
              })}

              <div className="pt-1 flex flex-col gap-2">
                <Link
                  to="/gap-radar"
                  className="inline-flex items-center justify-between rounded-[8px] border border-[#2B2B2B] bg-[#1C1C1C]/60 px-3.5 py-2.5 text-xs font-medium text-[#F3EFE8] hover:border-[#3D3D3D] transition-colors"
                >
                  <span>Check baseline coverage</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#FF6A1A]" />
                </Link>
                <Link
                  to="/deliverables"
                  className="inline-flex items-center justify-between rounded-[8px] border border-[#2B2B2B] bg-[#1C1C1C]/60 px-3.5 py-2.5 text-xs font-medium text-[#F3EFE8] hover:border-[#3D3D3D] transition-colors"
                >
                  <span>Open full brief</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#FF6A1A]" />
                </Link>
              </div>
            </CardContent>
          </Card>
        </aside>
        )}
      </div>
    </div>
  );
}
