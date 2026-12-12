import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useScope } from '../context/ScopeContext.jsx';
import { copyText } from '../lib/export.js';
import {
  analyzeLandingLocally,
  DEFAULT_LANDING_MESSAGE,
  mapApiResultToLanding,
} from '../lib/landingAnalyzer.js';
import { analyze as apiAnalyze } from '../api.js';
import { DesktopLandingStage } from '../components/landing/DesktopLandingStage.jsx';
import { MobileLandingView } from '../components/landing/MobileLandingView.jsx';
import { KineticIntro, shouldPlayIntro } from '../components/KineticIntro.jsx';
import { ParticleWaveBackground } from '../components/ParticleWaveBackground.jsx';
import '../styles/landing.css';

export default function LandingPage() {
  const { serverHealth } = useScope();
  const location = useLocation();

  const prevSearchRef = useRef(location.search);
  const [showIntro, setShowIntro] = useState(() => shouldPlayIntro(location.search));
  const [introRunKey, setIntroRunKey] = useState(0);

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
  }, []);

  useEffect(() => {
    if (prevSearchRef.current === location.search) return;
    prevSearchRef.current = location.search;
    const params = new URLSearchParams(location.search);
    if (params.get('intro') === '1' && shouldPlayIntro(location.search)) {
      setShowIntro(true);
      setIntroRunKey((k) => k + 1);
    }
  }, [location.search]);

  const [text, setText] = useState(DEFAULT_LANDING_MESSAGE);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [rawApiData, setRawApiData] = useState(null);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [heroCopyHidden, setHeroCopyHidden] = useState(false);

  const feedbackTimerRef = useRef(null);
  const abortRef = useRef(null);
  const debounceTimerRef = useRef(null);

  useEffect(() => {
    document.title = 'ClearScope — Every requirement traced to the words that started it.';
    return () => {
      clearTimeout(feedbackTimerRef.current);
      clearTimeout(debounceTimerRef.current);
      abortRef.current?.abort();
    };
  }, []);

  const analysis = useMemo(() => {
    const clean = (text || '').trim() || DEFAULT_LANDING_MESSAGE;
    if (rawApiData && rawApiData.source === clean) {
      return mapApiResultToLanding(clean, rawApiData, selectedAnswers);
    }
    return analyzeLandingLocally(text, selectedAnswers);
  }, [text, rawApiData, selectedAnswers]);

  const runLiveBackendCheck = useCallback(
    async (rawText) => {
      if (!serverHealth?.ok) return;
      const clean = (rawText || '').trim() || DEFAULT_LANDING_MESSAGE;
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const res = await apiAnalyze(clean, ctrl.signal);
        if (!ctrl.signal.aborted && res) {
          setRawApiData(res);
        }
      } catch {
        /* local deterministic fallback stays active */
      }
    },
    [serverHealth?.ok]
  );

  const handleChangeText = useCallback(
    (nextVal) => {
      setText(nextVal);
      setSelectedAnswers({});
      setRawApiData(null);

      clearTimeout(debounceTimerRef.current);
      if (serverHealth?.ok && nextVal.trim()) {
        debounceTimerRef.current = setTimeout(() => {
          runLiveBackendCheck(nextVal);
        }, 450);
      }
    },
    [serverHealth?.ok, runLiveBackendCheck]
  );

  const handleSelectSample = useCallback(
    (sampleText) => {
      clearTimeout(debounceTimerRef.current);
      setText(sampleText);
      setSelectedAnswers({});
      setRawApiData(null);
      runLiveBackendCheck(sampleText);
    },
    [runLiveBackendCheck]
  );

  const handleResetHeroCopy = useCallback(() => {
    setHeroCopyHidden(false);
  }, []);

  const handleSetAnswer = useCallback((questionId, answerValue) => {
    setSelectedAnswers((prev) => {
      const next = { ...prev };
      if (!answerValue) {
        delete next[questionId];
      } else {
        next[questionId] = answerValue;
      }
      return next;
    });
  }, []);

  const handleToggleAnswer = useCallback((questionId, answerLabel) => {
    setSelectedAnswers((prev) => {
      const next = { ...prev };
      if (next[questionId] === answerLabel) {
        delete next[questionId];
      } else {
        next[questionId] = answerLabel;
      }
      return next;
    });
  }, []);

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
    setHeroCopyHidden(true);
    runLiveBackendCheck(text);
  }, [runLiveBackendCheck, text]);

  return (
    <div className="landing-root min-h-dvh bg-surface text-on-surface relative selection:bg-primary selection:text-on-primary">
      {showIntro && (
        <KineticIntro
          key={introRunKey}
          onComplete={handleIntroComplete}
        />
      )}
      <ParticleWaveBackground />
      <DesktopLandingStage
        text={text}
        analysis={analysis}
        selectedAnswers={selectedAnswers}
        heroCopyHidden={heroCopyHidden}
        onResetHeroCopy={handleResetHeroCopy}
        onChangeText={handleChangeText}
        onSelectSample={handleSelectSample}
        onToggleAnswer={handleToggleAnswer}
        onSetAnswer={handleSetAnswer}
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
        heroCopyHidden={heroCopyHidden}
        onResetHeroCopy={handleResetHeroCopy}
        onChangeText={handleChangeText}
        onSelectSample={handleSelectSample}
        onToggleAnswer={handleToggleAnswer}
        onSetAnswer={handleSetAnswer}
        onCopyBrief={handleCopyBrief}
        onDownloadMd={handleDownloadMd}
        onShareBrief={handleShareBrief}
        feedbackMsg={feedbackMsg}
        onAnalyseTrigger={handleAnalyseTrigger}
      />
    </div>
  );
}
