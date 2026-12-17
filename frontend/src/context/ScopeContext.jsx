import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  analyze as apiAnalyze,
  deleteCloudWorkspace,
  getCloudWorkspace,
  health as apiHealth,
  loadDraft,
  saveCloudWorkspace,
  saveDraft,
} from '../api.js';
import { useAuth } from './AuthContext.jsx';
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

function normalizeChecklistItems(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((c, idx) => ({
      id: c?.id || `task-${idx + 1}`,
      text: String(c?.text ?? c?.title ?? '').trim(),
      done: Boolean(c?.done),
      kind: c?.kind || (c?.done ? 'Confirmed' : 'Needs answer'),
    }))
    .filter((c) => c.text.length > 0);
}

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.analysisResult || !Array.isArray(parsed.analysisResult.baseline)) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return {
      ...parsed,
      checklist: normalizeChecklistItems(parsed.checklist),
    };
  } catch {
    return null;
  }
}

function clearAllStoredWorkspaceState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith('clearscope_workspace')) {
        localStorage.removeItem(k);
      }
    }
  } catch {
    /* ignore storage errors */
  }
}

export function ScopeProvider({ children }) {
  const { authenticated, user, loading: authLoading, hasPermission } = useAuth();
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
  const [cloudSyncStatus, setCloudSyncStatus] = useState('local');
  const [toast, setToast] = useState('');
  const [commandOpen, setCommandOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [activeHighlightId, setActiveHighlightId] = useState(null);

  const toastTimer = useRef(null);
  const prevAuthUserIdRef = useRef(null);
  const cloudHydratedRef = useRef(false);
  const lastSavedCloudJsonRef = useRef('');
  const latestWorkspaceRef = useRef(null);
  latestWorkspaceRef.current = {
    requestTitle,
    brief,
    questions,
    gaps,
    recommendations,
    checklist,
    briefValues,
    analysisResult,
  };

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
          if (payload?.checklist) setChecklist(normalizeChecklistItems(payload.checklist));
          if (payload?.briefValues) setBriefValues(payload.briefValues);
          if (payload?.analysisResult) setAnalysisResult(payload.analysisResult);
          notify('Loaded shared draft');
        })
        .catch((err) => setAnalyzeError(err.message));
    }
  }, [notify]);

  // Handle auth state transitions: hydrate from MongoDB on sign-in, reset to local guest state on sign-out
  useEffect(() => {
    if (authLoading) return undefined;
    const currentUserId = authenticated && user?.id ? user.id : null;
    const prevUserId = prevAuthUserIdRef.current;

    if (currentUserId === prevUserId) return undefined;
    prevAuthUserIdRef.current = currentUserId;

    // Signed out: clear authenticated workspace from memory so private cloud data isn't left on screen
    if (!currentUserId) {
      cloudHydratedRef.current = false;
      lastSavedCloudJsonRef.current = '';
      setCloudSyncStatus('local');
      const localState = loadPersistedState();
      if (localState) {
        setRequestTitle(localState.requestTitle ?? 'New request');
        setBrief(localState.brief ?? '');
        setAnalysisResult(localState.analysisResult ?? null);
        setQuestions(localState.questions ?? []);
        setGaps(localState.gaps ?? []);
        setRecommendations(localState.recommendations ?? []);
        setChecklist(localState.checklist ?? []);
        setBriefValues(localState.briefValues ?? {});
      } else {
        setRequestTitle('New request');
        setBrief('');
        setAnalysisResult(null);
        setQuestions([]);
        setGaps([]);
        setRecommendations([]);
        setChecklist([]);
        setBriefValues({});
      }
      return undefined;
    }

    // Signed in: hydrate workspace from MongoDB (never leak cloud data to localStorage)
    let cancelled = false;
    cloudHydratedRef.current = false;
    setCloudSyncStatus('loading');

    getCloudWorkspace()
      .then(async ({ workspace }) => {
        if (cancelled) return;
        if (workspace && workspace.analysisResult && Array.isArray(workspace.analysisResult.baseline)) {
          const normalizedChecklist = normalizeChecklistItems(workspace.checklist);
          const hydratedPayload = {
            requestTitle: workspace.requestTitle ?? 'New request',
            brief: workspace.brief ?? '',
            questions: workspace.questions ?? [],
            gaps: workspace.gaps ?? [],
            recommendations: workspace.recommendations ?? [],
            checklist: normalizedChecklist,
            briefValues: workspace.briefValues ?? {},
            analysisResult: workspace.analysisResult,
          };
          lastSavedCloudJsonRef.current = JSON.stringify(hydratedPayload);
          clearAllStoredWorkspaceState();
          setRequestTitle(hydratedPayload.requestTitle);
          setBrief(hydratedPayload.brief);
          setQuestions(hydratedPayload.questions);
          setGaps(hydratedPayload.gaps);
          setRecommendations(hydratedPayload.recommendations);
          setChecklist(hydratedPayload.checklist);
          setBriefValues(hydratedPayload.briefValues);
          setAnalysisResult(hydratedPayload.analysisResult);
          cloudHydratedRef.current = true;
          setCloudSyncStatus('synced');
          return;
        }

        // No cloud workspace yet: if the user already analysed something as a guest, migrate it to MongoDB
        const currentLocal = latestWorkspaceRef.current;
        if (currentLocal?.analysisResult && hasPermission('workspace:write')) {
          try {
            await saveCloudWorkspace(currentLocal);
            if (cancelled) return;
            lastSavedCloudJsonRef.current = JSON.stringify(currentLocal);
            clearAllStoredWorkspaceState();
            cloudHydratedRef.current = true;
            setCloudSyncStatus('synced');
            notify('Synced local workspace to your MongoDB account');
            return;
          } catch {
            if (cancelled) return;
            cloudHydratedRef.current = true;
            setCloudSyncStatus('error');
            return;
          }
        }

        cloudHydratedRef.current = true;
        setCloudSyncStatus('synced');
      })
      .catch(() => {
        if (cancelled) return;
        cloudHydratedRef.current = true;
        setCloudSyncStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, authenticated, user?.id, hasPermission, notify]);

  // Persist workspace: browser localStorage for unauthenticated guests, MongoDB for authenticated users
  useEffect(() => {
    const payload = {
      requestTitle,
      brief,
      questions,
      gaps,
      recommendations,
      checklist,
      briefValues,
      analysisResult,
    };

    if (!authenticated) {
      try {
        if (!analysisResult) {
          localStorage.removeItem(STORAGE_KEY);
          return undefined;
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch {
        /* ignore quota errors */
      }
      return undefined;
    }

    // Authenticated mode: never write workspace to localStorage
    if (!cloudHydratedRef.current || !analysisResult || !hasPermission('workspace:write')) {
      return undefined;
    }

    const serialized = JSON.stringify(payload);
    if (serialized === lastSavedCloudJsonRef.current) {
      return undefined;
    }

    setCloudSyncStatus('saving');
    const timer = setTimeout(() => {
      saveCloudWorkspace(payload)
        .then(() => {
          lastSavedCloudJsonRef.current = serialized;
          setCloudSyncStatus('synced');
        })
        .catch(() => {
          setCloudSyncStatus('error');
        });
    }, 1000);

    return () => clearTimeout(timer);
  }, [
    authenticated,
    hasPermission,
    requestTitle,
    brief,
    questions,
    gaps,
    recommendations,
    checklist,
    briefValues,
    analysisResult,
  ]);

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

  // Metrics derived strictly from the analysed result's baseline areas and questions (zero invented numbers)
  const metrics = useMemo(() => {
    if (!analysisResult) {
      return {
        hasResult: false,
        totalBaseline: 0,
        coveredCount: 0,
        partialCount: 0,
        unclearCount: 0,
        missingCount: 0,
        openGapsCount: 0,
        clarityPct: 0,
        allBaselineCovered: false,
        readiness: null,
        totalQuestions: 0,
        resolvedQuestions: 0,
        pendingQuestions: 0,
        radar: {
          scope: 0,
          timeline: 0,
          content: 0,
          acceptance: 0,
          budget: 0,
        },
      };
    }

    const resultBaseline = Array.isArray(analysisResult.baseline) ? analysisResult.baseline : [];
    const totalBaseline = gaps.length || resultBaseline.length;
    const coveredCount = gaps.filter(
      (g) => g.status === 'resolved' || g.baselineStatus === 'covered'
    ).length;
    const partialCount = gaps.filter(
      (g) => g.status !== 'resolved' && g.baselineStatus === 'partial'
    ).length;
    const unclearCount = gaps.filter(
      (g) => g.status !== 'resolved' && g.baselineStatus === 'unclear'
    ).length;
    const missingCount = gaps.filter(
      (g) => g.status !== 'resolved' && g.baselineStatus !== 'unclear' && g.baselineStatus !== 'partial'
    ).length;

    const clarityPct = totalBaseline > 0 ? Math.round((coveredCount / totalBaseline) * 100) : 0;
    const qTotal = questions.length;
    const qResolved = questions.filter((q) => q.status === 'resolved').length;
    const readiness = computeReadiness(gaps);
    const allBaselineCovered =
      resultBaseline.length > 0 &&
      resultBaseline.filter((b) => b.status === 'covered').length === resultBaseline.length;

    const axisValue = (key) => {
      const gap = gaps.find((g) => g.key === key);
      if (!gap) return 0;
      if (gap.status === 'resolved' || gap.baselineStatus === 'covered') return 100;
      if (gap.baselineStatus === 'unclear' || gap.baselineStatus === 'partial') return 50;
      return 0;
    };

    return {
      hasResult: true,
      totalBaseline,
      coveredCount,
      partialCount,
      unclearCount,
      missingCount,
      openGapsCount: partialCount + unclearCount + missingCount,
      clarityPct,
      allBaselineCovered,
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
  }, [analysisResult, gaps, questions]);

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
    () => (analysisResult ? buildFollowUpMessage({ title: requestTitle, questions }) : ''),
    [analysisResult, requestTitle, questions]
  );

  const syncAnalysisBaseline = useCallback((baselineKey, nextStatus, nextValue) => {
    setAnalysisResult((prev) => {
      if (!prev) return prev;
      const nextBaseline = Array.isArray(prev.baseline)
        ? prev.baseline.map((b) => (b.key === baselineKey ? { ...b, status: nextStatus } : b))
        : prev.baseline;
      const nextSections = Array.isArray(prev.brief?.sections)
        ? prev.brief.sections.map((s) =>
            s.key === baselineKey
              ? {
                  ...s,
                  status: nextStatus,
                  ...(nextValue !== undefined ? { value: nextValue } : {}),
                }
              : s
          )
        : prev.brief?.sections;
      return {
        ...prev,
        baseline: nextBaseline,
        brief: prev.brief ? { ...prev.brief, sections: nextSections } : prev.brief,
      };
    });
  }, []);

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
          syncAnalysisBaseline(linkedKey, 'covered', cleaned);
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
          syncAnalysisBaseline(linkedKey, 'unclear', cleaned);
          setRecommendations((prev) =>
            prev.map((r) => (r.gapId === `gap-${linkedKey}` ? { ...r, applied: false } : r))
          );
          setChecklist((prev) =>
            prev.map((t) =>
              t.id === `c-${linkedKey}` ? { ...t, done: false, kind: 'Partial' } : t
            )
          );
        } else {
          // Unresolved / non-answer ("idk", vague wording): never mark covered or overwrite brief
          const targetGap = gaps.find((g) => g.key === linkedKey);
          const revertedStatus =
            targetGap?.originalBaselineStatus && targetGap.originalBaselineStatus !== 'covered'
              ? targetGap.originalBaselineStatus
              : 'missing';
          setGaps((prev) =>
            prev.map((g) =>
              g.key === linkedKey ? { ...g, status: 'open', baselineStatus: revertedStatus } : g
            )
          );
          syncAnalysisBaseline(linkedKey, revertedStatus);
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
    [questions, gaps, syncAnalysisBaseline, notify]
  );

  const reopenQuestion = useCallback(
    (questionId) => {
      const targetQuestion = questions.find((q) => q.id === questionId);
      const linkedKey = targetQuestion?.baselineKey ?? null;
      setQuestions((prev) =>
        prev.map((q) => (q.id === questionId ? { ...q, status: 'pending' } : q))
      );
      if (linkedKey) {
        const targetGap = gaps.find((g) => g.key === linkedKey);
        const revertedStatus =
          targetGap?.originalBaselineStatus && targetGap.originalBaselineStatus !== 'covered'
            ? targetGap.originalBaselineStatus
            : 'missing';
        setGaps((prev) =>
          prev.map((g) =>
            g.key === linkedKey ? { ...g, status: 'open', baselineStatus: revertedStatus } : g
          )
        );
        syncAnalysisBaseline(linkedKey, revertedStatus);
        setRecommendations((prev) =>
          prev.map((r) => (r.gapId === `gap-${linkedKey}` ? { ...r, applied: false } : r))
        );
        setChecklist((prev) =>
          prev.map((t) =>
            t.id === `c-${linkedKey}` ? { ...t, done: false, kind: 'Needs answer' } : t
          )
        );
      }
    },
    [questions, gaps, syncAnalysisBaseline]
  );

  const resolveGap = useCallback(
    (gapId) => {
      const targetGap = gaps.find((g) => g.id === gapId);
      setGaps((prev) =>
        prev.map((g) =>
          g.id === gapId ? { ...g, status: 'resolved', baselineStatus: 'covered' } : g
        )
      );
      if (targetGap?.key) {
        syncAnalysisBaseline(targetGap.key, 'covered');
      }
      setRecommendations((prev) =>
        prev.map((r) => (r.gapId === gapId ? { ...r, applied: true } : r))
      );
      notify('Baseline area marked as covered');
    },
    [gaps, syncAnalysisBaseline, notify]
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
    gaps.forEach((g) => {
      if (targetGapIds.has(g.id)) {
        syncAnalysisBaseline(g.key, 'covered');
      }
    });
    notify(`Marked ${unapplied.length} baseline items as covered`);
  }, [recommendations, gaps, syncAnalysisBaseline, notify]);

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
    clearAllStoredWorkspaceState();
    lastSavedCloudJsonRef.current = '';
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
    if (authenticated && hasPermission('workspace:write')) {
      deleteCloudWorkspace()
        .then(() => setCloudSyncStatus('synced'))
        .catch(() => setCloudSyncStatus('error'));
    }
    if (!opts?.silent) notify('Workspace cleared');
  }, [authenticated, hasPermission, notify]);

  const resetDemoState = useCallback(() => {
    clearAllStoredWorkspaceState();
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
    cloudSyncStatus,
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
