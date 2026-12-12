import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { analyze as apiAnalyze, health as apiHealth, loadDraft, saveDraft } from '../api.js';
import { verifyAnswer } from '../lib/answerCheck.js';
import { buildFollowUpMessage } from '../lib/export.js';
import {
  buildMarkdownSpec,
  computeReadiness,
  deriveTitleFromBrief,
  INITIAL_ANALYSIS_RESULT,
  INITIAL_BRIEF,
  INITIAL_BRIEF_VALUES,
  INITIAL_CHECKLIST,
  INITIAL_GAPS,
  INITIAL_QUESTIONS,
  INITIAL_RECOMMENDATIONS,
  INITIAL_TITLE,
  mapAnalysisToWorkspace,
} from '../data/defaultScope.js';

const STORAGE_KEY = 'clearscope_workspace_v3';

const ScopeContext = createContext(null);

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function ScopeProvider({ children }) {
  const saved = useMemo(() => loadPersistedState(), []);

  const [requestTitle, setRequestTitle] = useState(saved?.requestTitle ?? 'New request');
  const [brief, setBrief] = useState(saved?.brief ?? '');
  const [analysisResult, setAnalysisResult] = useState(saved?.analysisResult ?? null);
  const [questions, setQuestions] = useState(saved?.questions ?? []);
  const [gaps, setGaps] = useState(saved?.gaps ?? []);
  const [recommendations, setRecommendations] = useState(saved?.recommendations ?? []);
  const [checklist, setChecklist] = useState(saved?.checklist ?? []);
  const [briefValues, setBriefValues] = useState(saved?.briefValues ?? {});

  const [analyzing, setAnalyzing] = useState(false);
  const [slowAnalyze, setSlowAnalyze] = useState(false);
  const [analyzeError, setAnalyzeError] = useState('');
  const [serverHealth, setServerHealth] = useState({ ok: false, drafts: false, checked: false });
  const [toast, setToast] = useState('');
  const [commandOpen, setCommandOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [activeHighlightId, setActiveHighlightId] = useState(null);

  const toastTimer = useRef(null);

  const notify = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3000);
  }, []);

  useEffect(() => {
    apiHealth().then((h) =>
      setServerHealth({ ok: Boolean(h.ok), drafts: Boolean(h.drafts), checked: true })
    );
    const params = new URLSearchParams(window.location.search);
    const draftId = params.get('draft');
    if (draftId) {
      loadDraft(draftId)
        .then(({ payload }) => {
          if (payload?.requestTitle) setRequestTitle(payload.requestTitle);
          if (payload?.brief) setBrief(payload.brief);
          if (payload?.questions) setQuestions(payload.questions);
          if (payload?.gaps) setGaps(payload.gaps);
          if (payload?.recommendations) setRecommendations(payload.recommendations);
          if (payload?.checklist) setChecklist(payload.checklist);
          if (payload?.briefValues) setBriefValues(payload.briefValues);
          if (payload?.analysisResult) setAnalysisResult(payload.analysisResult);
          notify('Loaded shared draft');
        })
        .catch((err) => setAnalyzeError(err.message));
    }
  }, [notify]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          requestTitle,
          brief,
          questions,
          gaps,
          recommendations,
          checklist,
          briefValues,
          analysisResult,
        })
      );
    } catch {
      /* ignore quota errors */
    }
  }, [requestTitle, brief, questions, gaps, recommendations, checklist, briefValues, analysisResult]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Metrics derived strictly from the 5 baseline areas and questions (zero invented numbers)
  const metrics = useMemo(() => {
    const totalBaseline = gaps.length || 5;
    const coveredCount = gaps.filter((g) => g.status === 'resolved').length;
    const partialCount = gaps.filter(
      (g) => g.status !== 'resolved' && g.baselineStatus === 'partial'
    ).length;
    const unclearCount = gaps.filter(
      (g) => g.status !== 'resolved' && g.baselineStatus === 'unclear'
    ).length;
    const missingCount = gaps.filter(
      (g) => g.status !== 'resolved' && g.baselineStatus !== 'unclear' && g.baselineStatus !== 'partial'
    ).length;

    const clarityPct = Math.round((coveredCount / Math.max(1, totalBaseline)) * 100);
    const qTotal = questions.length;
    const qResolved = questions.filter((q) => q.status === 'resolved').length;
    const readiness = computeReadiness(gaps);

    const axisValue = (key) => {
      const gap = gaps.find((g) => g.key === key);
      if (!gap) return 0;
      if (gap.status === 'resolved' || gap.baselineStatus === 'covered') return 100;
      if (gap.baselineStatus === 'unclear' || gap.baselineStatus === 'partial') return 50;
      return 0;
    };

    return {
      totalBaseline,
      coveredCount,
      partialCount,
      unclearCount,
      missingCount,
      openGapsCount: partialCount + unclearCount + missingCount,
      clarityPct,
      readiness,
      totalQuestions: qTotal,
      resolvedQuestions: qResolved,
      pendingQuestions: Math.max(0, qTotal - qResolved),
      radar: {
        scope: axisValue('scope'),
        timeline: axisValue('timeline'),
        content: axisValue('content'),
        acceptance: axisValue('acceptance'),
        budget: axisValue('budget'),
      },
    };
  }, [gaps, questions]);

  const markdownSpec = useMemo(
    () =>
      buildMarkdownSpec({
        title: requestTitle,
        brief,
        questions,
        gaps,
        analysisResult,
        briefValues,
        checklist,
      }),
    [requestTitle, brief, questions, gaps, analysisResult, briefValues, checklist]
  );

  const followUpMessage = useMemo(
    () => buildFollowUpMessage({ title: requestTitle, questions }),
    [requestTitle, questions]
  );

  const runLiveAnalysis = useCallback(
    async (customText, customTitle) => {
      const targetText = (customText ?? brief).trim();
      if (!targetText) {
        setAnalyzeError('Paste a client message before running analysis.');
        return null;
      }
      setAnalyzeError('');
      setSlowAnalyze(false);
      setAnalyzing(true);
      const timer = setTimeout(() => setSlowAnalyze(true), 4000);
      try {
        const res = await apiAnalyze(targetText);
        const mapped = mapAnalysisToWorkspace(res);
        setAnalysisResult(res);
        setBrief(res.source);
        setRequestTitle(customTitle || deriveTitleFromBrief(res.source));
        setQuestions(mapped.mappedQuestions);
        setGaps(mapped.mappedGaps);
        setRecommendations(mapped.mappedRecs);
        setChecklist(mapped.checklistTasks);
        setBriefValues(mapped.briefValues);
        setActiveHighlightId(null);
        notify(`Analyzed message (${res.items?.length ?? 0} verified highlights)`);
        return res;
      } catch (err) {
        setAnalyzeError(err.message || 'Cannot reach the ClearScope server.');
        return null;
      } finally {
        clearTimeout(timer);
        setAnalyzing(false);
        setSlowAnalyze(false);
      }
    },
    [brief, notify]
  );

  const updateBriefValue = useCallback((key, value) => {
    setBriefValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  const updateQuestionPrompt = useCallback((questionId, nextPrompt) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === questionId ? { ...q, prompt: nextPrompt } : q))
    );
  }, []);

  const answerQuestion = useCallback(
    (questionId, answerText) => {
      const cleaned = answerText.trim();
      if (!cleaned) return;
      const targetQuestion = questions.find((q) => q.id === questionId);
      const linkedKey = targetQuestion?.baselineKey ?? null;
      const verification = verifyAnswer({ answerText: cleaned, baselineKey: linkedKey });

      setQuestions((prev) =>
        prev.map((q) =>
          q.id === questionId
            ? { ...q, status: verification.status, answer: cleaned, draftAnswer: cleaned, verification }
            : q
        )
      );

      if (linkedKey) {
        if (verification.status === 'resolved') {
          setBriefValues((prev) => ({ ...prev, [linkedKey]: cleaned }));
          setGaps((prev) =>
            prev.map((g) =>
              g.key === linkedKey ? { ...g, status: 'resolved', baselineStatus: 'covered' } : g
            )
          );
          setRecommendations((prev) =>
            prev.map((r) => (r.gapId === `gap-${linkedKey}` ? { ...r, applied: true } : r))
          );
          setChecklist((prev) =>
            prev.map((t) =>
              t.id === `c-${linkedKey}` ? { ...t, done: true, kind: 'Confirmed' } : t
            )
          );
        } else if (verification.status === 'partial') {
          setBriefValues((prev) => ({ ...prev, [linkedKey]: cleaned }));
          setGaps((prev) =>
            prev.map((g) =>
              g.key === linkedKey ? { ...g, status: 'open', baselineStatus: 'partial' } : g
            )
          );
          setRecommendations((prev) =>
            prev.map((r) => (r.gapId === `gap-${linkedKey}` ? { ...r, applied: false } : r))
          );
          setChecklist((prev) =>
            prev.map((t) =>
              t.id === `c-${linkedKey}` ? { ...t, done: false, kind: 'Partial' } : t
            )
          );
        } else {
          // Unresolved / non-answer: refuse to mark covered or overwrite brief with junk
          setGaps((prev) =>
            prev.map((g) =>
              g.key === linkedKey ? { ...g, status: 'open', baselineStatus: 'unclear' } : g
            )
          );
          setRecommendations((prev) =>
            prev.map((r) => (r.gapId === `gap-${linkedKey}` ? { ...r, applied: false } : r))
          );
          setChecklist((prev) =>
            prev.map((t) =>
              t.id === `c-${linkedKey}` ? { ...t, done: false, kind: 'Unresolved' } : t
            )
          );
        }
      }

      if (verification.status === 'resolved') {
        notify('Answer verified & saved to brief');
      } else if (verification.status === 'partial') {
        notify('Saved as Partial — missing details still flagged');
      } else {
        notify('Flagged as Unresolved — non-answer or vague wording detected');
      }
    },
    [questions, notify]
  );

  const reopenQuestion = useCallback((questionId) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === questionId ? { ...q, status: 'pending' } : q))
    );
  }, []);

  const resolveGap = useCallback(
    (gapId) => {
      setGaps((prev) =>
        prev.map((g) =>
          g.id === gapId ? { ...g, status: 'resolved', baselineStatus: 'covered' } : g
        )
      );
      setRecommendations((prev) =>
        prev.map((r) => (r.gapId === gapId ? { ...r, applied: true } : r))
      );
      notify('Baseline area marked as covered');
    },
    [notify]
  );

  const applyRecommendations = useCallback(() => {
    const unapplied = recommendations.filter((r) => !r.applied);
    if (!unapplied.length) {
      notify('All baseline items are already covered');
      return;
    }
    const targetRecIds = new Set(unapplied.map((r) => r.id));
    const targetGapIds = new Set(unapplied.map((r) => r.gapId));

    setRecommendations((prev) =>
      prev.map((r) => (targetRecIds.has(r.id) ? { ...r, applied: true } : r))
    );
    setGaps((prev) =>
      prev.map((g) =>
        targetGapIds.has(g.id) ? { ...g, status: 'resolved', baselineStatus: 'covered' } : g
      )
    );
    notify(`Marked ${unapplied.length} baseline items as covered`);
  }, [recommendations, notify]);

  const toggleChecklistItem = useCallback((taskId) => {
    setChecklist((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t))
    );
  }, []);

  const saveShareableDraft = useCallback(async () => {
    try {
      const { id } = await saveDraft({
        requestTitle,
        brief,
        questions,
        gaps,
        recommendations,
        checklist,
        briefValues,
        analysisResult,
      });
      const url = `${window.location.origin}/intake?draft=${id}`;
      await navigator.clipboard?.writeText(url).catch(() => {});
      notify('Draft saved & share link copied');
      return url;
    } catch (err) {
      notify(err.message || 'Draft saving disabled on server');
      return null;
    }
  }, [
    requestTitle,
    brief,
    questions,
    gaps,
    recommendations,
    checklist,
    briefValues,
    analysisResult,
    notify,
  ]);

  const clearWorkspace = useCallback((opts = {}) => {
    localStorage.removeItem(STORAGE_KEY);
    setRequestTitle('New request');
    setBrief('');
    setAnalysisResult(null);
    setQuestions([]);
    setGaps([]);
    setRecommendations([]);
    setChecklist([]);
    setBriefValues({});
    setAnalyzeError('');
    setActiveHighlightId(null);
    if (!opts?.silent) notify('Workspace cleared');
  }, [notify]);

  const resetDemoState = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setRequestTitle(INITIAL_TITLE);
    setBrief(INITIAL_BRIEF);
    setAnalysisResult(INITIAL_ANALYSIS_RESULT);
    setQuestions(INITIAL_QUESTIONS);
    setGaps(INITIAL_GAPS);
    setRecommendations(INITIAL_RECOMMENDATIONS);
    setChecklist(INITIAL_CHECKLIST);
    setBriefValues(INITIAL_BRIEF_VALUES);
    setAnalyzeError('');
    setActiveHighlightId(null);
    notify('Reset to sample request');
  }, [notify]);

  const activeProject = useMemo(
    () => ({
      name: requestTitle,
      updatedAt: 'Current session',
    }),
    [requestTitle]
  );

  const value = {
    requestTitle,
    setRequestTitle,
    activeProject,
    brief,
    setBrief,
    questions,
    gaps,
    recommendations,
    checklist,
    briefValues,
    analysisResult,
    analyzing,
    slowAnalyze,
    analyzeError,
    setAnalyzeError,
    serverHealth,
    metrics,
    markdownSpec,
    followUpMessage,
    toast,
    notify,
    commandOpen,
    setCommandOpen,
    exportOpen,
    setExportOpen,
    activeHighlightId,
    setActiveHighlightId,
    runLiveAnalysis,
    updateBriefValue,
    updateQuestionPrompt,
    answerQuestion,
    reopenQuestion,
    resolveGap,
    applyRecommendations,
    toggleChecklistItem,
    saveShareableDraft,
    clearWorkspace,
    resetDemoState,
  };

  return <ScopeContext.Provider value={value}>{children}</ScopeContext.Provider>;
}

export function useScope() {
  const ctx = useContext(ScopeContext);
  if (!ctx) throw new Error('useScope must be used within ScopeProvider');
  return ctx;
}
