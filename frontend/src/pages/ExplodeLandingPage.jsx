import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import gsap from 'gsap';
import { useScope } from '../context/ScopeContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useHistoryStore } from '../context/HistoryContext.jsx';
import { analyze as apiAnalyze, getCloudWorkspace, saveCloudWorkspace } from '../api.js';
import { copyText } from '../lib/export.js';
import {
  COLLAPSE_TIME,
  EASE_COLLAPSE,
  EASE_EXPLODE,
  EASE_REASSEMBLE,
  EASE_ZOOM,
  EXPLODE_DEFAULT_MESSAGE,
  EXPLODE_SAMPLES,
  EXPLODE_STATES,
  EXPLODE_TIME,
  isExplodeTransitioning,
  MIN_DESKTOP_HEIGHT,
  MIN_DESKTOP_WIDTH,
  REASSEMBLE_TIME,
  STAGGER_TIME,
  ZOOM_OUT_TIME,
  ZOOM_TIME,
} from '../components/explode/explodeConfig.js';
import { buildExplodedModel, getPartDisplay } from '../components/explode/explodeParts.js';
import { computeExplodedCanvasLayout } from '../components/explode/explodeLayout.js';
import { ExplodeTelemetryAudio } from '../components/explode/explodeAudio.js';
import { ExplodeStageSvg } from '../components/explode/ExplodeStageSvg.jsx';
import { ExplodeHudOverlay } from '../components/explode/ExplodeHudOverlay.jsx';
import { ExplodeFocusPanel } from '../components/explode/ExplodeFocusPanel.jsx';
import { ExplodeBriefCard } from '../components/explode/ExplodeBriefCard.jsx';
import { ExplodeTooltipPortal } from '../components/explode/ExplodeTooltipPortal.jsx';
import { ExplodeCanvasScrollbar } from '../components/explode/ExplodeCanvasScrollbar.jsx';
import { ProjectTypeChips } from '../components/explode/ProjectTypeChips.jsx';
import { PrintableBrief } from '../components/explode/PrintableBrief.jsx';
import { BrandGlyph } from '../components/ui/BrandLogo.jsx';

const ClientReplyModal = lazy(() =>
  import('../components/explode/ClientReplyModal.jsx').then((m) => ({ default: m.ClientReplyModal }))
);
const ReplyProvenanceModal = lazy(() =>
  import('../components/explode/ReplyProvenanceModal.jsx').then((m) => ({ default: m.ReplyProvenanceModal }))
);
const FollowUpComposerModal = lazy(() =>
  import('../components/explode/FollowUpComposerModal.jsx').then((m) => ({ default: m.FollowUpComposerModal }))
);
import {
  applyRescanResult,
  loadIdeaReplyBundle,
  saveIdeaReplyBundle,
  stripReplyContributions,
} from '../lib/rescanLocal.js';
import { KineticIntro, shouldPlayIntro } from '../components/KineticIntro.jsx';
import { ParticleWaveBackground } from '../components/ParticleWaveBackground.jsx';
import { normalizeProjectTypes } from '../lib/slots.js';
import '../styles/explode.css';
import '../styles/print.css';

const EXPLODE_STORAGE_KEY = 'clearscope_explode_v1';
const GUIDE_DISMISSED_KEY = 'clearscope_guide_dismissed_v1';
const MAX_PROMPT_CHARS = 4000;

function readGuideDismissed() {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(GUIDE_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

function normalizePersistedPhase(rawPhase) {
  if (rawPhase === EXPLODE_STATES.BRIEF) return EXPLODE_STATES.BRIEF;
  if (rawPhase === EXPLODE_STATES.EXPLODED || rawPhase === EXPLODE_STATES.FOCUSED) {
    return EXPLODE_STATES.EXPLODED;
  }
  return EXPLODE_STATES.IDLE;
}

function readGuestExplodeState() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(EXPLODE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const text = typeof parsed.text === 'string' && parsed.text.trim() ? parsed.text : EXPLODE_DEFAULT_MESSAGE;
    const rawApiData =
      parsed.rawApiData && typeof parsed.rawApiData === 'object' && parsed.rawApiData.source === text.trim()
        ? parsed.rawApiData
        : null;
    return {
      text,
      rawApiData,
      phase: normalizePersistedPhase(parsed.phase),
      wordAnswers: parsed.wordAnswers && typeof parsed.wordAnswers === 'object' ? parsed.wordAnswers : {},
      baselineAnswers: parsed.baselineAnswers && typeof parsed.baselineAnswers === 'object' ? parsed.baselineAnswers : {},
      selectedTypesOverride: Array.isArray(parsed.selectedTypesOverride) ? parsed.selectedTypesOverride : null,
      customProjectType: typeof parsed.customProjectType === 'string' ? parsed.customProjectType : '',
      citations: parsed.citations && typeof parsed.citations === 'object' ? parsed.citations : {},
      replies: Array.isArray(parsed.replies) ? parsed.replies : [],
      clarityDiff: parsed.clarityDiff && typeof parsed.clarityDiff === 'object' ? parsed.clarityDiff : null,
    };
  } catch {
    return null;
  }
}

function writeGuestExplodeState(payload) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EXPLODE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    /* ignore storage quota errors */
  }
}

