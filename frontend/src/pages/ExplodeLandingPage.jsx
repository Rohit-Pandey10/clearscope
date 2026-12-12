import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import gsap from 'gsap';
import { useScope } from '../context/ScopeContext.jsx';
import { analyze as apiAnalyze } from '../api.js';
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
  MIN_DESKTOP_WIDTH,
  REASSEMBLE_TIME,
  STAGGER_TIME,
  ZOOM_OUT_TIME,
  ZOOM_TIME,
} from '../components/explode/explodeConfig.js';
import { buildExplodedModel } from '../components/explode/explodeParts.js';
import { computeExplodedLayout } from '../components/explode/explodeLayout.js';
import { ExplodeTelemetryAudio } from '../components/explode/explodeAudio.js';
import { ExplodeStageSvg } from '../components/explode/ExplodeStageSvg.jsx';
import { ExplodeHudOverlay } from '../components/explode/ExplodeHudOverlay.jsx';
import { ExplodeFocusPanel } from '../components/explode/ExplodeFocusPanel.jsx';
import { ExplodeBriefCard } from '../components/explode/ExplodeBriefCard.jsx';
import { KineticIntro, shouldPlayIntro } from '../components/KineticIntro.jsx';
import { ParticleWaveBackground } from '../components/ParticleWaveBackground.jsx';
import '../styles/explode.css';

