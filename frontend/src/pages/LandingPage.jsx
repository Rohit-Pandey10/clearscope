import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useScope } from '../context/ScopeContext.jsx';
import { copyText } from '../lib/export.js';
import {
  analyzeLandingLocally,
  analyzeLandingWithFallback,
  DEFAULT_LANDING_MESSAGE,
} from '../lib/landingAnalyzer.js';
import { DesktopLandingStage } from '../components/landing/DesktopLandingStage.jsx';
import { MobileLandingView } from '../components/landing/MobileLandingView.jsx';
import '../styles/landing.css';

export default function LandingPage() {
  const { serverHealth } = useScope();

  const [text, setText] = useState(DEFAULT_LANDING_MESSAGE);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [apiAnalysis, setApiAnalysis] = useState(null);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const feedbackTimerRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    document.title = 'ClearScope — Every requirement traced to the words that started it.';
    return () => {
      clearTimeout(feedbackTimerRef.current);
      abortRef.current?.abort();
    };
  }, []);

  // Immediate deterministic analysis for 60fps typing & scroll updates
  const localAnalysis = useMemo(
    () => analyzeLandingLocally(text, selectedAnswers),
    [text, selectedAnswers]
  );

  // Use live backend analysis if available for the exact current text, else local deterministic analysis
  const analysis =
    apiAnalysis && apiAnalysis.text === localAnalysis.text
      ? apiAnalysis
      : localAnalysis;

  const runLiveBackendCheck = useCallback(
    async (rawText, answers = selectedAnswers) => {
      if (!serverHealth?.ok) return;
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const res = await analyzeLandingWithFallback(
        rawText,
        answers,
        true,
        ctrl.signal
      );
      if (!ctrl.signal.aborted) {
        setApiAnalysis(res);
      }
    },
    [serverHealth?.ok, selectedAnswers]
  );

  const handleChangeText = useCallback((nextVal) => {
    setText(nextVal);
    setSelectedAnswers({});
    setApiAnalysis(null);
  }, []);

  const handleSelectSample = useCallback(
    (sampleText) => {
      setText(sampleText);
      setSelectedAnswers({});
      setApiAnalysis(null);
      runLiveBackendCheck(sampleText, {});
    },
    [runLiveBackendCheck]
  );

  const handleToggleAnswer = useCallback(
    (questionId, answerLabel) => {
      setSelectedAnswers((prev) => {
        const next = { ...prev };
        if (next[questionId] === answerLabel) {
          delete next[questionId];
        } else {
          next[questionId] = answerLabel;
        }
        return next;
      });
    },
    []
  );

  // Re-sync apiAnalysis if selectedAnswers changes while apiAnalysis is active
  useEffect(() => {
    if (apiAnalysis && serverHealth?.ok) {
      runLiveBackendCheck(text, selectedAnswers);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAnswers]);

  const showFeedback = useCallback((msg) => {
    setFeedbackMsg(msg);
    clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => setFeedbackMsg(''), 2200);
  }, []);

  const handleCopyBrief = useCallback(async () => {
    const ok = await copyText(analysis.markdown);
    showFeedback(ok ? 'Copied to clipboard' : 'Copy failed — please try Download .md');
  }, [analysis.markdown, showFeedback]);

  const handleDownloadMd = useCallback(() => {
    const blob = new Blob([analysis.markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clearscope-project-brief.md';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showFeedback('Downloaded clearscope-project-brief.md');
  }, [analysis.markdown, showFeedback]);

  const handleShareBrief = useCallback(async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'ClearScope Project Brief',
          text: analysis.markdown,
        });
        showFeedback('Shared brief');
        return;
      } catch {
        /* fallback to clipboard */
      }
    }
    const ok = await copyText(analysis.markdown);
    showFeedback(ok ? 'Brief copied to share' : 'Unable to share');
  }, [analysis.markdown, showFeedback]);

  const handleAnalyseTrigger = useCallback(() => {
    runLiveBackendCheck(text, selectedAnswers);
  }, [runLiveBackendCheck, text, selectedAnswers]);

  return (
    <div className="landing-root min-h-dvh bg-surface text-on-surface relative selection:bg-primary selection:text-on-primary">
      <DesktopLandingStage
        text={text}
        analysis={analysis}
        selectedAnswers={selectedAnswers}
        onChangeText={handleChangeText}
        onSelectSample={handleSelectSample}
        onToggleAnswer={handleToggleAnswer}
        onCopyBrief={handleCopyBrief}
        onDownloadMd={handleDownloadMd}
        onShareBrief={handleShareBrief}
        feedbackMsg={feedbackMsg}
        onAnalyseTrigger={handleAnalyseTrigger}
      />
      <MobileLandingView
        text={text}
        analysis={analysis}
        selectedAnswers={selectedAnswers}
        onChangeText={handleChangeText}
        onSelectSample={handleSelectSample}
        onToggleAnswer={handleToggleAnswer}
        onCopyBrief={handleCopyBrief}
        onDownloadMd={handleDownloadMd}
        onShareBrief={handleShareBrief}
        feedbackMsg={feedbackMsg}
        onAnalyseTrigger={handleAnalyseTrigger}
      />
    </div>
  );
}