export default function ExplodeLandingPage() {
  const { serverHealth } = useScope();
  const { authenticated, user, loading: authLoading } = useAuth();
  const { ideas, recordIdeaFromExplode, recordExplodeAnswer } = useHistoryStore();
  const location = useLocation();
  const mobileAuthLabel = authenticated && user
    ? (user.name || user.email || 'Account').split(' ')[0]
    : 'Sign in';

  // First-visit GSAP kinetic intro (replays on ?intro=1)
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

  // Viewport & reduced-motion tracking
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));
  const [reducedMotion, setReducedMotion] = useState(false);

  // Prompt & dynamic analysis answers
  const initialGuest = useMemo(() => readGuestExplodeState(), []);
  const [text, setText] = useState(() => initialGuest?.text ?? EXPLODE_DEFAULT_MESSAGE);
  const [rawApiData, setRawApiData] = useState(() => initialGuest?.rawApiData ?? null);
  const [wordAnswers, setWordAnswers] = useState(() => initialGuest?.wordAnswers ?? {});
  const [baselineAnswers, setBaselineAnswers] = useState(() => initialGuest?.baselineAnswers ?? {});
  const [citations, setCitations] = useState(() => initialGuest?.citations ?? {});
  const [replies, setReplies] = useState(() => initialGuest?.replies ?? []);
  const [clarityDiff, setClarityDiff] = useState(() => initialGuest?.clarityDiff ?? null);
  const [replyModalOpen, setReplyModalOpen] = useState(false);
  const [followUpModalOpen, setFollowUpModalOpen] = useState(false);
  const [editingReply, setEditingReply] = useState(null);
  const [activeCitation, setActiveCitation] = useState(null);
  // Keep selectedTypesOverride unset on the landing page so Analyse always auto-detects project types
  const [selectedTypesOverride, setSelectedTypesOverride] = useState(null);
  const [customProjectType, setCustomProjectType] = useState(() => initialGuest?.customProjectType ?? '');
  const [isSuggestingCustom, setIsSuggestingCustom] = useState(false);
  const [rateLimitSeconds, setRateLimitSeconds] = useState(0);
  const [apiErrorMsg, setApiErrorMsg] = useState('');
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [transitionCurtain, setTransitionCurtain] = useState({
    active: false,
    ready: false,
    runKey: 0,
  });

  // Server-side AI-assisted project-type detection (no client keyword scorer)
  const trimmedText = text.trim();
  const apiMatchesCurrentText = Boolean(rawApiData && rawApiData.source === trimmedText);
  const detectedTypes = useMemo(
    () =>
      apiMatchesCurrentText && Array.isArray(rawApiData?.detectedTypes)
        ? normalizeProjectTypes(rawApiData.detectedTypes)
        : [],
    [apiMatchesCurrentText, rawApiData]
  );
  const detectionConfidence = useMemo(() => {
    if (!apiMatchesCurrentText) return 'none';
    if (rawApiData?.projectTypeDetection?.confidence) return rawApiData.projectTypeDetection.confidence;
    return detectedTypes.length > 0 ? 'medium' : 'none';
  }, [apiMatchesCurrentText, rawApiData, detectedTypes.length]);
  const effectiveSelectedTypes = useMemo(
    () => (Array.isArray(selectedTypesOverride) ? selectedTypesOverride : detectedTypes),
    [selectedTypesOverride, detectedTypes]
  );
  const isTypeOverridden = useMemo(() => {
    if (!Array.isArray(selectedTypesOverride)) return false;
    if (selectedTypesOverride.length !== detectedTypes.length) return true;
    return !selectedTypesOverride.every((t) => detectedTypes.includes(t));
  }, [selectedTypesOverride, detectedTypes]);

  const rateLimitActive = rateLimitSeconds > 0;
  const alertMessage = rateLimitActive
    ? `Too many requests. Please try again in ${rateLimitSeconds} ${rateLimitSeconds === 1 ? 'second' : 'seconds'}.`
    : apiErrorMsg;

  // Tick down rate-limit cooldown every second until Analyze can be re-enabled
  useEffect(() => {
    if (rateLimitSeconds <= 0) return undefined;
    const id = setInterval(() => {
      setRateLimitSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [rateLimitActive]);

  // State machine
  const [phase, setPhase] = useState(() => initialGuest?.phase ?? EXPLODE_STATES.IDLE);
  const [guideDismissed, setGuideDismissed] = useState(() => readGuideDismissed());
  const [hoveredPartId, setHoveredPartId] = useState(null);
  const [mobileTooltipPartId, setMobileTooltipPartId] = useState(null);
  const [focusedPartId, setFocusedPartId] = useState(null);
  const [drawTrigger, setDrawTrigger] = useState(0);
  const [soundOn, setSoundOn] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [scrollX, setScrollX] = useState(0);
  const [isDraggingCanvas, setIsDraggingCanvas] = useState(false);

  const handleDismissGuide = useCallback(() => {
    setGuideDismissed(true);
    try {
      window.localStorage.setItem(GUIDE_DISMISSED_KEY, '1');
    } catch {
      /* ignore */
    }
  }, []);
  const stageRef = useRef(null);
  const partOuterRefs = useRef(new Map());
  const partDriftRefs = useRef(new Map());
  const mobilePartRefs = useRef(new Map());
  const hoverLeaveTimerRef = useRef(null);
  const promptInputRef = useRef(null);
  const activeTlRef = useRef(null);
  const audioRef = useRef(null);
  const abortRef = useRef(null);
  const feedbackTimerRef = useRef(null);
  const saveTimerRef = useRef(null);
  const hydratedForRef = useRef(null);
  const hasEditedRef = useRef(false);
  const activeHistoryIdRef = useRef(null);
  const phaseRef = useRef(phase);
  const hoveredIdRef = useRef(hoveredPartId);
  const scrollXRef = useRef(scrollX);
  const suppressPartClickRef = useRef(false);
  const analyseRunIdRef = useRef(0);
  const analysePendingRef = useRef(false);
  const curtainCoveredResolverRef = useRef(null);
  const transitionCurtainActiveRef = useRef(transitionCurtain.active);

  phaseRef.current = phase;
  hoveredIdRef.current = hoveredPartId;
  scrollXRef.current = scrollX;
  transitionCurtainActiveRef.current = transitionCurtain.active;

  const isDesktopWide = viewport.w >= MIN_DESKTOP_WIDTH && viewport.h >= MIN_DESKTOP_HEIGHT;
  const isTransitioning = isExplodeTransitioning(phase);
  const anyModalOrIntroOpen =
    showIntro || transitionCurtain.active || replyModalOpen || followUpModalOpen || Boolean(activeCitation);

  // Dynamic exploded parts model (reuses existing ClearScope analyzer + Hinglish rules + adaptive project-type & custom LLM slots)
  const model = useMemo(
    () =>
      buildExplodedModel({
        rawText: text,
        rawApiData,
        wordAnswers,
        baselineAnswers,
        selectedTypes: effectiveSelectedTypes,
        customProjectType,
        citations,
        replies,
        clarityDiff,
      }),
    [text, rawApiData, wordAnswers, baselineAnswers, effectiveSelectedTypes, customProjectType, citations, replies, clarityDiff]
  );

  const allBriefCitations = useMemo(() => {
    const out = [];
    for (const item of model.brief?.baselineStatuses || []) {
      if (item.citation) out.push({ label: item.label, citation: item.citation });
    }
    for (const item of model.brief?.clarifiedAnswers || []) {
      if (item.citation) out.push({ label: item.source, citation: item.citation });
    }
    return out;
  }, [model.brief]);

  // When editing an existing reply, scan against the model WITHOUT that reply's old contributions
  // so updated or removed facts re-evaluate cleanly without stale answers blocking re-matching.
  const modelForReplyModal = useMemo(() => {
    if (!editingReply?.id) return model;
    const stripped = stripReplyContributions({
      replyId: editingReply.id,
      wordAnswers,
      baselineAnswers,
      citations,
    });
    return buildExplodedModel({
      rawText: text,
      rawApiData,
      wordAnswers: stripped.wordAnswers,
      baselineAnswers: stripped.baselineAnswers,
      selectedTypes: effectiveSelectedTypes,
      customProjectType,
      customSlots: Array.isArray(rawApiData?.customSlots) ? rawApiData.customSlots : null,
      citations: stripped.citations,
      replies: replies.filter((r) => r.id !== editingReply.id),
      clarityDiff: null,
    });
  }, [editingReply, model, wordAnswers, baselineAnswers, citations, text, rawApiData, effectiveSelectedTypes, customProjectType, replies]);

  // Deterministic overlap-free layout (expands horizontally when card count grows so cards never shrink/overlap)
  const layoutResult = useMemo(
    () => computeExplodedCanvasLayout(model.parts, viewport.w, viewport.h),
    [model.parts, viewport.w, viewport.h]
  );
  const layoutItems = layoutResult.items;
  const canvasWidth = layoutResult.canvasWidth;
  const maxScrollX = isDesktopWide ? Math.max(0, canvasWidth - viewport.w) : 0;
  const isCanvasScrollable = isDesktopWide && maxScrollX > 0;

  const layoutMap = useMemo(() => {
    const map = new Map();
    for (const item of layoutItems) map.set(item.id, item);
    return map;
  }, [layoutItems]);

  const hoveredPart = useMemo(
    () => model.parts.find((p) => p.id === hoveredPartId) || null,
    [model.parts, hoveredPartId]
  );
  const inspectableParts = useMemo(
    () => (isDesktopWide ? model.parts : [...model.wordParts, ...model.baselineParts]),
    [isDesktopWide, model.parts, model.wordParts, model.baselineParts]
  );
  const mobileTooltipPart = useMemo(
    () => inspectableParts.find((p) => p.id === mobileTooltipPartId) || null,
    [inspectableParts, mobileTooltipPartId]
  );
  const focusedPartIndex = useMemo(
    () => inspectableParts.findIndex((p) => p.id === focusedPartId),
    [inspectableParts, focusedPartId]
  );
  const focusedPart =
    focusedPartIndex >= 0
      ? inspectableParts[focusedPartIndex]
      : model.baselineParts.find((p) => p.id === focusedPartId) || null;

  // Document title & audio lifecycle
  useEffect(() => {
    document.title = 'ClearScope — Turn vague client requests into clear decisions';
    audioRef.current = new ExplodeTelemetryAudio();
    return () => {
      analyseRunIdRef.current += 1;
      curtainCoveredResolverRef.current = null;
      activeTlRef.current?.kill();
      audioRef.current?.dispose();
      abortRef.current?.abort();
      clearTimeout(feedbackTimerRef.current);
      clearTimeout(saveTimerRef.current);
      clearTimeout(hoverLeaveTimerRef.current);
    };
  }, []);

  // Desktop hover handlers with 90ms hover-out delay to eliminate edge flicker
  const handleHoverPartEnter = useCallback((partId) => {
    clearTimeout(hoverLeaveTimerRef.current);
    if (phaseRef.current === EXPLODE_STATES.EXPLODED) {
      setHoveredPartId(partId);
    }
  }, []);

  const handleHoverPartLeave = useCallback((partId) => {
    clearTimeout(hoverLeaveTimerRef.current);
    hoverLeaveTimerRef.current = setTimeout(() => {
      setHoveredPartId((cur) => (cur === partId ? null : cur));
    }, 90);
  }, []);

  // Mobile (390px): tap outside closes the open tooltip; leaving EXPLODED or opening any modal/intro clears both tooltip states
  useEffect(() => {
    if (phase !== EXPLODE_STATES.EXPLODED || anyModalOrIntroOpen) {
      clearTimeout(hoverLeaveTimerRef.current);
      setHoveredPartId(null);
      setMobileTooltipPartId(null);
    }
  }, [phase, anyModalOrIntroOpen]);

  useEffect(() => {
    if (isDesktopWide || !mobileTooltipPartId) return undefined;
    const onOutsidePointer = (e) => {
      if (e.target instanceof Element && e.target.closest('[data-explode-part]')) return;
      setMobileTooltipPartId(null);
    };
    document.addEventListener('pointerdown', onOutsidePointer);
    document.addEventListener('click', onOutsidePointer);
    return () => {
      document.removeEventListener('pointerdown', onOutsidePointer);
      document.removeEventListener('click', onOutsidePointer);
    };
  }, [isDesktopWide, mobileTooltipPartId]);

  // Hydrate prompt & answers from MongoDB when signed in, or browser localStorage in guest mode
  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    if (authenticated && user?.id) {
      try {
        window.localStorage.removeItem(EXPLODE_STORAGE_KEY);
      } catch {
        /* ignore */
      }
      if (hydratedForRef.current === user.id) return;
      hydratedForRef.current = user.id;

      getCloudWorkspace()
        .then((res) => {
          if (cancelled) return;
          const ws = res?.workspace;
          if (ws && typeof ws.brief === 'string' && ws.brief.trim()) {
            const restoredSelectedTypes = Array.isArray(ws.selectedTypes)
              ? ws.selectedTypes
              : Array.isArray(ws.briefValues?._explodeSelectedTypesOverride)
                ? ws.briefValues._explodeSelectedTypesOverride
                : null;
            const restoredReplies = Array.isArray(ws.replies) && ws.replies.length > 0
              ? ws.replies
              : Array.isArray(ws.briefValues?._explodeReplies)
                ? ws.briefValues._explodeReplies
                : [];
            const restoredCitations =
              ws.citations && Object.keys(ws.citations).length > 0
                ? ws.citations
                : ws.briefValues?._explodeCitations || {};
            const restoredClarityDiff = ws.clarityDiff || ws.briefValues?._explodeClarityDiff || null;

            setText(ws.brief);
            setRawApiData(ws.analysisResult || null);
            setWordAnswers(ws.briefValues?._explodeWordAnswers || {});
            setBaselineAnswers(ws.briefValues?._explodeBaselineAnswers || {});
            setSelectedTypesOverride(
              phaseRef.current === EXPLODE_STATES.IDLE ? null : restoredSelectedTypes
            );
            setCustomProjectType(
              phaseRef.current === EXPLODE_STATES.IDLE
                ? ''
                : (typeof ws.briefValues?._explodeCustomProjectType === 'string'
                    ? ws.briefValues._explodeCustomProjectType
                    : '')
            );
            setCitations(restoredCitations);
            setReplies(restoredReplies);
            setClarityDiff(restoredClarityDiff);
          }
        })
        .catch(() => {
          /* keep current in-memory state if cloud fetch is temporarily unavailable */
        });
    } else if (hydratedForRef.current !== 'guest') {
      hydratedForRef.current = 'guest';
      const guest = readGuestExplodeState();
      if (guest) {
        setText(guest.text);
        setRawApiData(guest.rawApiData || null);
        setWordAnswers(guest.wordAnswers);
        setBaselineAnswers(guest.baselineAnswers);
        setSelectedTypesOverride(
          phaseRef.current === EXPLODE_STATES.IDLE ? null : (guest.selectedTypesOverride ?? null)
        );
        setCustomProjectType(
          phaseRef.current === EXPLODE_STATES.IDLE ? '' : (guest.customProjectType || '')
        );
        setCitations(guest.citations || {});
        setReplies(guest.replies || []);
        setClarityDiff(guest.clarityDiff || null);
      }
    }

    return () => {
      cancelled = true;
    };
  }, [authLoading, authenticated, user?.id]);

  // Persist changes to browser localStorage (guest) or MongoDB (authenticated)
  useEffect(() => {
    if (authLoading || !hasEditedRef.current) return;

    if (!authenticated) {
      writeGuestExplodeState({
        text,
        rawApiData: apiMatchesCurrentText ? rawApiData : null,
        phase: normalizePersistedPhase(phase),
        wordAnswers,
        baselineAnswers,
        selectedTypesOverride,
        customProjectType,
        citations,
        replies,
        clarityDiff,
      });
      return;
    }

    if (!user?.id || hydratedForRef.current !== user.id) return;
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveCloudWorkspace({
        requestTitle: text.trim().slice(0, 80) || 'New request',
        brief: text,
        analysisResult: rawApiData,
        selectedTypes: selectedTypesOverride,
        detectedTypes,
        replies,
        citations,
        clarityDiff,
        briefValues: {
          _explodeWordAnswers: wordAnswers,
          _explodeBaselineAnswers: baselineAnswers,
          _explodeSelectedTypesOverride: selectedTypesOverride,
          _explodeCustomProjectType: customProjectType,
          _explodeReplies: replies,
          _explodeCitations: citations,
          _explodeClarityDiff: clarityDiff,
        },
      }).catch(() => {
        /* ignore transient network errors during background sync */
      });
    }, 500);

    return () => clearTimeout(saveTimerRef.current);
  }, [authLoading, authenticated, user?.id, text, rawApiData, apiMatchesCurrentText, phase, wordAnswers, baselineAnswers, selectedTypesOverride, customProjectType, detectedTypes, citations, replies, clarityDiff]);

  // Handle opening a specific idea from /history ("Explode view") or starting a fresh idea ("NEW IDEA")
  const handledNavKeyRef = useRef(null);
  useEffect(() => {
    const navKey = location.key || 'default';
    const openIdeaId = location.state?.openIdeaId;
    if (openIdeaId && handledNavKeyRef.current !== `${navKey}:${openIdeaId}`) {
      const found = ideas.find((item) => item.id === openIdeaId);
      if (found) {
        const savedBundle = loadIdeaReplyBundle(found.id);
        const restoredReplies =
          Array.isArray(found.replies) && found.replies.length > 0 ? found.replies : savedBundle.replies;
        const restoredCitations =
          found.citations && Object.keys(found.citations).length > 0
            ? found.citations
            : savedBundle.citations;
        const restoredClarityDiff = found.clarityDiff || savedBundle.clarityDiff || null;
        const restoredSelectedTypes = Array.isArray(found.selectedTypes) ? found.selectedTypes : null;
        const restoredCustomType = typeof found.customProjectType === 'string' ? found.customProjectType : '';
        const restoredRawApiData =
          found.rawApiData && typeof found.rawApiData === 'object' ? found.rawApiData : null;

        handledNavKeyRef.current = `${navKey}:${openIdeaId}`;
        activeHistoryIdRef.current = found.id;
        setText(found.promptText);
        setRawApiData(restoredRawApiData);
        setWordAnswers(found.wordAnswers || {});
        setBaselineAnswers(found.baselineAnswers || {});
        setReplies(restoredReplies);
        setCitations(restoredCitations);
        setClarityDiff(restoredClarityDiff);
        setSelectedTypesOverride(restoredSelectedTypes);
        setCustomProjectType(restoredCustomType);
        setActiveCitation(null);
        setEditingReply(null);
        setReplyModalOpen(false);
        setFocusedPartId(null);
        setHoveredPartId(null);
        setDrawTrigger((n) => n + 1);
        setPhase(EXPLODE_STATES.EXPLODED);
      }
      return;
    }

    if (location.state?.startFresh && handledNavKeyRef.current !== `${navKey}:fresh`) {
      handledNavKeyRef.current = `${navKey}:fresh`;
      hasEditedRef.current = true;
      activeHistoryIdRef.current = null;
      setText('');
      setRawApiData(null);
      setWordAnswers({});
      setBaselineAnswers({});
      setReplies([]);
      setCitations({});
      setClarityDiff(null);
      setSelectedTypesOverride(null);
      setCustomProjectType('');
      setActiveCitation(null);
      setReplyModalOpen(false);
      setFollowUpModalOpen(false);
      setFocusedPartId(null);
      setHoveredPartId(null);
      setPhase(EXPLODE_STATES.IDLE);
      setTimeout(() => promptInputRef.current?.focus(), 60);
    }
  }, [location.key, location.state, ideas]);

  // Resize & orientation listener (recomputes layout & keeps camera centered if focused)
  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  // Prevent blank screen if user rotates/resizes from desktop canvas to mobile/landscape mid-transition
  useEffect(() => {
    if (isDesktopWide) return;
    if (isExplodeTransitioning(phase)) {
      activeTlRef.current?.kill();
      activeTlRef.current = null;
      if (phase === EXPLODE_STATES.EXPLODING || phase === EXPLODE_STATES.ZOOMING_OUT) {
        setPhase(EXPLODE_STATES.EXPLODED);
      } else if (phase === EXPLODE_STATES.ZOOMING) {
        setPhase(focusedPartId ? EXPLODE_STATES.FOCUSED : EXPLODE_STATES.EXPLODED);
      } else if (phase === EXPLODE_STATES.COLLAPSING) {
        setPhase(EXPLODE_STATES.BRIEF);
      } else if (phase === EXPLODE_STATES.REASSEMBLING) {
        setPhase(EXPLODE_STATES.IDLE);
      }
    } else if (phase === EXPLODE_STATES.FOCUSED && !focusedPart) {
      setPhase(EXPLODE_STATES.EXPLODED);
    }
  }, [isDesktopWide, phase, focusedPartId, focusedPart]);

  // Respect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Auto-size start textarea cleanly
  useEffect(() => {
    const el = promptInputRef.current;
    if (!el || phase !== EXPLODE_STATES.IDLE) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(48, Math.min(el.scrollHeight, 150))}px`;
  }, [text, phase]);

  // 60fps gentle idle float rAF loop (pauses when tab hidden, focused, curtain active, or prefers-reduced-motion)
  useEffect(() => {
    if (reducedMotion || phase !== EXPLODE_STATES.EXPLODED || transitionCurtain.active) {
      // Reset drift transforms cleanly whenever leaving exploded idle state
      partDriftRefs.current.forEach((el) => {
        if (el) el.style.transform = 'translate3d(0px, 0px, 0)';
      });
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    let clock = 0;
    let hidden = typeof document !== 'undefined' ? document.hidden : false;

    const tick = (ts) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      clock += dt;

      for (const item of layoutItems) {
        const el = partDriftRefs.current.get(item.id);
        if (!el) continue;
        // Lock hovered part still under cursor so crosshair & brackets stay crisp
        if (hoveredIdRef.current === item.id) {
          el.style.transform = 'translate3d(0px, 0px, 0)';
          continue;
        }
        const dx = Math.cos(clock * 0.72 + item.floatPhase) * item.floatAmpX;
        const dy = Math.sin(clock * 0.96 + item.floatPhase) * item.floatAmpY;
        el.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
      }

      if (!hidden) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onVisibility = () => {
      hidden = document.hidden;
      if (hidden) {
        cancelAnimationFrame(rafId);
      } else {
        lastTs = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [phase, layoutItems, reducedMotion, transitionCurtain.active]);

  // Sync newly added/removed floating part wrappers cleanly when project types change while already exploded
  useEffect(() => {
    if (phase !== EXPLODE_STATES.EXPLODED) return;
    layoutItems.forEach((item) => {
      const el = partOuterRefs.current.get(item.id);
      if (el) {
        gsap.set(el, {
          x: 0,
          y: 0,
          scale: 1,
          rotation: item.rotation,
          opacity: 1,
          clearProps: 'filter',
        });
      }
    });
  }, [phase, layoutItems]);

  // Keep horizontal canvas scroll clamped within [0, maxScrollX] and reset when leaving to IDLE
  useEffect(() => {
    if (phase === EXPLODE_STATES.IDLE || maxScrollX <= 0) {
      if (scrollX !== 0) setScrollX(0);
      return;
    }
    if (scrollX > maxScrollX) {
      setScrollX(maxScrollX);
    }
  }, [phase, maxScrollX, scrollX]);

  // Apply horizontal pan transform to the exploded stage cleanly
  useEffect(() => {
    if (!stageRef.current) return;
    if (
      phase === EXPLODE_STATES.EXPLODED ||
      phase === EXPLODE_STATES.EXPLODING
    ) {
      gsap.set(stageRef.current, { x: -scrollX, y: 0, scale: 1 });
    }
  }, [phase, scrollX]);

  const startStageDrag = useCallback(
    (e, isPointerTouch = false) => {
      if (!isCanvasScrollable || phaseRef.current !== EXPLODE_STATES.EXPLODED) return;
      if (typeof e.button === 'number' && e.button !== 0) return;
      if (e.target instanceof Element) {
        if (
          e.target.closest('[data-explode-hud]') ||
          e.target.closest('[role="dialog"]') ||
          e.target.closest('a, input, textarea')
        ) {
          return;
        }
      }

      const startX = e.clientX;
      const startScroll = scrollXRef.current;
      let moved = false;
      const moveEvent = isPointerTouch ? 'pointermove' : 'mousemove';
      const upEvent = isPointerTouch ? 'pointerup' : 'mouseup';

      const onMove = (moveEvt) => {
        const dx = moveEvt.clientX - startX;
        if (!moved && Math.abs(dx) >= 5) {
          moved = true;
          setIsDraggingCanvas(true);
          setHoveredPartId(null);
        }
        if (moved) {
          const next = Math.max(0, Math.min(maxScrollX, Math.round(startScroll - dx)));
          setScrollX(next);
        }
      };

      const onUp = () => {
        window.removeEventListener(moveEvent, onMove);
        window.removeEventListener(upEvent, onUp);
        if (isPointerTouch) window.removeEventListener('pointercancel', onUp);
        if (moved) {
          setIsDraggingCanvas(false);
          suppressPartClickRef.current = true;
          requestAnimationFrame(() => {
            suppressPartClickRef.current = false;
          });
        }
      };

      window.addEventListener(moveEvent, onMove);
      window.addEventListener(upEvent, onUp);
      if (isPointerTouch) window.addEventListener('pointercancel', onUp);
    },
    [isCanvasScrollable, maxScrollX]
  );

  const handleStageMouseDown = useCallback(
    (e) => {
      startStageDrag(e, false);
    },
    [startStageDrag]
  );

  const handleStagePointerDown = useCallback(
    (e) => {
      if (e.pointerType === 'mouse') return;
      startStageDrag(e, true);
    },
    [startStageDrag]
  );

  const handleStageWheel = useCallback(
    (e) => {
      if (!isCanvasScrollable || phaseRef.current !== EXPLODE_STATES.EXPLODED) return;
      if (e.target instanceof Element && e.target.closest('[role="dialog"]')) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!delta) return;
      setHoveredPartId(null);
      setScrollX((prev) => Math.max(0, Math.min(maxScrollX, Math.round(prev + delta))));
    },
    [isCanvasScrollable, maxScrollX]
  );

  // Live server-side analysis + AI project-type classification + custom LLM slot suggestion
  const runLiveBackendCheck = useCallback(
    async (rawText, projectTypesOverride, customTypeOverride = '') => {
      const clean = (rawText || '').trim();
      if (!clean) return { ok: false };
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const cleanCustom = String(customTypeOverride || '').trim();
      try {
        const res = await apiAnalyze(clean, {
          signal: ctrl.signal,
          projectTypes: Array.isArray(projectTypesOverride) ? projectTypesOverride : undefined,
          customProjectType: cleanCustom || undefined,
        });
        if (!ctrl.signal.aborted && res) {
          setApiErrorMsg('');
          setRawApiData(res);
          return { ok: true, res };
        }
        return { ok: false, aborted: true };
      } catch (err) {
        if (err?.name === 'AbortError' || ctrl.signal.aborted) {
          return { ok: false, aborted: true };
        }
        if (err?.status === 429 || err?.code === 'rate_limited') {
          const secs = Math.max(1, Number(err.retryAfter) || 60);
          setRateLimitSeconds(secs);
          setApiErrorMsg('');
          return { ok: false, rateLimited: true, retryAfter: secs };
        }
        if (err?.status === 400 || err?.status === 422) {
          setApiErrorMsg(
            err.message ||
              (err.status === 400
                ? 'Message exceeds the 4,000-character limit.'
                : 'This does not look like a project request. Paste the client’s actual message.')
          );
          return { ok: false, badRequest: true };
        }
        /* Offline or unreachable server: keep local deterministic fallback active */
        return { ok: false, offline: true };
      }
    },
    []
  );

  const handleChangeText = useCallback((val) => {
    hasEditedRef.current = true;
    activeHistoryIdRef.current = null;
    setText(val);
    setRawApiData(null);
    setWordAnswers({});
    setBaselineAnswers({});
    setCitations({});
    setReplies([]);
    setClarityDiff(null);
    setEditingReply(null);
    setSelectedTypesOverride(null);
    setCustomProjectType('');
    if (!val.trim()) {
      setApiErrorMsg('');
    } else if (val.trim().length > MAX_PROMPT_CHARS) {
      setApiErrorMsg(`Message exceeds the ${MAX_PROMPT_CHARS.toLocaleString()}-character limit.`);
    } else {
      setApiErrorMsg('');
    }
  }, []);

  const handleSelectSample = useCallback((sample) => {
    hasEditedRef.current = true;
    activeHistoryIdRef.current = null;
    setText(sample);
    setRawApiData(null);
    setWordAnswers({});
    setBaselineAnswers({});
    setCitations({});
    setReplies([]);
    setClarityDiff(null);
    setSelectedTypesOverride(null);
    setCustomProjectType('');
    setApiErrorMsg('');
    promptInputRef.current?.focus();
  }, []);

  const handleToggleProjectType = useCallback(
    (typeId) => {
      hasEditedRef.current = true;
      const next = effectiveSelectedTypes.includes(typeId)
        ? effectiveSelectedTypes.filter((t) => t !== typeId)
        : normalizeProjectTypes([...effectiveSelectedTypes, typeId]);
      setSelectedTypesOverride(next);
      setHoveredPartId(null);
      if (activeHistoryIdRef.current) {
        recordIdeaFromExplode({
          promptText: text,
          rawApiData,
          wordAnswers,
          baselineAnswers,
          selectedTypes: next,
          detectedTypes,
          customProjectType,
          replies,
          citations,
          clarityDiff,
          existingId: activeHistoryIdRef.current,
        });
      }
      if (phaseRef.current !== EXPLODE_STATES.IDLE && !rateLimitActive) {
        runLiveBackendCheck(text, next, customProjectType);
        setDrawTrigger((n) => n + 1);
      }
    },
    [effectiveSelectedTypes, customProjectType, rateLimitActive, runLiveBackendCheck, text, rawApiData, wordAnswers, baselineAnswers, detectedTypes, replies, citations, clarityDiff, recordIdeaFromExplode]
  );

  const handleSetCustomProjectType = useCallback(
    async (rawCustom) => {
      hasEditedRef.current = true;
      const nextCustom = String(rawCustom || '').trim();
      setCustomProjectType(nextCustom);
      setHoveredPartId(null);
      if (phaseRef.current !== EXPLODE_STATES.IDLE && !rateLimitActive) {
        setIsSuggestingCustom(Boolean(nextCustom));
        let nextApiRes = rawApiData;
        try {
          const outcome = await runLiveBackendCheck(text, effectiveSelectedTypes, nextCustom);
          if (outcome?.ok && outcome.res) nextApiRes = outcome.res;
        } finally {
          setIsSuggestingCustom(false);
        }
        if (activeHistoryIdRef.current) {
          recordIdeaFromExplode({
            promptText: text,
            rawApiData: nextApiRes,
            wordAnswers,
            baselineAnswers,
            selectedTypes: effectiveSelectedTypes,
            detectedTypes,
            customProjectType: nextCustom,
            replies,
            citations,
            clarityDiff,
            existingId: activeHistoryIdRef.current,
          });
        }
        setDrawTrigger((n) => n + 1);
      }
    },
    [effectiveSelectedTypes, rateLimitActive, runLiveBackendCheck, text, rawApiData, wordAnswers, baselineAnswers, detectedTypes, replies, citations, clarityDiff, recordIdeaFromExplode]
  );

  const handleResetProjectTypes = useCallback(() => {
    hasEditedRef.current = true;
    setSelectedTypesOverride(null);
    setCustomProjectType('');
    setHoveredPartId(null);
    if (activeHistoryIdRef.current) {
      recordIdeaFromExplode({
        promptText: text,
        rawApiData,
        wordAnswers,
        baselineAnswers,
        selectedTypes: detectedTypes,
        detectedTypes,
        customProjectType: '',
        replies,
        citations,
        clarityDiff,
        existingId: activeHistoryIdRef.current,
      });
    }
    if (phaseRef.current !== EXPLODE_STATES.IDLE && !rateLimitActive) {
      runLiveBackendCheck(text, detectedTypes, '');
      setDrawTrigger((n) => n + 1);
    }
  }, [detectedTypes, rateLimitActive, runLiveBackendCheck, text, rawApiData, wordAnswers, baselineAnswers, replies, citations, clarityDiff, recordIdeaFromExplode]);

  const handleToggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      audioRef.current?.setEnabled(next);
      return next;
    });
  }, []);

  const showFeedback = useCallback((msg) => {
    setFeedbackMsg(msg);
    clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => setFeedbackMsg(''), 2200);
  }, []);

  const handleTransitionCurtainCovered = useCallback(() => {
    const resolve = curtainCoveredResolverRef.current;
    curtainCoveredResolverRef.current = null;
    resolve?.();
  }, []);

  const handleTransitionCurtainComplete = useCallback(() => {
    setTransitionCurtain((cur) => ({ ...cur, active: false, ready: false }));
    analysePendingRef.current = false;
    setIsAnalysing(false);
  }, []);

  // Transition: IDLE -> Synchronized KineticIntro Curtain -> EXPLODED (with finalized API-detected project types)
  const triggerExplode = useCallback(async () => {
    if (isExplodeTransitioning(phaseRef.current) || analysePendingRef.current || rateLimitActive) return;
    const clean = text.trim();
    if (!clean) {
      setApiErrorMsg('Original message cannot be empty.');
      return;
    }
    if (clean.length > MAX_PROMPT_CHARS) {
      setApiErrorMsg(`Message exceeds the ${MAX_PROMPT_CHARS.toLocaleString()}-character limit.`);
      return;
    }

    const runId = ++analyseRunIdRef.current;
    analysePendingRef.current = true;
    setIsAnalysing(true);
    // Landing Analyse always lets the backend AI classifier auto-detect project types
    setSelectedTypesOverride(null);
    setCustomProjectType('');
    setHoveredPartId(null);
    setFocusedPartId(null);
    setMobileTooltipPartId(null);
    activeTlRef.current?.kill();

    const commitFinalizedExploded = (outcome) => {
      hasEditedRef.current = true;
      const finalRawApi = outcome?.ok && outcome.res ? outcome.res : null;
      const finalDetectedTypes =
        finalRawApi && Array.isArray(finalRawApi.detectedTypes)
          ? normalizeProjectTypes(finalRawApi.detectedTypes)
          : [];
      const finalSelectedTypes =
        finalRawApi && Array.isArray(finalRawApi.selectedTypes)
          ? normalizeProjectTypes(finalRawApi.selectedTypes)
          : finalDetectedTypes.length
            ? finalDetectedTypes
            : null;

      recordIdeaFromExplode({
        promptText: clean,
        rawApiData: finalRawApi,
        wordAnswers,
        baselineAnswers,
        selectedTypes: finalSelectedTypes,
        detectedTypes: finalDetectedTypes,
        customProjectType: '',
        replies,
        citations,
        clarityDiff,
        existingId: activeHistoryIdRef.current,
      }).then((saved) => {
        if (saved?.id) {
          activeHistoryIdRef.current = saved.id;
          if (replies.length > 0) {
            saveIdeaReplyBundle(saved.id, { replies, citations, clarityDiff });
          }
        }
      });

      audioRef.current?.playExplode();
      setScrollX(0);
      if (stageRef.current) {
        gsap.set(stageRef.current, { x: 0, y: 0, scale: 1 });
      }
      setDrawTrigger((n) => n + 1);
      setPhase(EXPLODE_STATES.EXPLODED);
    };

    // Always omit projectTypes on landing Analyse so backend auto-detection runs
    const apiPromise = runLiveBackendCheck(clean, undefined);

    if (reducedMotion) {
      const outcome = await apiPromise;
      if (analyseRunIdRef.current !== runId) return;
      if (outcome?.aborted) {
        analysePendingRef.current = false;
        setIsAnalysing(false);
        return;
      }
      if (outcome?.rateLimited || outcome?.badRequest) {
        if (stageRef.current) gsap.set(stageRef.current, { x: 0, y: 0, scale: 1 });
        setPhase(EXPLODE_STATES.IDLE);
        analysePendingRef.current = false;
        setIsAnalysing(false);
        return;
      }
      commitFinalizedExploded(outcome);
      analysePendingRef.current = false;
      setIsAnalysing(false);
      return;
    }

    // Reuse Signal Orange KineticIntro as a synchronized curtain:
    // slides IN from top while API runs, mounts finalized exploded view behind curtain, then slides OUT downward.
    const coveredPromise = new Promise((resolve) => {
      curtainCoveredResolverRef.current = resolve;
    });

    setTransitionCurtain((cur) => ({
      active: true,
      ready: false,
      runKey: cur.runKey + 1,
    }));

    const [outcome] = await Promise.all([apiPromise, coveredPromise]);
    if (analyseRunIdRef.current !== runId) return;

    if (outcome?.aborted) {
      setTransitionCurtain((cur) => ({ ...cur, active: false, ready: false }));
      analysePendingRef.current = false;
      setIsAnalysing(false);
      return;
    }

    if (outcome?.rateLimited || outcome?.badRequest) {
      if (stageRef.current) gsap.set(stageRef.current, { x: 0, y: 0, scale: 1 });
      setPhase(EXPLODE_STATES.IDLE);
    } else {
      commitFinalizedExploded(outcome);
    }

    // Wait two frames so React commits finalized API-detected chips & tile positions behind the opaque curtain
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });
    if (analyseRunIdRef.current !== runId) return;

    setTransitionCurtain((cur) => (cur.active ? { ...cur, ready: true } : cur));
  }, [
    rateLimitActive,
    text,
    wordAnswers,
    baselineAnswers,
    replies,
    citations,
    clarityDiff,
    recordIdeaFromExplode,
    runLiveBackendCheck,
    reducedMotion,
  ]);

  // Transition: BRIEF -> EXPLODING -> EXPLODED (returns inline without full-screen orange curtain)
  const handleReturnFromBrief = useCallback(() => {
    if (isExplodeTransitioning(phaseRef.current) || transitionCurtainActiveRef.current) return;
    hasEditedRef.current = true;

    setHoveredPartId(null);
    setFocusedPartId(null);
    audioRef.current?.playExplode();
    activeTlRef.current?.kill();

    if (stageRef.current) {
      gsap.set(stageRef.current, { x: -scrollXRef.current, y: 0, scale: 1 });
    }

    if (reducedMotion) {
      setPhase(EXPLODE_STATES.EXPLODED);
      setDrawTrigger((n) => n + 1);
      requestAnimationFrame(() => {
        layoutItems.forEach((item) => {
          const el = partOuterRefs.current.get(item.id);
          if (el) {
            gsap.set(el, {
              x: 0,
              y: 0,
              scale: 1,
              rotation: item.rotation,
              opacity: 1,
              clearProps: 'filter',
            });
          }
        });
      });
      return;
    }

    setPhase(EXPLODE_STATES.EXPLODING);
    setDrawTrigger((n) => n + 1);

    requestAnimationFrame(() => {
      const cx = viewport.w / 2 + scrollXRef.current;
      const cy = viewport.h / 2;

      const tl = gsap.timeline({
        onComplete: () => {
          activeTlRef.current = null;
          setPhase(EXPLODE_STATES.EXPLODED);
        },
      });
      activeTlRef.current = tl;

      layoutItems.forEach((item, idx) => {
        const el = partOuterRefs.current.get(item.id);
        if (!el) return;
        const fromX = cx - item.x;
        const fromY = cy - item.y;
        tl.fromTo(
          el,
          {
            x: fromX,
            y: fromY,
            scale: 0.32,
            rotation: 0,
            opacity: 0,
          },
          {
            x: 0,
            y: 0,
            scale: 1,
            rotation: item.rotation,
            opacity: 1,
            duration: EXPLODE_TIME,
            ease: EASE_EXPLODE,
          },
          idx * STAGGER_TIME
        );
      });
    });
  }, [transitionCurtain.active, reducedMotion, layoutItems, viewport.w, viewport.h]);

  // Transition: EXPLODED -> REASSEMBLING -> IDLE (clicking bottom-center ORIGINAL MESSAGE dock)
  const handleReassemble = useCallback(() => {
    if (isExplodeTransitioning(phaseRef.current) || transitionCurtainActiveRef.current) return;
    if (phaseRef.current === EXPLODE_STATES.IDLE) return;
    hasEditedRef.current = true;

    setHoveredPartId(null);
    setFocusedPartId(null);
    activeTlRef.current?.kill();

    if (reducedMotion || phaseRef.current === EXPLODE_STATES.BRIEF) {
      if (stageRef.current) gsap.set(stageRef.current, { x: 0, y: 0, scale: 1 });
      setPhase(EXPLODE_STATES.IDLE);
      setTimeout(() => promptInputRef.current?.focus(), 60);
      return;
    }

    audioRef.current?.playZoom(false);
    setPhase(EXPLODE_STATES.REASSEMBLING);

    const cx = viewport.w / 2 + scrollXRef.current;
    const cy = viewport.h / 2;

    const tl = gsap.timeline({
      onComplete: () => {
        activeTlRef.current = null;
        setScrollX(0);
        if (stageRef.current) gsap.set(stageRef.current, { x: 0, y: 0, scale: 1 });
        setPhase(EXPLODE_STATES.IDLE);
        setTimeout(() => promptInputRef.current?.focus(), 60);
      },
    });
    activeTlRef.current = tl;

    if (stageRef.current) {
      tl.to(stageRef.current, { x: 0, y: 0, scale: 1, duration: 0.35, ease: EASE_REASSEMBLE }, 0);
    }

    layoutItems.forEach((item, idx) => {
      const el = partOuterRefs.current.get(item.id);
      if (!el) return;
      tl.to(
        el,
        {
          x: cx - item.x,
          y: cy - item.y,
          scale: 0.3,
          rotation: 0,
          opacity: 0,
          duration: REASSEMBLE_TIME,
          ease: EASE_REASSEMBLE,
        },
        idx * 0.02
      );
    });
  }, [reducedMotion, layoutItems, viewport.w, viewport.h]);

  // Helper to animate the single stage camera to center a target part
  const focusPartCamera = useCallback(
    (targetPartId, isHop = false) => {
      const pos = layoutMap.get(targetPartId);
      if (!pos) return;

      setHoveredPartId(null);
      setFocusedPartId(targetPartId);
      audioRef.current?.playZoom(true);
      activeTlRef.current?.kill();

      if (reducedMotion) {
        if (stageRef.current) gsap.set(stageRef.current, { x: 0, y: 0, scale: 1 });
        setPhase(EXPLODE_STATES.FOCUSED);
        return;
      }

      setPhase(EXPLODE_STATES.ZOOMING);

      const zoomScale = 2.05;
      const tx = viewport.w / 2 - pos.x * zoomScale;
      const ty = viewport.h / 2 - pos.y * zoomScale;

      const tl = gsap.timeline({
        onComplete: () => {
          activeTlRef.current = null;
          // Clear transient blur filters once settled so idle GPU cost is zero
          partOuterRefs.current.forEach((el) => {
            if (el) el.style.filter = '';
          });
          setPhase(EXPLODE_STATES.FOCUSED);
        },
      });
      activeTlRef.current = tl;

      if (stageRef.current) {
        tl.to(
          stageRef.current,
          {
            x: tx,
            y: ty,
            scale: zoomScale,
            duration: isHop ? ZOOM_TIME * 0.72 : ZOOM_TIME,
            ease: EASE_ZOOM,
          },
          0
        );
      }

      // Briefly blur and fade non-focused parts during camera flight
      layoutItems.forEach((item) => {
        const el = partOuterRefs.current.get(item.id);
        if (!el) return;
        const isTarget = item.id === targetPartId;
        if (!isTarget) {
          el.style.filter = 'blur(5px)';
        } else {
          el.style.filter = '';
        }
        tl.to(
          el,
          {
            opacity: isTarget ? 0.16 : 0,
            duration: (isHop ? ZOOM_TIME * 0.72 : ZOOM_TIME) * 0.8,
            ease: 'power2.out',
          },
          0
        );
      });
    },
    [layoutMap, layoutItems, reducedMotion, viewport.w, viewport.h]
  );

  const handleZoomIn = useCallback(
    (partId) => {
      if (suppressPartClickRef.current) return;
      if (phaseRef.current !== EXPLODE_STATES.EXPLODED) return;
      focusPartCamera(partId, false);
    },
    [focusPartCamera]
  );

  // Transition: FOCUSED -> ZOOMING_OUT -> EXPLODED
  const handleZoomOut = useCallback(() => {
    if (phaseRef.current !== EXPLODE_STATES.FOCUSED) return;

    audioRef.current?.playZoom(false);
    activeTlRef.current?.kill();

    // Ensure the zoomed-out canvas keeps the focused part comfortably inside the viewport
    let targetScrollX = scrollXRef.current;
    const focusedPos = focusedPartId ? layoutMap.get(focusedPartId) : null;
    if (focusedPos && maxScrollX > 0) {
      const margin = 180;
      if (
        focusedPos.x - focusedPos.w / 2 < targetScrollX + margin ||
        focusedPos.x + focusedPos.w / 2 > targetScrollX + viewport.w - margin
      ) {
        targetScrollX = Math.max(0, Math.min(maxScrollX, Math.round(focusedPos.x - viewport.w / 2)));
        setScrollX(targetScrollX);
      }
    }

    if (reducedMotion) {
      if (stageRef.current) gsap.set(stageRef.current, { x: -targetScrollX, y: 0, scale: 1 });
      layoutItems.forEach((item) => {
        const el = partOuterRefs.current.get(item.id);
        if (el) gsap.set(el, { opacity: 1, x: 0, y: 0, scale: 1, rotation: item.rotation });
      });
      setFocusedPartId(null);
      setPhase(EXPLODE_STATES.EXPLODED);
      return;
    }

    setPhase(EXPLODE_STATES.ZOOMING_OUT);

    const tl = gsap.timeline({
      onComplete: () => {
        activeTlRef.current = null;
        partOuterRefs.current.forEach((el) => {
          if (el) el.style.filter = '';
        });
        setFocusedPartId(null);
        setPhase(EXPLODE_STATES.EXPLODED);
      },
    });
    activeTlRef.current = tl;

    if (stageRef.current) {
      tl.to(
        stageRef.current,
        {
          x: -targetScrollX,
          y: 0,
          scale: 1,
          duration: ZOOM_OUT_TIME,
          ease: EASE_ZOOM,
        },
        0
      );
    }

    layoutItems.forEach((item) => {
      const el = partOuterRefs.current.get(item.id);
      if (!el) return;
      tl.to(
        el,
        {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          rotation: item.rotation,
          duration: ZOOM_OUT_TIME * 0.85,
          ease: 'power2.out',
        },
        0.08
      );
    });
  }, [reducedMotion, layoutItems, focusedPartId, layoutMap, maxScrollX, viewport.w]);

  // Hop directly to neighboring part without zooming out
  const handleStepNeighbor = useCallback(
    (delta) => {
      if (phaseRef.current !== EXPLODE_STATES.FOCUSED || !model.parts.length) return;
      const curIdx = model.parts.findIndex((p) => p.id === focusedPartId);
      const nextIdx = (curIdx + delta + model.parts.length) % model.parts.length;
      focusPartCamera(model.parts[nextIdx].id, true);
    },
    [model.parts, focusedPartId, focusPartCamera]
  );

  // Save an answer for either a Word part or Baseline part (updates V score, gauge, counters & History chat live)
  const handleSaveAnswer = useCallback(
    (part, answerValue) => {
      hasEditedRef.current = true;
      const clean = (answerValue || '').trim();
      const nextWordAnswers = { ...wordAnswers };
      const nextBaselineAnswers = { ...baselineAnswers };
      const linkedWordParts =
        part.kind === 'baseline'
          ? model.wordParts.filter((w) => w.baselineKey === part.answerKey)
          : [];

      if (part.kind === 'word') {
        if (clean) nextWordAnswers[part.answerKey] = clean;
        else delete nextWordAnswers[part.answerKey];
        if (part.baselineKey && part.baselineKey !== 'none') {
          delete nextBaselineAnswers[part.baselineKey];
        }
      } else {
        if (clean) nextBaselineAnswers[part.answerKey] = clean;
        else delete nextBaselineAnswers[part.answerKey];
        for (const w of linkedWordParts) {
          delete nextWordAnswers[w.answerKey];
        }
      }

      const nextCitations = { ...citations };
      let citationsChanged = false;
      const primaryCiteKey =
        part.kind === 'word' ? `word:${part.answerKey}` : `baseline:${part.answerKey}`;
      if (nextCitations[primaryCiteKey]) {
        delete nextCitations[primaryCiteKey];
        citationsChanged = true;
      }
      if (part.kind === 'word' && part.baselineKey && part.baselineKey !== 'none') {
        const pairedCiteKey = `baseline:${part.baselineKey}`;
        if (nextCitations[pairedCiteKey]) {
          delete nextCitations[pairedCiteKey];
          citationsChanged = true;
        }
      } else if (part.kind === 'baseline') {
        for (const w of linkedWordParts) {
          const pairedCiteKey = `word:${w.answerKey}`;
          if (nextCitations[pairedCiteKey]) {
            delete nextCitations[pairedCiteKey];
            citationsChanged = true;
          }
        }
      }

      setWordAnswers(nextWordAnswers);
      setBaselineAnswers(nextBaselineAnswers);
      if (citationsChanged) {
        setCitations(nextCitations);
        if (activeHistoryIdRef.current) {
          saveIdeaReplyBundle(activeHistoryIdRef.current, {
            replies,
            citations: nextCitations,
            clarityDiff,
          });
        }
      }

      if (activeHistoryIdRef.current) {
        recordExplodeAnswer({
          ideaId: activeHistoryIdRef.current,
          part,
          answerText: clean,
          wordAnswers: nextWordAnswers,
          baselineAnswers: nextBaselineAnswers,
          selectedTypes: effectiveSelectedTypes,
          detectedTypes,
          customProjectType,
          replies,
          citations: nextCitations,
          clarityDiff,
          rawApiData,
        });
      }
      if (clean) {
        audioRef.current?.playConfirm();
      }
    },
    [wordAnswers, baselineAnswers, model.wordParts, effectiveSelectedTypes, detectedTypes, customProjectType, replies, citations, clarityDiff, rawApiData, recordExplodeAnswer]
  );

  const handleApplyRescan = useCallback(
    (rescanResult) => {
      hasEditedRef.current = true;
      const baseState = editingReply?.id
        ? stripReplyContributions({
            replyId: editingReply.id,
            wordAnswers,
            baselineAnswers,
            citations,
          })
        : { wordAnswers, baselineAnswers, citations };
      const merged = applyRescanResult({
        rescanResult,
        wordAnswers: baseState.wordAnswers,
        baselineAnswers: baseState.baselineAnswers,
        citations: baseState.citations,
        replies,
      });
      setWordAnswers(merged.wordAnswers);
      setBaselineAnswers(merged.baselineAnswers);
      setCitations(merged.citations);
      setReplies(merged.replies);
      setClarityDiff(merged.clarityDiff);
      if (activeHistoryIdRef.current) {
        saveIdeaReplyBundle(activeHistoryIdRef.current, {
          replies: merged.replies,
          citations: merged.citations,
          clarityDiff: merged.clarityDiff,
        });
        recordIdeaFromExplode({
          promptText: text,
          rawApiData,
          wordAnswers: merged.wordAnswers,
          baselineAnswers: merged.baselineAnswers,
          selectedTypes: effectiveSelectedTypes,
          detectedTypes,
          customProjectType,
          replies: merged.replies,
          citations: merged.citations,
          clarityDiff: merged.clarityDiff,
          existingId: activeHistoryIdRef.current,
        });
      }
      const wasEditing = Boolean(editingReply?.id);
      setEditingReply(null);
      setReplyModalOpen(false);
      if (wasEditing) {
        audioRef.current?.playConfirm();
        showFeedback(`Updated ${rescanResult.sourceLabel}`);
      } else if (rescanResult?.promotions?.length > 0) {
        audioRef.current?.playConfirm();
        showFeedback(
          `Applied ${rescanResult.promotions.length} promoted ${rescanResult.promotions.length === 1 ? 'item' : 'items'} (+${rescanResult.diff?.delta ?? 0}% clarity)`
        );
      } else {
        showFeedback('Recorded partial reply updates');
      }
    },
    [editingReply, text, rawApiData, wordAnswers, baselineAnswers, effectiveSelectedTypes, detectedTypes, citations, replies, recordIdeaFromExplode, showFeedback]
  );

  const handleOpenNewReplyModal = useCallback(() => {
    setEditingReply(null);
    setReplyModalOpen(true);
  }, []);

  const handleEditReply = useCallback((replyRecord) => {
    if (!replyRecord?.id) return;
    setActiveCitation(null);
    setEditingReply(replyRecord);
    setReplyModalOpen(true);
  }, []);

  const handleViewReplies = useCallback(() => {
    if (!replies.length) return;
    const latest = replies[replies.length - 1];
    const matchingCite =
      allBriefCitations.find(
        (entry) =>
          entry.citation?.replyId === latest.id || entry.citation?.turn === latest.turn
      )?.citation ||
      allBriefCitations[0]?.citation || {
        replyId: latest.id,
        turn: latest.turn,
        sourceLabel: latest.sourceLabel,
        quote: '',
        start: 0,
        end: 0,
      };
    setActiveCitation(matchingCite);
  }, [replies, allBriefCitations]);

  // Transition: EXPLODED -> COLLAPSING -> BRIEF
  const handleGenerateBrief = useCallback(() => {
    if (phaseRef.current !== EXPLODE_STATES.EXPLODED) return;
    hasEditedRef.current = true;

    setHoveredPartId(null);
    setFocusedPartId(null);
    audioRef.current?.playConfirm();
    activeTlRef.current?.kill();

    if (reducedMotion) {
      setPhase(EXPLODE_STATES.BRIEF);
      return;
    }

    setPhase(EXPLODE_STATES.COLLAPSING);

    const cx = viewport.w / 2 + scrollXRef.current;
    const cy = viewport.h / 2;

    const tl = gsap.timeline({
      onComplete: () => {
        activeTlRef.current = null;
        setPhase(EXPLODE_STATES.BRIEF);
      },
    });
    activeTlRef.current = tl;

    layoutItems.forEach((item, idx) => {
      const el = partOuterRefs.current.get(item.id);
      if (!el) return;
      tl.to(
        el,
        {
          x: cx - item.x,
          y: cy - item.y,
          scale: 0.25,
          rotation: 0,
          opacity: 0,
          duration: COLLAPSE_TIME,
          ease: EASE_COLLAPSE,
        },
        idx * 0.022
      );
    });
  }, [reducedMotion, layoutItems, viewport.w, viewport.h]);

  const handleCopyBrief = useCallback(async () => {
    const ok = await copyText(model.brief.markdown);
    showFeedback(ok ? 'Copied brief to clipboard' : 'Copy failed — try Download .md');
  }, [model.brief.markdown, showFeedback]);

  const handleDownloadMd = useCallback(() => {
    const blob = new Blob([model.brief.markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clearscope-exploded-brief.md';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showFeedback('Downloaded clearscope-exploded-brief.md');
  }, [model.brief.markdown, showFeedback]);

  const handleExportPdf = useCallback(() => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }, []);

  // Global keyboard shortcuts: Esc zooms out / returns from brief; ArrowLeft/Right hops focused neighbors
  useEffect(() => {
    const onKeyDown = (e) => {
      if (
        isExplodeTransitioning(phaseRef.current) ||
        transitionCurtain.active ||
        replyModalOpen ||
        followUpModalOpen ||
        activeCitation
      ) {
        return;
      }

      if (e.key === 'Escape') {
        if (phaseRef.current === EXPLODE_STATES.FOCUSED) {
          e.preventDefault();
          handleZoomOut();
        } else if (phaseRef.current === EXPLODE_STATES.BRIEF) {
          e.preventDefault();
          handleReturnFromBrief();
        }
        return;
      }

      if (phaseRef.current === EXPLODE_STATES.FOCUSED) {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handleStepNeighbor(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleStepNeighbor(1);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleZoomOut,
    handleReturnFromBrief,
    handleStepNeighbor,
    transitionCurtain.active,
    replyModalOpen,
    followUpModalOpen,
    activeCitation,
  ]);

  const handleMobileAnalyse = triggerExplode;

  const handleMobileStepNeighbor = (delta) => {
    if (!inspectableParts.length) return;
    const curIdx = inspectableParts.findIndex((p) => p.id === focusedPartId);
    const nextIdx = (curIdx + delta + inspectableParts.length) % inspectableParts.length;
    setFocusedPartId(inspectableParts[nextIdx].id);
  };

  // Responsive mobile/tablet view (< MIN_DESKTOP_WIDTH): fully self-contained main view
  if (!isDesktopWide) {
    return (
      <div
        data-explode-phase={phase}
        className="explode-root relative min-h-dvh w-full max-w-full flex flex-col justify-between overflow-x-clip pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.875rem,env(safe-area-inset-left))] pr-[max(0.875rem,env(safe-area-inset-right))] sm:pt-[max(1.25rem,env(safe-area-inset-top))] sm:pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))]"
      >
        {showIntro && (
          <KineticIntro
            key={introRunKey}
            onComplete={handleIntroComplete}
          />
        )}
        {!showIntro && transitionCurtain.active && (
          <KineticIntro
            key={`analyse-${transitionCurtain.runKey}`}
            mode="transition"
            ready={transitionCurtain.ready}
            onCovered={handleTransitionCurtainCovered}
            onComplete={handleTransitionCurtainComplete}
          />
        )}
        <ParticleWaveBackground />
        <div aria-hidden="true" className="fixed inset-0 explode-vignette pointer-events-none z-[1]" />

        {phase !== EXPLODE_STATES.FOCUSED && (
          <header className="relative z-20 flex items-center justify-between gap-2 pt-0.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                setFocusedPartId(null);
                setPhase(EXPLODE_STATES.IDLE);
              }}
              className="inline-flex items-center gap-2 min-w-0 shrink text-left"
            >
              <BrandGlyph className="h-5 w-5 min-[380px]:h-6 min-[380px]:w-6 shrink-0" />
              <span className="font-sans text-[16px] min-[380px]:text-[18px] font-semibold tracking-tight text-[#F5F2EB] truncate">
                ClearScope
              </span>
            </button>

            <div className="flex items-center gap-1.5 min-[380px]:gap-2 shrink-0">
              <Link
                to="/history"
                data-testid="home-history-btn"
                className="explode-hud-chip inline-flex items-center justify-center rounded px-2.5 min-[380px]:px-3.5 py-2 min-h-[38px] font-sans text-[13px] min-[380px]:text-[14px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors shrink-0 whitespace-nowrap"
              >
                History
              </Link>
              <Link
                to="/auth"
                data-testid="home-auth-btn"
                className="explode-hud-chip inline-flex items-center justify-center rounded px-2.5 min-[380px]:px-3.5 py-2 min-h-[38px] max-w-[92px] min-[380px]:max-w-none font-sans text-[13px] min-[380px]:text-[14px] font-medium text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors shrink-0 whitespace-nowrap"
              >
                <span className="truncate">{mobileAuthLabel}</span>
              </Link>
            </div>
          </header>
        )}

        {phase === EXPLODE_STATES.IDLE && (
          <main className="relative z-10 my-auto py-3 sm:py-4 [@media(max-height:520px)]:py-2">
            <h1 className="font-sans text-[23px] min-[380px]:text-[26px] [@media(max-height:500px)]:text-[21px] leading-[1.16] font-bold tracking-[-0.025em] text-[#F5F2EB] mb-1.5 sm:mb-2 text-left">
              Turn vague client requests into clear decisions.
            </h1>
            <p className="text-[14px] sm:text-[14.5px] leading-relaxed text-[#C9C4BA] mb-3.5 sm:mb-5 [@media(max-height:500px)]:mb-3 text-left">
              Paste any brief to flag vague wording, uncover missing requirements, and export a source-verified brief.
            </p>
            <article className="relative explode-glass border border-[#F5F2EB]/[0.12] rounded-xl p-4 min-[380px]:p-5 sm:p-6 [@media(max-height:500px)]:p-3.5 text-left">
              <header className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
                <span className="font-sans text-[12px] font-medium uppercase tracking-[0.14em] text-[#969188]">
                  ORIGINAL CLIENT MESSAGE
                </span>
                {text.length > 3000 && (
                  <span
                    className={`font-mono-stitch text-[12px] tabular-nums ${
                      text.length >= MAX_PROMPT_CHARS ? 'text-[#FF4D2A]' : 'text-[#969188]'
                    }`}
                  >
                    {text.length.toLocaleString()} / {MAX_PROMPT_CHARS.toLocaleString()}
                  </span>
                )}
              </header>

              <label htmlFor="explode-prompt-input" className="sr-only">
                Original client message
              </label>
              <textarea
                ref={promptInputRef}
                id="explode-prompt-input"
                rows={3}
                maxLength={MAX_PROMPT_CHARS}
                value={text}
                onChange={(e) => handleChangeText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    handleMobileAnalyse();
                  }
                }}
                placeholder="Paste any client message to analyse it..."
                className="w-full min-h-[96px] [@media(max-height:500px)]:min-h-[68px] sm:min-h-[112px] resize-none bg-transparent border-0 p-0 mb-3.5 sm:mb-5 text-[18px] min-[380px]:text-[20px] font-medium leading-snug tracking-[-0.015em] text-[#F5F2EB] focus:ring-0 focus:outline-none placeholder:text-[#969188]"
              />

              <div className="space-y-4 pt-4 border-t border-[#F5F2EB]/[0.12]">
                {alertMessage && (
                  <div
                    role="alert"
                    data-testid="analyze-status-alert"
                    className="rounded-md border border-[#FF4D2A]/70 bg-[#FF4D2A]/10 px-3.5 py-2.5 text-[13px] text-[#FF4D2A]"
                  >
                    {alertMessage}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#969188]">
                  <span className="mr-0.5">Samples:</span>
                  {EXPLODE_SAMPLES.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => handleSelectSample(s.sample)}
                      className="px-3 py-1.5 rounded-lg border border-[#F5F2EB]/[0.14] bg-[#1C1C21]/45 text-[13px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.28] hover:bg-[#1C1C21]/80 transition-colors"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <button
                  id="explode-analyse-btn"
                  type="button"
                  disabled={!text.trim() || isAnalysing || rateLimitActive}
                  onClick={handleMobileAnalyse}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] rounded-lg bg-[#FF4D2A] text-[#0C0C0E] font-sans text-[15px] font-semibold hover:bg-[#FF6647] disabled:bg-[#232328] disabled:text-[#8A857C] disabled:cursor-not-allowed transition-colors"
                >
                  <span>
                    {rateLimitActive
                      ? `Try again in ${rateLimitSeconds}s`
                      : isAnalysing
                        ? 'Analysing…'
                        : 'Analyse'}
                  </span>
                  <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4" aria-hidden="true">
                    <path
                      d="M4.5 10H15.5M15.5 10L11 5.5M15.5 10L11 14.5"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>
            </article>
          </main>
        )}

        {phase === EXPLODE_STATES.EXPLODED && (
          <main className="relative z-10 flex-1 py-4 space-y-4">
            {/* Compact Mobile Clarity Summary */}
            <div className="explode-glass rounded-md border border-[#F5F2EB]/[0.13] p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#FF4D2A]">
                    CLARITY
                  </div>
                  <div className="font-mono-stitch text-[26px] font-bold text-[#F5F2EB] tabular-nums leading-tight">
                    {model.clarityScore}%
                  </div>
                  <div className="mt-1 text-[13px] text-[#C9C4BA]">
                    <span className="text-[#FF4D2A]">
                      <span className="font-mono-stitch tabular-nums">{model.counts.vague}</span> unclear
                    </span>{' '}
                    ·{' '}
                    <span className="text-[#4ADE80]">
                      <span className="font-mono-stitch tabular-nums">{model.counts.clear}</span> confirmed
                    </span>{' '}
                    ·{' '}
                    <span>
                      <span className="font-mono-stitch tabular-nums">{model.counts.missing}</span> missing
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPhase(EXPLODE_STATES.IDLE)}
                  className="explode-hud-chip rounded px-3.5 py-2 min-h-[38px] font-sans text-[14px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.26] transition-colors shrink-0"
                >
                  Edit ↺
                </button>
              </div>

              <div className="pt-3 border-t border-[#F5F2EB]/[0.13] space-y-2.5">
                <ProjectTypeChips
                  detectedTypes={detectedTypes}
                  selectedTypes={effectiveSelectedTypes}
                  detectionConfidence={detectionConfidence}
                  isOverridden={isTypeOverridden}
                  customProjectType={customProjectType}
                  isSuggestingCustom={isSuggestingCustom}
                  onToggleType={handleToggleProjectType}
                  onSetCustomProjectType={handleSetCustomProjectType}
                  onResetToDetected={handleResetProjectTypes}
                />
                {alertMessage && (
                  <div
                    role="alert"
                    data-testid="analyze-status-alert"
                    className="rounded-md border border-[#FF4D2A]/70 bg-[#FF4D2A]/10 px-3.5 py-2 text-[13px] text-[#FF4D2A]"
                  >
                    {alertMessage}
                  </div>
                )}
              </div>
            </div>

            {/* Interactive Extracted Parts grouped under From Message, Universal, and <Type> specific */}
            <div className="space-y-4" data-testid="mobile-exploded-parts">
              {model.wordParts.length > 0 && (
                <section className="space-y-2.5" aria-label="From client message">
                  <h2 className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#969188] px-0.5">
                    From message
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {model.wordParts.map((part) => {
                      const isVague = part.status === 'VAGUE';
                      const isClear = part.status === 'CLEAR';
                      const isTooltipActive = mobileTooltipPartId === part.id;
                      const display = getPartDisplay(part);
                      const borderStyle = isVague
                        ? 'border-[#FF4D2A]/75'
                        : isClear
                          ? 'border-[#22C55E]/70'
                          : 'border-[#F5F2EB]/[0.18] border-dashed';
                      return (
                        <button
                          key={part.id}
                          ref={(el) => {
                            if (el) mobilePartRefs.current.set(part.id, el);
                            else mobilePartRefs.current.delete(part.id);
                          }}
                          type="button"
                          data-explode-part={part.id}
                          aria-expanded={isTooltipActive}
                          onClick={() => {
                            if (mobileTooltipPartId === part.id) {
                              setMobileTooltipPartId(null);
                              setFocusedPartId(part.id);
                              setPhase(EXPLODE_STATES.FOCUSED);
                            } else {
                              setMobileTooltipPartId(part.id);
                            }
                          }}
                          className={`relative w-full explode-glass rounded-md border px-4 py-3.5 text-left transition-colors hover:border-[#FF4D2A] ${isTooltipActive ? 'z-50 border-[#FF4D2A]' : 'z-10'
                            } ${borderStyle}`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span
                              className={`font-mono-stitch text-[11px] tracking-wider ${isVague
                                  ? 'text-[#FF4D2A]'
                                  : isClear
                                    ? 'text-[#4ADE80]'
                                    : 'text-[#C9C4BA]'
                                }`}
                            >
                              {part.category}
                            </span>
                            <span
                              className={`font-sans text-[11px] font-medium uppercase tracking-wider ${
                                isClear
                                  ? 'text-[#4ADE80]'
                                  : isVague
                                    ? 'text-[#FF4D2A]'
                                    : 'text-[#C9C4BA]'
                              }`}
                            >
                              {part.answered ? 'RESOLVED' : part.status}
                            </span>
                          </div>
                          <div className="text-[18px] font-semibold leading-snug tracking-[-0.01em] text-[#F5F2EB] truncate">
                            {display.title}
                          </div>
                          <p className="mt-1 text-[13.5px] text-[#C9C4BA] line-clamp-1">
                            {display.subtitle}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {model.groupedBaseline.map((grp) => (
                <section
                  key={grp.group}
                  data-slot-group={grp.group}
                  aria-label={grp.heading}
                  className="space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <h2 className="font-sans text-[12px] font-semibold uppercase tracking-[0.12em] text-[#FF4D2A]">
                      {grp.heading}
                    </h2>
                    <span className="font-mono-stitch text-[12px] tabular-nums text-[#969188]">
                      {grp.slots.length} {grp.slots.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {grp.slots.map((part) => {
                      const isVague = part.status === 'VAGUE';
                      const isClear = part.status === 'CLEAR';
                      const isTooltipActive = mobileTooltipPartId === part.id;
                      const borderStyle = isVague
                        ? 'border-[#FF4D2A]/75'
                        : isClear
                          ? 'border-[#22C55E]/70'
                          : 'border-[#F5F2EB]/[0.18] border-dashed';
                      return (
                        <button
                          key={part.id}
                          ref={(el) => {
                            if (el) mobilePartRefs.current.set(part.id, el);
                            else mobilePartRefs.current.delete(part.id);
                          }}
                          type="button"
                          data-explode-part={part.id}
                          aria-expanded={isTooltipActive}
                          onClick={() => {
                            if (mobileTooltipPartId === part.id) {
                              setMobileTooltipPartId(null);
                              setFocusedPartId(part.id);
                              setPhase(EXPLODE_STATES.FOCUSED);
                            } else {
                              setMobileTooltipPartId(part.id);
                            }
                          }}
                          className={`relative w-full explode-glass rounded-md border px-4 py-3.5 text-left transition-colors hover:border-[#FF4D2A] ${isTooltipActive ? 'z-50 border-[#FF4D2A]' : 'z-10'
                            } ${borderStyle}`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span
                              className={`font-mono-stitch text-[11px] tracking-wider ${isVague
                                  ? 'text-[#FF4D2A]'
                                  : isClear
                                    ? 'text-[#4ADE80]'
                                    : 'text-[#C9C4BA]'
                                }`}
                            >
                              {part.tag}
                            </span>
                            <span
                              className={`font-sans text-[11px] font-medium uppercase tracking-wider ${
                                isClear
                                  ? 'text-[#4ADE80]'
                                  : isVague
                                    ? 'text-[#FF4D2A]'
                                    : 'text-[#C9C4BA]'
                              }`}
                            >
                              {part.answered ? 'RESOLVED' : part.status}
                            </span>
                          </div>
                          <div className="text-[16px] font-semibold text-[#F5F2EB]">
                            {part.fullLabel || part.label}
                          </div>
                          <p className="mt-1 text-[13.5px] text-[#C9C4BA] line-clamp-1">
                            {part.status === 'CLEAR'
                              ? part.effectiveAnswer || part.answer || part.confirmedQuote || part.reason
                              : part.verification?.status === 'partial'
                                ? part.reason
                                : 'To be confirmed'}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                {replies.length > 0 && (
                  <button
                    id="explode-view-replies-btn"
                    data-testid="explode-view-replies-btn"
                    type="button"
                    onClick={handleViewReplies}
                    className="flex-1 min-w-[130px] inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded border border-[#F5F2EB]/[0.20] bg-[#141417] font-sans text-[14px] font-medium text-[#F5F2EB] hover:border-[#F5F2EB]/[0.35] transition-colors whitespace-nowrap"
                  >
                    <span>Replies</span>
                    <span className="font-mono-stitch text-[12px] px-1.5 py-0.5 rounded bg-[#1C1C21] text-[#F5F2EB] tabular-nums">
                      {replies.length}
                    </span>
                  </button>
                )}
                <button
                  id="explode-paste-reply-btn"
                  data-testid="explode-paste-reply-btn"
                  type="button"
                  onClick={handleOpenNewReplyModal}
                  className="flex-1 min-w-[150px] inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded border border-[#F5F2EB]/[0.20] bg-[#1C1C21] font-sans text-[14px] font-medium text-[#F5F2EB] hover:border-[#FF4D2A]/80 transition-colors whitespace-nowrap"
                >
                  <span>Paste client reply</span>
                </button>
              </div>
              <button
                id="explode-generate-brief-btn"
                type="button"
                onClick={() => setPhase(EXPLODE_STATES.BRIEF)}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded bg-[#FF4D2A] text-[#0C0C0E] font-sans text-[15px] font-semibold hover:bg-[#FF6647] transition-colors"
              >
                <span>Generate brief</span>
                <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4" aria-hidden="true">
                  <path
                    d="M4.5 10H15.5M15.5 10L11 5.5M15.5 10L11 14.5"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </main>
        )}

        {phase === EXPLODE_STATES.EXPLODED && mobileTooltipPart && !anyModalOrIntroOpen && (
          <ExplodeTooltipPortal
            part={mobileTooltipPart}
            anchorEl={mobilePartRefs.current.get(mobileTooltipPart.id) || null}
            vw={viewport.w}
            vh={viewport.h}
            isMobile
          />
        )}

        {phase === EXPLODE_STATES.FOCUSED && focusedPart && (
          <ExplodeFocusPanel
            part={focusedPart}
            partIndex={focusedPartIndex >= 0 ? focusedPartIndex : 0}
            totalParts={inspectableParts.length}
            compactChrome
            onSaveAnswer={handleSaveAnswer}
            onInspectCitation={(cite) => setActiveCitation(cite)}
            onZoomOut={() => {
              setFocusedPartId(null);
              setPhase(EXPLODE_STATES.EXPLODED);
            }}
            onPrevPart={() => handleMobileStepNeighbor(-1)}
            onNextPart={() => handleMobileStepNeighbor(1)}
            disabled={false}
          />
        )}

        {phase === EXPLODE_STATES.BRIEF && (
          <ExplodeBriefCard
            inlineLayout
            model={model}
            feedbackMsg={feedbackMsg}
            onCopyBrief={handleCopyBrief}
            onDownloadMd={handleDownloadMd}
            onExportPdf={handleExportPdf}
            onOpenFollowUp={() => setFollowUpModalOpen(true)}
            onBackToExploded={() => setPhase(EXPLODE_STATES.EXPLODED)}
            onStartOver={() => {
              setFocusedPartId(null);
              setPhase(EXPLODE_STATES.IDLE);
            }}
            onOpenReplyModal={handleOpenNewReplyModal}
            onInspectCitation={(cite) => setActiveCitation(cite)}
          />
        )}

        <Suspense fallback={null}>
          {followUpModalOpen && (
            <FollowUpComposerModal
              open={followUpModalOpen}
              model={model}
              onCopied={showFeedback}
              onClose={() => setFollowUpModalOpen(false)}
            />
          )}

          {replyModalOpen && (
            <ClientReplyModal
              open={replyModalOpen}
              model={modelForReplyModal}
              turn={replies.length + 1}
              editingReply={editingReply}
              existingReplies={replies}
              backendOnline={Boolean(serverHealth?.ok)}
              onApply={handleApplyRescan}
              onClose={() => {
                setEditingReply(null);
                setReplyModalOpen(false);
              }}
            />
          )}

          {activeCitation && (
            <ReplyProvenanceModal
              citation={activeCitation}
              replies={replies}
              allCitations={allBriefCitations}
              onEditReply={handleEditReply}
              onClose={() => setActiveCitation(null)}
            />
          )}
        </Suspense>

        <PrintableBrief model={model} />

        <div aria-hidden="true" className="h-2" />
      </div>
    );
  }

  const showStageParts =
    phase === EXPLODE_STATES.EXPLODING ||
    phase === EXPLODE_STATES.EXPLODED ||
    phase === EXPLODE_STATES.ZOOMING ||
    phase === EXPLODE_STATES.FOCUSED ||
    phase === EXPLODE_STATES.ZOOMING_OUT ||
    phase === EXPLODE_STATES.COLLAPSING ||
    phase === EXPLODE_STATES.REASSEMBLING;

  const showStageLines =
    phase === EXPLODE_STATES.EXPLODING || phase === EXPLODE_STATES.EXPLODED;

  const showBottomDock =
    phase === EXPLODE_STATES.EXPLODING ||
    phase === EXPLODE_STATES.EXPLODED ||
    phase === EXPLODE_STATES.ZOOMING_OUT;

  return (
    <div
      data-explode-phase={phase}
      onMouseDown={handleStageMouseDown}
      onPointerDown={handleStagePointerDown}
      onWheel={handleStageWheel}
      style={{
        cursor: isDraggingCanvas
          ? 'grabbing'
          : isCanvasScrollable && phase === EXPLODE_STATES.EXPLODED
            ? 'grab'
            : undefined,
      }}
      className="explode-root fixed inset-0 w-full h-dvh overflow-hidden selection:bg-primary selection:text-on-primary"
    >
      {showIntro && (
        <KineticIntro
          key={introRunKey}
          onComplete={handleIntroComplete}
        />
      )}
      {!showIntro && transitionCurtain.active && (
        <KineticIntro
          key={`analyse-${transitionCurtain.runKey}`}
          mode="transition"
          ready={transitionCurtain.ready}
          onCovered={handleTransitionCurtainCovered}
          onComplete={handleTransitionCurtainComplete}
        />
      )}

      {/* Background: 3D particle wave mesh + subtle optical vignette */}
      <ParticleWaveBackground />
      <div aria-hidden="true" className="fixed inset-0 explode-vignette pointer-events-none z-[1]" />

      {/* Technical HUD Framing & Live Overlays */}
      <ExplodeHudOverlay
        phase={phase}
        model={model}
        hoveredPart={hoveredPart}
        focusedPart={focusedPart}
        soundOn={soundOn}
        disabled={isTransitioning || transitionCurtain.active}
        onToggleSound={handleToggleSound}
        onGenerateBrief={handleGenerateBrief}
        onOpenReplyModal={handleOpenNewReplyModal}
        onViewReplies={handleViewReplies}
        replyCount={replies.length}
        onResetToStart={handleReassemble}
        showBottomDock={showBottomDock}
        detectedTypes={detectedTypes}
        selectedTypes={effectiveSelectedTypes}
        detectionConfidence={detectionConfidence}
        isTypeOverridden={isTypeOverridden}
        customProjectType={customProjectType}
        isSuggestingCustom={isSuggestingCustom}
        onToggleProjectType={handleToggleProjectType}
        onSetCustomProjectType={handleSetCustomProjectType}
        onResetProjectTypes={handleResetProjectTypes}
        alertMessage={alertMessage}
        showFirstUseGuide={!guideDismissed}
        onDismissGuide={handleDismissGuide}
        isCanvasScrollable={isCanvasScrollable}
      />

      {phase === EXPLODE_STATES.EXPLODED && isCanvasScrollable && (
        <ExplodeCanvasScrollbar
          scrollX={scrollX}
          maxScrollX={maxScrollX}
          viewportWidth={viewport.w}
          canvasWidth={canvasWidth}
          onScrollChange={setScrollX}
          disabled={isTransitioning || transitionCurtain.active}
        />
      )}

      {/* =====================================================================
          1. START STATE: Single Centered Prompt Bar
         ===================================================================== */}
      {phase === EXPLODE_STATES.IDLE && (
        <main className="fixed inset-0 z-20 flex flex-col items-center justify-center px-6 sm:px-8 pt-14 pb-6">
          <div className="w-full max-w-[780px]">
            <h1 className="font-sans text-[26px] lg:text-[32px] leading-[1.15] font-bold tracking-[-0.028em] text-[#F5F2EB] mb-2.5 text-left lg:whitespace-nowrap">
              Turn vague client requests into clear decisions.
            </h1>
            <p className="text-[14px] sm:text-[14.5px] leading-relaxed text-[#C9C4BA] mb-5 text-left lg:whitespace-nowrap">
              Paste any client brief to flag vague wording, uncover missing requirements, and export a source-verified brief.
            </p>
            <article className="relative explode-glass border border-[#F5F2EB]/[0.12] rounded-xl p-6 sm:p-7 text-left">
              <header className="flex items-center justify-between mb-3.5">
                <span className="font-sans text-[12px] sm:text-[13px] font-medium uppercase tracking-[0.14em] text-[#969188]">
                  ORIGINAL CLIENT MESSAGE
                </span>
                {text.length > 3000 && (
                  <span
                    className={`font-mono-stitch text-[12px] sm:text-[13px] tabular-nums ${
                      text.length >= MAX_PROMPT_CHARS ? 'text-[#FF4D2A]' : 'text-[#969188]'
                    }`}
                  >
                    {text.length.toLocaleString()} / {MAX_PROMPT_CHARS.toLocaleString()}
                  </span>
                )}
              </header>

              <label htmlFor="explode-prompt-input" className="sr-only">
                Original client message
              </label>
              <textarea
                ref={promptInputRef}
                id="explode-prompt-input"
                rows={3}
                maxLength={MAX_PROMPT_CHARS}
                value={text}
                onChange={(e) => handleChangeText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    triggerExplode();
                  }
                }}
                placeholder="Paste any client message to explode it into parts..."
                className="w-full min-h-[124px] resize-none bg-transparent border-0 p-0 mb-4 text-xl sm:text-[24px] font-medium leading-snug tracking-[-0.02em] text-[#F5F2EB] focus:ring-0 focus:outline-none placeholder:text-[#969188]"
              />

              {alertMessage && (
                <div
                  role="alert"
                  data-testid="analyze-status-alert"
                  className="mb-4 rounded-md border border-[#FF4D2A]/70 bg-[#FF4D2A]/10 px-4 py-3 text-[14px] text-[#FF4D2A]"
                >
                  {alertMessage}
                </div>
              )}

              <div className="flex items-center justify-between gap-4 pt-5 border-t border-[#F5F2EB]/[0.12]">
                <div className="flex flex-wrap items-center gap-2 text-[14px] text-[#969188]">
                  <span className="mr-1">Samples:</span>
                  {EXPLODE_SAMPLES.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => handleSelectSample(s.sample)}
                      className="px-3.5 py-1.5 rounded-lg border border-[#F5F2EB]/[0.14] bg-[#1C1C21]/45 text-[13.5px] font-medium text-[#C9C4BA] hover:text-[#F5F2EB] hover:border-[#F5F2EB]/[0.28] hover:bg-[#1C1C21]/80 transition-colors"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <button
                  id="explode-analyse-btn"
                  type="button"
                  disabled={!text.trim() || isTransitioning || isAnalysing || rateLimitActive}
                  onClick={triggerExplode}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 min-h-[46px] rounded-lg bg-[#FF4D2A] text-[#0C0C0E] font-sans text-[15px] sm:text-[16px] font-semibold hover:bg-[#FF6647] disabled:bg-[#232328] disabled:text-[#8A857C] disabled:cursor-not-allowed transition-colors shrink-0"
                >
                  <span>
                    {rateLimitActive
                      ? `Try again in ${rateLimitSeconds}s`
                      : isAnalysing
                        ? 'Analysing…'
                        : 'Analyse'}
                  </span>
                  <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4" aria-hidden="true">
                    <path
                      d="M4.5 10H15.5M15.5 10L11 5.5M15.5 10L11 14.5"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>
            </article>
          </div>
        </main>
      )}

      {/* =====================================================================
          2. SINGLE CAMERA STAGE (SVG overlay + all floating parts)
         ===================================================================== */}
      {showStageParts && (
        <div
          ref={stageRef}
          data-testid="explode-stage"
          data-canvas-width={canvasWidth}
          style={{
            width: `${canvasWidth}px`,
            height: `${viewport.h}px`,
            transformOrigin: '0 0',
            willChange: 'transform',
          }}
          className="fixed top-0 left-0 z-10"
        >
          {/* Dashed reading-order arcs, dock tethers & hover leader callout */}
          <ExplodeStageSvg
            parts={model.parts}
            layoutMap={layoutMap}
            vw={viewport.w}
            vh={viewport.h}
            canvasW={canvasWidth}
            hoveredPartId={phase === EXPLODE_STATES.EXPLODED ? hoveredPartId : null}
            visible={showStageLines}
            drawTrigger={drawTrigger}
            reducedMotion={reducedMotion}
          />

          {/* Floating Exploded Parts */}
          {model.parts.map((part) => {
            const pos = layoutMap.get(part.id);
            if (!pos) return null;

            const display = getPartDisplay(part);
            const isHovered = phase === EXPLODE_STATES.EXPLODED && hoveredPartId === part.id;
            const isDimmed =
              phase === EXPLODE_STATES.EXPLODED &&
              hoveredPartId !== null &&
              hoveredPartId !== part.id;

            const isVague = part.status === 'VAGUE';
            const isClear = part.status === 'CLEAR';
            const isMissing = part.status === 'MISSING';

            const borderStyle = isVague
              ? isHovered
                ? 'border-[#FF4D2A]'
                : 'border-[#FF4D2A]/75'
              : isClear
                ? isHovered
                  ? 'border-[#22C55E]'
                  : 'border-[#22C55E]/70'
                : isHovered
                  ? 'border-[#F5F2EB]/65 border-dashed'
                  : 'border-[#F5F2EB]/[0.20] border-dashed';

            const bracketColor = isVague
              ? 'border-[#FF4D2A]'
              : isClear
                ? 'border-[#22C55E]'
                : 'border-[#C9C4BA]/60';

            const bracketOffset = isHovered ? '-8px' : '-13px';

            return (
              <div
                key={part.id}
                ref={(el) => {
                  if (el) partOuterRefs.current.set(part.id, el);
                  else partOuterRefs.current.delete(part.id);
                }}
                data-explode-part-wrap={part.id}
                className="explode-part-wrap"
                style={{
                  position: 'absolute',
                  left: `${pos.x - pos.w / 2}px`,
                  top: `${pos.y - pos.h / 2}px`,
                  width: `${pos.w}px`,
                  height: `${pos.h}px`,
                  zIndex: isHovered ? 50 : 12,
                  willChange: 'transform, opacity',
                }}
              >
                {/* Inner 60fps drift wrapper */}
                <div
                  ref={(el) => {
                    if (el) partDriftRefs.current.set(part.id, el);
                    else partDriftRefs.current.delete(part.id);
                  }}
                  style={{ willChange: 'transform' }}
                  className="w-full h-full"
                >
                  <button
                    type="button"
                    data-explode-part={part.id}
                    data-part-kind={part.kind}
                    data-part-status={part.status}
                    tabIndex={phase === EXPLODE_STATES.EXPLODED ? 0 : -1}
                    disabled={phase !== EXPLODE_STATES.EXPLODED}
                    aria-label={`${part.category}, ${display.title}, ${part.answered ? 'RESOLVED' : part.status}. ${display.subtitle}. Press Enter to inspect.`}
                    onMouseEnter={() => handleHoverPartEnter(part.id)}
                    onMouseLeave={() => handleHoverPartLeave(part.id)}
                    onFocus={() => handleHoverPartEnter(part.id)}
                    onBlur={() => handleHoverPartLeave(part.id)}
                    onClick={() => handleZoomIn(part.id)}
                    style={{
                      opacity: isDimmed ? 0.35 : 1,
                    }}
                    className="explode-part-btn relative w-full h-full text-left focus:outline-none"
                  >
                    {/* Visual glass chip with gentle transform-only scale-on-hover */}
                    <div
                      style={{
                        transform: isHovered ? 'scale(1.04)' : 'scale(1)',
                      }}
                      className={`explode-part-card relative w-full h-full explode-glass rounded-md border ${
                        pos.h <= 72 ? 'px-2.5 py-1.5' : 'px-3 py-2'
                      } flex flex-col justify-between overflow-hidden ${borderStyle}`}
                    >
                      {/* Gentle orange scanning pulse ring for VAGUE parts */}
                      {isVague && (
                        <span
                          aria-hidden="true"
                          className="explode-vague-pulse-ring pointer-events-none absolute -inset-[1px] rounded-md border border-primary/80"
                        />
                      )}

                      {/* Hover-only curved outer corner brackets (concentric with rounded-md card) */}
                      <span
                        aria-hidden="true"
                        style={{
                          opacity: isHovered ? 1 : 0,
                          transform: `translate3d(${bracketOffset}, ${bracketOffset}, 0)`,
                        }}
                        className={`explode-bracket-corner pointer-events-none absolute top-0 left-0 w-4 h-4 rounded-tl-[14px] border-t-[1.5px] border-l-[1.5px] ${bracketColor}`}
                      />
                      <span
                        aria-hidden="true"
                        style={{
                          opacity: isHovered ? 1 : 0,
                          transform: `translate3d(calc(-1 * ${bracketOffset}), ${bracketOffset}, 0)`,
                        }}
                        className={`explode-bracket-corner pointer-events-none absolute top-0 right-0 w-4 h-4 rounded-tr-[14px] border-t-[1.5px] border-r-[1.5px] ${bracketColor}`}
                      />
                      <span
                        aria-hidden="true"
                        style={{
                          opacity: isHovered ? 1 : 0,
                          transform: `translate3d(${bracketOffset}, calc(-1 * ${bracketOffset}), 0)`,
                        }}
                        className={`explode-bracket-corner pointer-events-none absolute bottom-0 left-0 w-4 h-4 rounded-bl-[14px] border-b-[1.5px] border-l-[1.5px] ${bracketColor}`}
                      />
                      <span
                        aria-hidden="true"
                        style={{
                          opacity: isHovered ? 1 : 0,
                          transform: `translate3d(calc(-1 * ${bracketOffset}), calc(-1 * ${bracketOffset}), 0)`,
                        }}
                        className={`explode-bracket-corner pointer-events-none absolute bottom-0 right-0 w-4 h-4 rounded-br-[14px] border-b-[1.5px] border-r-[1.5px] ${bracketColor}`}
                      />

                      {/* Mono ID Tag row */}
                      <div className="flex items-center justify-between gap-1.5 leading-none">
                        <span
                          className={`font-mono-stitch text-[10.5px] tracking-wider ${isVague
                              ? 'text-[#FF4D2A]'
                              : isClear
                                ? 'text-[#4ADE80]'
                                : 'text-[#C9C4BA]'
                            }`}
                        >
                          {part.tag}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`w-1.5 h-1.5 rounded-none ${isVague
                              ? 'bg-[#FF4D2A]'
                              : isClear
                                ? 'bg-[#22C55E]'
                                : 'bg-[#C9C4BA]/60'
                            }`}
                        />
                      </div>

                      {/* Word / Area Main Label */}
                      <div
                        className={`truncate ${part.kind === 'word'
                            ? pos.h <= 70
                              ? 'text-[15px] font-semibold leading-[20px] tracking-[-0.015em] text-[#F5F2EB]'
                              : 'text-[17px] font-semibold leading-[22px] tracking-[-0.015em] text-[#F5F2EB]'
                            : pos.h <= 70
                              ? 'text-[13.5px] leading-[19px] font-semibold text-[#F5F2EB]'
                              : 'text-[14.5px] leading-[20px] font-semibold text-[#F5F2EB]'
                          }`}
                      >
                        {display.title}
                      </div>

                      {/* Category / Status Footer */}
                      <div className="flex items-center justify-between gap-1 font-sans text-[10.5px] leading-none font-medium tracking-[0.06em] uppercase text-[#C9C4BA]">
                        <span className="truncate">
                          {display.footerLabel}
                        </span>
                        <span
                          className={
                            isClear
                              ? 'text-[#4ADE80]'
                              : isVague
                                ? 'text-[#FF4D2A]'
                                : isMissing
                                  ? 'text-[#969188]'
                                  : ''
                          }
                        >
                          {part.answered ? 'RESOLVED' : part.status}
                        </span>
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Portal tooltip rendered directly on document.body (z-index: 9999, pointer-events: none) */}
      {phase === EXPLODE_STATES.EXPLODED && hoveredPart && !anyModalOrIntroOpen && (
        <ExplodeTooltipPortal
          part={hoveredPart}
          anchorEl={partOuterRefs.current.get(hoveredPart.id) || null}
          fallbackPos={layoutMap.get(hoveredPart.id) || null}
          layoutMap={layoutMap}
          scrollX={scrollX}
          vw={viewport.w}
          vh={viewport.h}
          isMobile={false}
        />
      )}

      {/* =====================================================================
          3. ZOOMED-IN FOCUS INSPECTOR PANEL
         ===================================================================== */}
      {phase === EXPLODE_STATES.FOCUSED && focusedPart && (
        <ExplodeFocusPanel
          part={focusedPart}
          partIndex={focusedPartIndex}
          totalParts={model.parts.length}
          onSaveAnswer={handleSaveAnswer}
          onInspectCitation={(cite) => setActiveCitation(cite)}
          onZoomOut={handleZoomOut}
          onPrevPart={() => handleStepNeighbor(-1)}
          onNextPart={() => handleStepNeighbor(1)}
          disabled={isTransitioning}
        />
      )}

      {/* =====================================================================
          5. COLLAPSED PROJECT BRIEF CARD
         ===================================================================== */}
      {phase === EXPLODE_STATES.BRIEF && (
        <ExplodeBriefCard
          model={model}
          feedbackMsg={feedbackMsg}
          onCopyBrief={handleCopyBrief}
          onDownloadMd={handleDownloadMd}
          onExportPdf={handleExportPdf}
          onOpenFollowUp={() => setFollowUpModalOpen(true)}
          onBackToExploded={handleReturnFromBrief}
          onStartOver={handleReassemble}
          onOpenReplyModal={handleOpenNewReplyModal}
          onInspectCitation={(cite) => setActiveCitation(cite)}
        />
      )}

      <Suspense fallback={null}>
        {followUpModalOpen && (
          <FollowUpComposerModal
            open={followUpModalOpen}
            model={model}
            onCopied={showFeedback}
            onClose={() => setFollowUpModalOpen(false)}
          />
        )}

        {replyModalOpen && (
          <ClientReplyModal
            open={replyModalOpen}
            model={modelForReplyModal}
            turn={replies.length + 1}
            editingReply={editingReply}
            existingReplies={replies}
            backendOnline={Boolean(serverHealth?.ok)}
            onApply={handleApplyRescan}
            onClose={() => {
              setEditingReply(null);
              setReplyModalOpen(false);
            }}
          />
        )}

        {activeCitation && (
          <ReplyProvenanceModal
            citation={activeCitation}
            replies={replies}
            allCitations={allBriefCitations}
            onEditReply={handleEditReply}
            onClose={() => setActiveCitation(null)}
          />
        )}
      </Suspense>

      <PrintableBrief model={model} />
    </div>
  );
}