export default function ExplodeLandingPage() {
  const { serverHealth } = useScope();
  const location = useLocation();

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
  const [text, setText] = useState(EXPLODE_DEFAULT_MESSAGE);
  const [rawApiData, setRawApiData] = useState(null);
  const [wordAnswers, setWordAnswers] = useState({});
  const [baselineAnswers, setBaselineAnswers] = useState({});

  // State machine
  const [phase, setPhase] = useState(EXPLODE_STATES.IDLE);
  const [hoveredPartId, setHoveredPartId] = useState(null);
  const [focusedPartId, setFocusedPartId] = useState(null);
  const [drawTrigger, setDrawTrigger] = useState(0);
  const [soundOn, setSoundOn] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Refs for single stage camera, part wrappers, idle drift inner wrappers, timelines & audio
  const stageRef = useRef(null);
  const partOuterRefs = useRef(new Map());
  const partDriftRefs = useRef(new Map());
  const promptInputRef = useRef(null);
  const activeTlRef = useRef(null);
  const audioRef = useRef(null);
  const abortRef = useRef(null);
  const feedbackTimerRef = useRef(null);
  const phaseRef = useRef(phase);
  const hoveredIdRef = useRef(hoveredPartId);

  phaseRef.current = phase;
  hoveredIdRef.current = hoveredPartId;

  const isDesktopWide = viewport.w >= MIN_DESKTOP_WIDTH;
  const isTransitioning = isExplodeTransitioning(phase);

  // Dynamic exploded parts model (reuses existing ClearScope analyzer + Hinglish rules)
  const model = useMemo(
    () =>
      buildExplodedModel({
        rawText: text,
        rawApiData,
        wordAnswers,
        baselineAnswers,
      }),
    [text, rawApiData, wordAnswers, baselineAnswers]
  );

  // Deterministic overlap-free layout recomputed cleanly on part count or viewport resize
  const layoutItems = useMemo(
    () => computeExplodedLayout(model.parts, viewport.w, viewport.h),
    [model.parts, viewport.w, viewport.h]
  );

  const layoutMap = useMemo(() => {
    const map = new Map();
    for (const item of layoutItems) map.set(item.id, item);
    return map;
  }, [layoutItems]);

  const hoveredPart = useMemo(
    () => model.parts.find((p) => p.id === hoveredPartId) || null,
    [model.parts, hoveredPartId]
  );
  const focusedPartIndex = useMemo(
    () => model.parts.findIndex((p) => p.id === focusedPartId),
    [model.parts, focusedPartId]
  );
  const focusedPart = focusedPartIndex >= 0 ? model.parts[focusedPartIndex] : null;

  // Document title & audio lifecycle
  useEffect(() => {
    document.title = 'ClearScope — The Exploded Prompt';
    audioRef.current = new ExplodeTelemetryAudio();
    return () => {
      activeTlRef.current?.kill();
      audioRef.current?.dispose();
      abortRef.current?.abort();
      clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  // Resize listener (recomputes layout & keeps camera centered if focused)
  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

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

  // 60fps gentle idle float rAF loop (pauses when tab hidden, focused, or prefers-reduced-motion)
  useEffect(() => {
    if (reducedMotion || phase !== EXPLODE_STATES.EXPLODED) {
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
  }, [phase, layoutItems, reducedMotion]);

  // Optional live backend analysis enhancement when server is reachable
  const runLiveBackendCheck = useCallback(
    async (rawText) => {
      if (!serverHealth?.ok) return;
      const clean = (rawText || '').trim();
      if (!clean) return;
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

  const handleChangeText = useCallback((val) => {
    setText(val);
    setRawApiData(null);
    setWordAnswers({});
    setBaselineAnswers({});
  }, []);

  const handleSelectSample = useCallback((sample) => {
    setText(sample);
    setRawApiData(null);
    setWordAnswers({});
    setBaselineAnswers({});
    promptInputRef.current?.focus();
  }, []);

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

  // Transition: IDLE (or BRIEF) -> EXPLODING -> EXPLODED
  const triggerExplode = useCallback(() => {
    if (isExplodeTransitioning(phaseRef.current)) return;

    runLiveBackendCheck(text);
    setHoveredPartId(null);
    setFocusedPartId(null);
    audioRef.current?.playExplode();

    activeTlRef.current?.kill();

    if (stageRef.current) {
      gsap.set(stageRef.current, { x: 0, y: 0, scale: 1 });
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
      const cx = viewport.w / 2;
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
  }, [text, runLiveBackendCheck, reducedMotion, layoutItems, viewport.w, viewport.h]);

  // Transition: EXPLODED -> REASSEMBLING -> IDLE (clicking bottom-center ORIGINAL MESSAGE dock)
  const handleReassemble = useCallback(() => {
    if (isExplodeTransitioning(phaseRef.current)) return;
    if (phaseRef.current === EXPLODE_STATES.IDLE) return;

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

    const cx = viewport.w / 2;
    const cy = viewport.h / 2;

    const tl = gsap.timeline({
      onComplete: () => {
        activeTlRef.current = null;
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

    if (reducedMotion) {
      if (stageRef.current) gsap.set(stageRef.current, { x: 0, y: 0, scale: 1 });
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
          x: 0,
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
  }, [reducedMotion, layoutItems]);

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

  // Save an answer for either a Word part or Baseline part (updates V score, gauge & counters live)
  const handleSaveAnswer = useCallback((part, answerValue) => {
    const clean = (answerValue || '').trim();
    if (part.kind === 'word') {
      setWordAnswers((prev) => {
        const next = { ...prev };
        if (clean) next[part.answerKey] = clean;
        else delete next[part.answerKey];
        return next;
      });
    } else {
      setBaselineAnswers((prev) => {
        const next = { ...prev };
        if (clean) next[part.answerKey] = clean;
        else delete next[part.answerKey];
        return next;
      });
    }
    if (clean) {
      audioRef.current?.playConfirm();
    }
  }, []);

  // Transition: EXPLODED -> COLLAPSING -> BRIEF
  const handleGenerateBrief = useCallback(() => {
    if (phaseRef.current !== EXPLODE_STATES.EXPLODED) return;

    setHoveredPartId(null);
    setFocusedPartId(null);
    audioRef.current?.playConfirm();
    activeTlRef.current?.kill();

    if (reducedMotion) {
      setPhase(EXPLODE_STATES.BRIEF);
      return;
    }

    setPhase(EXPLODE_STATES.COLLAPSING);

    const cx = viewport.w / 2;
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

  // Global keyboard shortcuts: Esc zooms out / returns from brief; ArrowLeft/Right hops focused neighbors
  useEffect(() => {
    const onKeyDown = (e) => {
      if (isExplodeTransitioning(phaseRef.current)) return;

      if (e.key === 'Escape') {
        if (phaseRef.current === EXPLODE_STATES.FOCUSED) {
          e.preventDefault();
          handleZoomOut();
        } else if (phaseRef.current === EXPLODE_STATES.BRIEF) {
          e.preventDefault();
          triggerExplode();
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
  }, [handleZoomOut, triggerExplode, handleStepNeighbor]);

  // Desktop-only guard (< MIN_DESKTOP_WIDTH)
  if (!isDesktopWide) {
    return (
      <div className="explode-root relative min-h-dvh flex items-center justify-center p-6 text-center overflow-hidden">
        {showIntro && (
          <KineticIntro
            key={introRunKey}
            onComplete={handleIntroComplete}
          />
        )}
        <ParticleWaveBackground />
        <div aria-hidden="true" className="fixed inset-0 explode-dot-grid pointer-events-none z-[1]" />
        <div className="relative z-10 explode-glass border border-white/15 rounded-xl p-8 max-w-md space-y-4">
          <div className="inline-flex items-center gap-2 justify-center">
            <span className="w-2.5 h-2.5 rounded-sm bg-primary inline-block" aria-hidden="true" />
            <span className="font-headline text-[16px] font-semibold text-on-surface">
              ClearScope
            </span>
          </div>
          <h1 className="font-headline text-[24px] font-bold text-on-surface">
            Best viewed on desktop
          </h1>
          <p className="text-[14px] leading-[22px] text-on-surface-variant">
            The Exploded Prompt HUD is designed for desktop screens {MIN_DESKTOP_WIDTH}px and wider.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link
              to="/classic"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded bg-primary text-on-primary font-label text-[14px] font-semibold"
            >
              Open Standard Landing
            </Link>
            <Link
              to="/intake"
              className="inline-flex items-center justify-center px-4 py-2.5 rounded border border-white/15 bg-white/[0.04] text-on-surface font-label text-[14px] font-medium"
            >
              Workspace
            </Link>
          </div>
        </div>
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
      className="explode-root fixed inset-0 w-screen h-dvh overflow-hidden selection:bg-primary selection:text-on-primary"
    >
      {showIntro && (
        <KineticIntro
          key={introRunKey}
          onComplete={handleIntroComplete}
        />
      )}

      {/* Background: 3D particle wave mesh + faint precision dot grid + subtle optical vignette */}
      <ParticleWaveBackground />
      <div aria-hidden="true" className="fixed inset-0 explode-dot-grid pointer-events-none z-[1]" />
      <div aria-hidden="true" className="fixed inset-0 explode-vignette pointer-events-none z-[1]" />

      {/* Technical HUD Framing & Live Overlays */}
      <ExplodeHudOverlay
        phase={phase}
        model={model}
        hoveredPart={hoveredPart}
        focusedPart={focusedPart}
        soundOn={soundOn}
        disabled={isTransitioning}
        onToggleSound={handleToggleSound}
        onGenerateBrief={handleGenerateBrief}
        onResetToStart={handleReassemble}
      />

      {/* =====================================================================
          1. START STATE: Single Centered Prompt Bar (nothing else on screen)
         ===================================================================== */}
      {phase === EXPLODE_STATES.IDLE && (
        <main className="fixed inset-0 z-20 flex flex-col items-center justify-center px-8">
          <div className="w-[740px] max-w-[84vw]">
            <article className="relative explode-glass border border-white/15 rounded-xl p-7 text-left">
              {/* Viewfinder corner brackets on the prompt bar */}
              <span aria-hidden="true" className="absolute -top-1.5 -left-1.5 w-3.5 h-3.5 border-t border-l border-primary/80" />
              <span aria-hidden="true" className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 border-t border-r border-primary/80" />
              <span aria-hidden="true" className="absolute -bottom-1.5 -left-1.5 w-3.5 h-3.5 border-b border-l border-primary/80" />
              <span aria-hidden="true" className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 border-b border-r border-primary/80" />

              <header className="flex items-center justify-between mb-3">
                <span className="font-mono-stitch text-[11px] uppercase tracking-[0.16em] text-on-surface-variant">
                  ORIGINAL CLIENT MESSAGE
                </span>
                <span className="font-mono-stitch text-[10px] tracking-widest text-primary/85">
                  READY // SCAN
                </span>
              </header>

              <label htmlFor="explode-prompt-input" className="sr-only">
                Original client message
              </label>
              <textarea
                ref={promptInputRef}
                id="explode-prompt-input"
                rows={2}
                value={text}
                onChange={(e) => handleChangeText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    triggerExplode();
                  }
                }}
                placeholder="Paste any client message to explode it into parts..."
                className="w-full resize-none bg-transparent border-0 p-0 mb-5 font-quote italic text-[28px] leading-[36px] tracking-[-0.2px] text-on-surface focus:ring-0 focus:outline-none placeholder:text-on-surface-variant/55"
              />

              <div className="flex items-center justify-between gap-4 pt-3 border-t border-white/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono-stitch text-[11px] text-on-surface-variant mr-1">
                    Samples:
                  </span>
                  {EXPLODE_SAMPLES.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => handleSelectSample(s.sample)}
                      className="px-2.5 py-1 rounded border border-white/12 bg-white/[0.03] font-mono-stitch text-[11px] text-on-surface-variant hover:border-primary/70 hover:text-on-surface transition-colors"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <button
                  id="explode-analyse-btn"
                  type="button"
                  disabled={!text.trim() || isTransitioning}
                  onClick={triggerExplode}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-90 disabled:opacity-45 transition-opacity shrink-0 shadow-[0_8px_24px_-6px_rgba(240,112,48,0.65)]"
                >
                  <span>Analyse</span>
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
          style={{
            transformOrigin: '0 0',
            willChange: 'transform',
          }}
          className="fixed inset-0 z-10"
        >
          {/* Dashed reading-order arcs, dock tethers & hover leader callout */}
          <ExplodeStageSvg
            parts={model.parts}
            layoutMap={layoutMap}
            vw={viewport.w}
            vh={viewport.h}
            hoveredPartId={phase === EXPLODE_STATES.EXPLODED ? hoveredPartId : null}
            visible={showStageLines}
            drawTrigger={drawTrigger}
            reducedMotion={reducedMotion}
          />

          {/* Floating Exploded Parts */}
          {model.parts.map((part) => {
            const pos = layoutMap.get(part.id);
            if (!pos) return null;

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
                ? 'border-primary shadow-[0_0_26px_-6px_rgba(240,112,48,0.65)]'
                : 'border-primary/70'
              : isClear
                ? isHovered
                  ? 'border-on-success-container shadow-[0_0_22px_-8px_rgba(134,239,172,0.5)]'
                  : 'border-white/35'
                : isHovered
                  ? 'border-white/70 border-dashed'
                  : 'border-white/25 border-dashed';

            const bracketColor = isVague
              ? 'border-primary'
              : isClear
                ? 'border-on-success-container'
                : 'border-white/50';

            const bracketOffset = isHovered ? '2px' : '-4px';

            return (
              <div
                key={part.id}
                ref={(el) => {
                  if (el) partOuterRefs.current.set(part.id, el);
                  else partOuterRefs.current.delete(part.id);
                }}
                data-explode-part-wrap={part.id}
                style={{
                  position: 'absolute',
                  left: `${pos.x - pos.w / 2}px`,
                  top: `${pos.y - pos.h / 2}px`,
                  width: `${pos.w}px`,
                  height: `${pos.h}px`,
                  zIndex: isHovered ? 30 : 12,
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
                    aria-label={`${part.tag}, ${part.label}, ${part.status}, ${part.category}. ${part.reason}. Press Enter to inspect.`}
                    onMouseEnter={() => {
                      if (phase === EXPLODE_STATES.EXPLODED) setHoveredPartId(part.id);
                    }}
                    onMouseLeave={() => {
                      if (hoveredPartId === part.id) setHoveredPartId(null);
                    }}
                    onFocus={() => {
                      if (phase === EXPLODE_STATES.EXPLODED) setHoveredPartId(part.id);
                    }}
                    onBlur={() => {
                      if (hoveredPartId === part.id) setHoveredPartId(null);
                    }}
                    onClick={() => handleZoomIn(part.id)}
                    style={{
                      opacity: isDimmed ? 0.35 : 1,
                    }}
                    className="explode-part-btn relative w-full h-full text-left focus:outline-none"
                  >
                    {/* Visual glass chip with scale-on-hover */}
                    <div
                      style={{
                        transform: isHovered ? 'scale(1.08)' : 'scale(1)',
                      }}
                      className={`explode-part-card relative w-full h-full explode-glass rounded-md border px-3 py-2 flex flex-col justify-between ${borderStyle}`}
                    >
                      {/* Gentle orange scanning pulse ring for VAGUE parts */}
                      {isVague && (
                        <span
                          aria-hidden="true"
                          className="explode-vague-pulse-ring pointer-events-none absolute -inset-[1px] rounded-md border border-primary/80"
                        />
                      )}

                      {/* Tightening tracking corner brackets */}
                      <span
                        aria-hidden="true"
                        style={{
                          transform: `translate3d(${bracketOffset}, ${bracketOffset}, 0)`,
                        }}
                        className={`explode-bracket-corner pointer-events-none absolute top-0 left-0 w-2.5 h-2.5 border-t-[1.5px] border-l-[1.5px] ${bracketColor}`}
                      />
                      <span
                        aria-hidden="true"
                        style={{
                          transform: `translate3d(calc(-1 * ${bracketOffset}), ${bracketOffset}, 0)`,
                        }}
                        className={`explode-bracket-corner pointer-events-none absolute top-0 right-0 w-2.5 h-2.5 border-t-[1.5px] border-r-[1.5px] ${bracketColor}`}
                      />
                      <span
                        aria-hidden="true"
                        style={{
                          transform: `translate3d(${bracketOffset}, calc(-1 * ${bracketOffset}), 0)`,
                        }}
                        className={`explode-bracket-corner pointer-events-none absolute bottom-0 left-0 w-2.5 h-2.5 border-b-[1.5px] border-l-[1.5px] ${bracketColor}`}
                      />
                      <span
                        aria-hidden="true"
                        style={{
                          transform: `translate3d(calc(-1 * ${bracketOffset}), calc(-1 * ${bracketOffset}), 0)`,
                        }}
                        className={`explode-bracket-corner pointer-events-none absolute bottom-0 right-0 w-2.5 h-2.5 border-b-[1.5px] border-r-[1.5px] ${bracketColor}`}
                      />

                      {/* Mono ID Tag row */}
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`font-mono-stitch text-[10px] tracking-wider ${
                            isVague
                              ? 'text-primary'
                              : isClear
                                ? 'text-on-success-container'
                                : 'text-on-surface-variant'
                          }`}
                        >
                          {part.tag}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`w-1.5 h-1.5 rounded-full ${
                            isVague
                              ? 'bg-primary'
                              : isClear
                                ? 'bg-on-success-container'
                                : 'bg-white/35'
                          }`}
                        />
                      </div>

                      {/* Word / Area Main Label */}
                      <div
                        className={`truncate ${
                          part.kind === 'word'
                            ? 'font-quote italic text-[20px] leading-[24px] text-on-surface'
                            : 'font-headline text-[14px] leading-[18px] font-semibold text-on-surface'
                        }`}
                      >
                        {part.kind === 'word' ? `“${part.label}”` : part.label}
                      </div>

                      {/* Category / Status Footer */}
                      <div className="flex items-center justify-between gap-1 font-mono-stitch text-[9px] tracking-[0.12em] uppercase text-on-surface-variant">
                        <span className="truncate">{part.category}</span>
                        <span className={isMissing ? 'text-white/45' : ''}>
                          {part.answered ? 'LOCKED' : part.status}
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

      {/* =====================================================================
          3. BOTTOM-CENTER SHRUNK DOCK ("ORIGINAL MESSAGE" -> click reassembles)
         ===================================================================== */}
      {showBottomDock && (
        <div className="fixed bottom-7 left-1/2 -translate-x-1/2 z-30">
          <button
            id="explode-dock-btn"
            type="button"
            disabled={isTransitioning}
            onClick={handleReassemble}
            className="explode-hud-chip group inline-flex items-center gap-3 px-4 py-2 rounded-md border border-white/15 hover:border-primary/70 disabled:opacity-50 transition-colors max-w-[360px]"
            title="Click to re-assemble parts back into the prompt bar"
          >
            <span className="font-mono-stitch text-[10px] uppercase tracking-[0.14em] text-primary shrink-0">
              ORIGINAL MESSAGE
            </span>
            <span className="w-px h-3.5 bg-white/15 shrink-0" aria-hidden="true" />
            <span className="font-quote italic text-[14px] text-on-surface/90 truncate">
              “{model.text}”
            </span>
            <span className="font-mono-stitch text-[10px] text-on-surface-variant group-hover:text-primary shrink-0">
              ↺
            </span>
          </button>
        </div>
      )}

      {/* =====================================================================
          4. ZOOMED-IN FOCUS INSPECTOR PANEL
         ===================================================================== */}
      {phase === EXPLODE_STATES.FOCUSED && focusedPart && (
        <ExplodeFocusPanel
          part={focusedPart}
          partIndex={focusedPartIndex}
          totalParts={model.parts.length}
          onSaveAnswer={handleSaveAnswer}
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
          onBackToExploded={triggerExplode}
          onStartOver={handleReassemble}
        />
      )}
    </div>
  );
}

