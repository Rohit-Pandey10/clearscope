import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { TravelingTile } from './TravelingTile.jsx';
import {
  STEP_ITEMS,
  STEP_SCROLL_PX,
  TILE_BASE_WIDTH,
  TOTAL_TIMELINE_UNITS,
} from './scrollConfig.js';
import { SAMPLE_CHIPS } from '../../lib/landingAnalyzer.js';

gsap.registerPlugin(ScrollTrigger);

const RING_CIRCUMFERENCE = 2 * Math.PI * 26; // r=26 -> ~163.36

function badgeClasses(status) {
  if (status === 'Clear') {
    return 'bg-success-container text-on-success-container';
  }
  if (status === 'Vague') {
    return 'bg-primary-container text-on-primary-container';
  }
  return 'bg-error-container text-on-error-container';
}

export function DesktopLandingStage({
  text,
  analysis,
  selectedAnswers,
  onChangeText,
  onSelectSample,
  onToggleAnswer,
  onCopyBrief,
  onDownloadMd,
  onShareBrief,
  feedbackMsg,
  onAnalyseTrigger,
}) {
  const stageWrapRef = useRef(null);
  const stageRef = useRef(null);
  const tileRef = useRef(null);
  const textareaRef = useRef(null);
  const gridRef = useRef(null);
  const glowRef = useRef(null);

  const frameRefs = useRef({});
  const dockRefs = useRef({});
  const step2CanvasRef = useRef(null);
  const step2SvgRef = useRef(null);
  const step3CanvasRef = useRef(null);
  const step3SvgRef = useRef(null);
  const ringCircleRef = useRef(null);
  const ringPctRef = useRef(null);

  const masterTlRef = useRef(null);
  const dockMetricsRef = useRef({
    hero: { x: 430, y: 310, scale: 1 },
    lift: { x: 80, y: 240, scale: 0.6 },
    trace: { x: 80, y: 230, scale: 0.6 },
    questions: { x: 80, y: 230, scale: 0.6 },
    baseline: { x: 260, y: 185, scale: 0.7 },
    brief: { x: 110, y: 245, scale: 0.68 },
    final: { x: 525, y: 135, scale: 0.68 },
  });

  const [activeStep, setActiveStep] = useState(0);
  const [isHeroEditable, setIsHeroEditable] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [step2Paths, setStep2Paths] = useState([]);
  const [step3Paths, setStep3Paths] = useState([]);
  const pendingFocusRef = useRef(false);
  const targetPctRef = useRef(analysis.clarityPct);
  const currentTimeRef = useRef(0);

  targetPctRef.current = analysis.clarityPct;

  // Sync dynamic elements (word underlines, SVG connectors, trace/question cards, ring %)
  // without ever tearing down or resetting the ScrollTrigger master timeline.
  const syncDynamicEffects = useCallback((time) => {
    const tile = tileRef.current;
    const clamp01 = (v) => Math.max(0, Math.min(1, v));

    if (tile) {
      const solidLines = tile.querySelectorAll('.tile-solid-line');
      solidLines.forEach((el, idx) => {
        const p = clamp01((time - (1.25 + idx * 0.06)) / 0.25);
        el.style.opacity = p.toFixed(3);
        el.style.transform = `scaleX(${p.toFixed(3)})`;
      });

      const wavyLines = tile.querySelectorAll('.tile-wavy-line');
      wavyLines.forEach((el, idx) => {
        const p = clamp01((time - (1.28 + idx * 0.08)) / 0.25);
        el.style.opacity = p.toFixed(3);
      });

      const vagueLabels = tile.querySelectorAll('.tile-word[data-word-kind="vague"] .tile-word-label');
      vagueLabels.forEach((el, idx) => {
        const p = clamp01((time - (1.28 + idx * 0.08)) / 0.22);
        el.style.color = p > 0.35 ? '#F07030' : '#F5F5F5';
        if (p > 0.6) el.classList.add('vague-word-pulse');
        else el.classList.remove('vague-word-pulse');
      });
    }

    if (step2SvgRef.current) {
      const paths = step2SvgRef.current.querySelectorAll('path[data-draw-path]');
      paths.forEach((pEl, idx) => {
        const len = pEl.getTotalLength ? pEl.getTotalLength() : 220;
        const prog = clamp01((time - (1.42 + idx * 0.07)) / 0.32);
        pEl.style.strokeDasharray = `${len}`;
        pEl.style.strokeDashoffset = `${(len * (1 - prog)).toFixed(2)}`;
      });
    }

    const traceCards = frameRefs.current[2]?.querySelectorAll('[data-trace-card]');
    traceCards?.forEach((card, idx) => {
      const prog = clamp01((time - (1.48 + idx * 0.07)) / 0.28);
      card.style.opacity = prog.toFixed(3);
      card.style.transform = `translate3d(${((1 - prog) * 20).toFixed(1)}px, 0, 0)`;
    });

    if (step3SvgRef.current) {
      const paths = step3SvgRef.current.querySelectorAll('path[data-draw-path]');
      paths.forEach((pEl, idx) => {
        const len = pEl.getTotalLength ? pEl.getTotalLength() : 220;
        const prog = clamp01((time - (2.25 + idx * 0.09)) / 0.34);
        pEl.style.strokeDasharray = `${len}`;
        pEl.style.strokeDashoffset = `${(len * (1 - prog)).toFixed(2)}`;
      });
    }

    const qBubbles = frameRefs.current[3]?.querySelectorAll('[data-question-bubble]');
    qBubbles?.forEach((bubble, idx) => {
      const prog = clamp01((time - (2.28 + Math.min(idx, 5) * 0.05)) / 0.25);
      const scale = 0.88 + 0.12 * prog;
      const tx = (1 - prog) * -24;
      bubble.style.opacity = prog.toFixed(3);
      bubble.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0) scale(${scale.toFixed(3)})`;
    });

    const ringProg = clamp01((time - 3.38) / 0.45);
    const targetPct = targetPctRef.current;
    const curPct = Math.round(ringProg * targetPct);
    const curOffset =
      RING_CIRCUMFERENCE - ((ringProg * targetPct) / 100) * RING_CIRCUMFERENCE;
    if (ringCircleRef.current) {
      ringCircleRef.current.style.strokeDashoffset = curOffset.toFixed(2);
    }
    if (ringPctRef.current) {
      ringPctRef.current.textContent = `${curPct}%`;
    }
  }, []);

  // Detect prefers-reduced-motion reactively
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Focus textarea when returning to Hero via CTA or Try ClearScope
  useEffect(() => {
    if (isHeroEditable && pendingFocusRef.current) {
      pendingFocusRef.current = false;
      requestAnimationFrame(() => {
        textareaRef.current?.focus();
      });
    }
  }, [isHeroEditable]);

  const scrollToStepTime = useCallback(
    (targetTime, focusHero = false) => {
      if (focusHero) pendingFocusRef.current = true;
      if (reducedMotion) {
        const idx = Math.round(targetTime);
        const id = idx === 0 ? 'hero' : idx >= 6 ? 'final-cta' : `step-${idx}`;
        document.getElementById(id)?.scrollIntoView({ behavior: 'auto' });
        if (focusHero) {
          setTimeout(() => textareaRef.current?.focus(), 60);
        }
        return;
      }
      const st = masterTlRef.current?.scrollTrigger;
      if (!st) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const targetY =
        st.start + (targetTime / TOTAL_TIMELINE_UNITS) * (st.end - st.start);
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    },
    [reducedMotion]
  );

  const handleAnalyseClick = useCallback(() => {
    onAnalyseTrigger?.();
    scrollToStepTime(0.85, false);
  }, [onAnalyseTrigger, scrollToStepTime]);

  const handleReturnToHero = useCallback(
    (e) => {
      e?.preventDefault();
      scrollToStepTime(0, true);
    },
    [scrollToStepTime]
  );

  // Measure dock placeholder rects relative to the pinned stage (pinTop = 64px)
  const measureDocks = useCallback(() => {
    const stageEl = stageRef.current;
    const tileEl = tileRef.current;
    if (!stageEl || !tileEl || reducedMotion) return;

    const stageRect = stageEl.getBoundingClientRect();
    const pinTop = 64;
    const baseWidth = TILE_BASE_WIDTH;
    const tileHeight = tileEl.offsetHeight || 132;

    const next = {};
    const keys = ['hero', 'lift', 'trace', 'questions', 'baseline', 'brief', 'final'];
    for (const key of keys) {
      const dockEl = dockRefs.current[key];
      if (!dockEl) continue;
      const r = dockEl.getBoundingClientRect();
      const scale = Math.max(0.45, Math.min(1.1, (r.width || baseWidth) / baseWidth));
      // Keep placeholder height proportional so adjacent cards never collide
      dockEl.style.height = `${Math.round(tileHeight * scale)}px`;
      const updatedR = dockEl.getBoundingClientRect();
      next[key] = {
        x: updatedR.left,
        y: updatedR.top - stageRect.top + pinTop,
        scale,
      };
    }
    if (Object.keys(next).length) {
      dockMetricsRef.current = { ...dockMetricsRef.current, ...next };
    }
  }, [reducedMotion]);

  // Compute SVG connector Bezier paths from vague words in TravelingTile to right-side cards
  const measureConnectors = useCallback(() => {
    const tileEl = tileRef.current;
    const quoteEl = tileEl?.querySelector('[data-tile-quote-text]');
    if (!tileEl || !quoteEl) return;

    const tileRect = tileEl.getBoundingClientRect();
    const currentTransform = gsap.getProperty(tileEl, 'scale');
    const currentScale = typeof currentTransform === 'number' && currentTransform > 0 ? currentTransform : 1;

    // Collect relative unscaled position of every vague/clear word inside tileEl
    const wordOffsets = {};
    const vagueEls = quoteEl.querySelectorAll('[data-vague-id]');
    vagueEls.forEach((el) => {
      const id = el.getAttribute('data-vague-id');
      if (!id || wordOffsets[id]) return;
      const r = el.getBoundingClientRect();
      wordOffsets[id] = {
        relRight: (r.right - tileRect.left) / currentScale,
        relCenterY: (r.top + r.height / 2 - tileRect.top) / currentScale,
      };
    });

    const clearEl = quoteEl.querySelector('[data-word-kind="clear"]');
    let clearOffset = null;
    if (clearEl) {
      const r = clearEl.getBoundingClientRect();
      clearOffset = {
        relRight: (r.right - tileRect.left) / currentScale,
        relCenterY: (r.top + r.height / 2 - tileRect.top) / currentScale,
      };
    }

    // Step 2 paths
    const s2Canvas = step2CanvasRef.current;
    const s2Dock = dockRefs.current.trace;
    if (s2Canvas && s2Dock) {
      const cRect = s2Canvas.getBoundingClientRect();
      const dRect = s2Dock.getBoundingClientRect();
      const dScale = (dRect.width || TILE_BASE_WIDTH * 0.6) / TILE_BASE_WIDTH;
      const cards = s2Canvas.querySelectorAll('[data-trace-card]');
      const paths = [];
      cards.forEach((card, idx) => {
        const vagueId = card.getAttribute('data-vague-target');
        const cardRect = card.getBoundingClientRect();
        const x2 = cardRect.left - cRect.left;
        const y2 = cardRect.top + cardRect.height / 2 - cRect.top;

        const src = vagueId ? wordOffsets[vagueId] : clearOffset;
        const x1 = src
          ? dRect.left - cRect.left + src.relRight * dScale + 4
          : dRect.right - cRect.left;
        const y1 = src
          ? dRect.top - cRect.top + src.relCenterY * dScale
          : dRect.top + dRect.height / 2 - cRect.top;
        const mx = x1 + (x2 - x1) * 0.5;
        paths.push({
          id: `s2-${idx}`,
          d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${mx.toFixed(1)} ${y1.toFixed(1)}, ${mx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`,
          isVague: Boolean(vagueId),
        });
      });
      setStep2Paths((prev) =>
        prev.length === paths.length && prev.every((p, i) => p.d === paths[i].d && p.isVague === paths[i].isVague)
          ? prev
          : paths
      );
    }

    // Step 3 paths (only connect bubbles linked to a vague word in the tile)
    const s3Canvas = step3CanvasRef.current;
    const s3Dock = dockRefs.current.questions;
    if (s3Canvas && s3Dock) {
      const cRect = s3Canvas.getBoundingClientRect();
      const dRect = s3Dock.getBoundingClientRect();
      const dScale = (dRect.width || TILE_BASE_WIDTH * 0.6) / TILE_BASE_WIDTH;
      const bubbles = Array.from(s3Canvas.querySelectorAll('[data-question-bubble]')).filter((el) =>
        Boolean(el.getAttribute('data-vague-target'))
      );
      const paths = [];
      bubbles.forEach((bubble, idx) => {
        const vagueId = bubble.getAttribute('data-vague-target');
        const bRect = bubble.getBoundingClientRect();
        const x2 = bRect.left - cRect.left;
        const y2 = bRect.top + Math.min(34, bRect.height / 2) - cRect.top;

        const src = wordOffsets[vagueId];
        const x1 = src
          ? dRect.left - cRect.left + src.relRight * dScale + 4
          : dRect.right - cRect.left;
        const y1 = src
          ? dRect.top - cRect.top + src.relCenterY * dScale
          : dRect.top + dRect.height / 2 - cRect.top;
        const mx = x1 + (x2 - x1) * 0.52;
        paths.push({
          id: `s3-${idx}`,
          d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${mx.toFixed(1)} ${y1.toFixed(1)}, ${mx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`,
        });
      });
      setStep3Paths((prev) =>
        prev.length === paths.length && prev.every((p, i) => p.d === paths[i].d) ? prev : paths
      );
    }
  }, []);

  // Recompute docks only when tile text/mode changes (never on chip selection)
  useLayoutEffect(() => {
    measureDocks();
  }, [text, isHeroEditable, reducedMotion, measureDocks]);

  // Recompute connector geometry and re-sync dynamic visual progress without reverting ScrollTrigger
  useLayoutEffect(() => {
    measureConnectors();
    if (!reducedMotion) {
      syncDynamicEffects(currentTimeRef.current);
    }
  }, [text, analysis, isHeroEditable, reducedMotion, measureConnectors, syncDynamicEffects]);

  // Master GSAP ScrollTrigger Timeline (desktop >= 768px & no reduced motion)
  useLayoutEffect(() => {
    if (reducedMotion) return;

    const mm = gsap.matchMedia();

    mm.add('(min-width: 768px)', () => {
      const stageWrap = stageWrapRef.current;
      const stage = stageRef.current;
      const tile = tileRef.current;
      if (!stageWrap || !stage || !tile) return;

      // Ensure dock coordinates are measured BEFORE ScrollTrigger invalidates functional tween values
      const onRefreshInit = () => {
        measureDocks();
      };
      ScrollTrigger.addEventListener('refreshInit', onRefreshInit);

      measureDocks();
      measureConnectors();

      // Position ambient glow at hero tile center on initial mount
      if (glowRef.current) {
        const h = dockMetricsRef.current.hero;
        const centerX = h.x + (TILE_BASE_WIDTH * h.scale) / 2 - 360;
        const centerY = h.y + 60 - 360;
        glowRef.current.style.transform = `translate3d(${centerX.toFixed(1)}px, ${centerY.toFixed(1)}px, 0)`;
      }

      // Set initial tile & frame states
      gsap.set(tile, {
        x: () => dockMetricsRef.current.hero.x,
        y: () => dockMetricsRef.current.hero.y,
        scale: () => dockMetricsRef.current.hero.scale,
      });

      const frames = frameRefs.current;
      gsap.set(frames[0], { autoAlpha: 1, y: 0 });
      for (let i = 1; i <= 6; i++) {
        if (frames[i]) gsap.set(frames[i], { autoAlpha: 0 });
      }

      const step1Trail = frameRefs.current[1]?.querySelectorAll('path[data-draw-path]');
      if (step1Trail) {
        step1Trail.forEach((p) => {
          const len = p.getTotalLength ? p.getTotalLength() : 260;
          gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
        });
      }
      const step4FanPaths = frameRefs.current[4]?.querySelectorAll('path[data-draw-path]');
      if (step4FanPaths) {
        step4FanPaths.forEach((p) => {
          const len = p.getTotalLength ? p.getTotalLength() : 220;
          gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
        });
      }

      syncDynamicEffects(0);

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: stageWrap,
          start: 'top 64px',
          end: () => `+=${STEP_SCROLL_PX * TOTAL_TIMELINE_UNITS}`,
          scrub: true,
          pin: stage,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onRefresh: () => {
            measureConnectors();
            syncDynamicEffects(currentTimeRef.current);
          },
          onUpdate: (self) => {
            const p = self.progress;
            const time = p * TOTAL_TIMELINE_UNITS;
            currentTimeRef.current = time;

            // Update hero editability right near scroll 0
            setIsHeroEditable((prev) => {
              const next = p <= 0.025;
              return prev === next ? prev : next;
            });

            // Sync active step dot for right-edge rail
            let step = 0;
            if (time >= 4.5) step = 5;
            else if (time >= 3.5) step = 4;
            else if (time >= 2.5) step = 3;
            else if (time >= 1.5) step = 2;
            else if (time >= 0.5) step = 1;
            setActiveStep((prev) => (prev === step ? prev : step));

            // Update dynamic word underlines, SVG connectors, cards, and baseline ring
            syncDynamicEffects(time);

            // Parallax dot grid offset
            if (gridRef.current) {
              gridRef.current.style.setProperty('--grid-offset', `${-(p * 320).toFixed(1)}px`);
            }

            // Ambient orange glow smoothly follows the traveling tile's center
            if (glowRef.current) {
              const curX = Number(gsap.getProperty(tile, 'x')) || 0;
              const curY = Number(gsap.getProperty(tile, 'y')) || 0;
              const curS = Number(gsap.getProperty(tile, 'scale')) || 1;
              const centerX = curX + (TILE_BASE_WIDTH * curS) / 2 - 360;
              const centerY = curY + 60 - 360;
              glowRef.current.style.transform = `translate3d(${centerX.toFixed(1)}px, ${centerY.toFixed(1)}px, 0)`;
            }
          },
        },
      });

      masterTlRef.current = tl;

      // ---------------------------------------------------------
      // STEP 0 -> STEP 1: LIFT OFF (t: 0.0 -> 1.0)
      // ---------------------------------------------------------
      const heroCopy = frames[0]?.querySelectorAll('[data-hero-fade]');
      if (heroCopy?.length) {
        tl.to(heroCopy, { opacity: 0, y: -28, ease: 'power2.inOut', duration: 0.35 }, 0.02);
      }
      tl.to(frames[0], { autoAlpha: 0, duration: 0.2 }, 0.28);
      tl.to(frames[1], { autoAlpha: 1, duration: 0.25 }, 0.25);

      // Single tile lifts off from Hero -> top-left Lift dock (60% scale) with back.out dock settle
      tl.to(
        tile,
        {
          x: () => dockMetricsRef.current.lift.x,
          y: () => dockMetricsRef.current.lift.y,
          scale: () => dockMetricsRef.current.lift.scale,
          ease: 'power3.inOut',
          duration: 0.5,
        },
        0.04
      );
      tl.to(
        tile,
        {
          scale: () => dockMetricsRef.current.lift.scale,
          ease: 'back.out(1.4)',
          duration: 0.16,
        },
        0.54
      );

      if (step1Trail?.length) {
        tl.to(step1Trail, { strokeDashoffset: 0, stagger: 0.08, duration: 0.35, ease: 'power2.out' }, 0.42);
      }
      const s1Origin = frames[1]?.querySelector('[data-lift-origin]');
      if (s1Origin) {
        tl.fromTo(s1Origin, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.3 }, 0.42);
      }

      // ---------------------------------------------------------
      // STEP 1 -> STEP 2: TRACE THE WORDS (t: 1.0 -> 2.0)
      // ---------------------------------------------------------
      tl.to(frames[1], { autoAlpha: 0, duration: 0.22 }, 1.0);
      tl.to(frames[2], { autoAlpha: 1, duration: 0.25 }, 1.08);
      tl.to(
        tile,
        {
          x: () => dockMetricsRef.current.trace.x,
          y: () => dockMetricsRef.current.trace.y,
          scale: () => dockMetricsRef.current.trace.scale,
          ease: 'power3.inOut',
          duration: 0.32,
        },
        1.0
      );

      // ---------------------------------------------------------
      // STEP 2 -> STEP 3: QUESTIONS ON THE TILE (t: 2.0 -> 3.0)
      // ---------------------------------------------------------
      tl.to(frames[2], { autoAlpha: 0, duration: 0.22 }, 2.0);
      tl.to(frames[3], { autoAlpha: 1, duration: 0.25 }, 2.08);
      tl.to(
        tile,
        {
          x: () => dockMetricsRef.current.questions.x,
          y: () => dockMetricsRef.current.questions.y,
          scale: () => dockMetricsRef.current.questions.scale,
          ease: 'power3.inOut',
          duration: 0.3,
        },
        2.0
      );

      // ---------------------------------------------------------
      // STEP 3 -> STEP 4: BASELINE CHECK (t: 3.0 -> 4.0)
      // ---------------------------------------------------------
      tl.to(frames[3], { autoAlpha: 0, duration: 0.22 }, 3.0);
      tl.to(frames[4], { autoAlpha: 1, duration: 0.25 }, 3.08);
      tl.to(
        tile,
        {
          x: () => dockMetricsRef.current.baseline.x,
          y: () => dockMetricsRef.current.baseline.y,
          scale: () => dockMetricsRef.current.baseline.scale,
          ease: 'power3.inOut',
          duration: 0.36,
        },
        3.0
      );

      if (step4FanPaths?.length) {
        tl.to(
          step4FanPaths,
          { strokeDashoffset: 0, stagger: 0.04, duration: 0.28, ease: 'power2.out' },
          3.26
        );
      }
      const statusCards = frames[4]?.querySelectorAll('[data-baseline-card]');
      if (statusCards?.length) {
        tl.fromTo(
          statusCards,
          { opacity: 0, y: -16, scale: 0.92 },
          { opacity: 1, y: 0, scale: 1, stagger: 0.05, duration: 0.3, ease: 'back.out(1.3)' },
          3.34
        );
      }

      // ---------------------------------------------------------
      // STEP 4 -> STEP 5: BECOMING THE BRIEF (t: 4.0 -> 5.0)
      // ---------------------------------------------------------
      tl.to(frames[4], { autoAlpha: 0, duration: 0.22 }, 4.0);
      tl.to(frames[5], { autoAlpha: 1, duration: 0.26 }, 4.08);
      tl.to(
        tile,
        {
          x: () => dockMetricsRef.current.brief.x,
          y: () => dockMetricsRef.current.brief.y,
          scale: () => dockMetricsRef.current.brief.scale,
          ease: 'power3.inOut',
          duration: 0.38,
        },
        4.0
      );

      const briefParts = frames[5]?.querySelectorAll('[data-brief-part]');
      if (briefParts?.length) {
        tl.fromTo(
          briefParts,
          { opacity: 0, y: 14, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, stagger: 0.06, duration: 0.32, ease: 'power3.out' },
          4.25
        );
      }

      // ---------------------------------------------------------
      // STEP 5 -> STEP 6: FINAL CTA (t: 5.0 -> 6.0)
      // ---------------------------------------------------------
      tl.to(frames[5], { autoAlpha: 0, duration: 0.22 }, 5.0);
      tl.to(frames[6], { autoAlpha: 1, duration: 0.28 }, 5.1);
      tl.to(
        tile,
        {
          x: () => dockMetricsRef.current.final.x,
          y: () => dockMetricsRef.current.final.y,
          scale: () => dockMetricsRef.current.final.scale,
          ease: 'power3.inOut',
          duration: 0.38,
        },
        5.02
      );
      const finalFade = frames[6]?.querySelectorAll('[data-final-fade]');
      if (finalFade?.length) {
        tl.fromTo(
          finalFade,
          { opacity: 0 },
          { opacity: 1, duration: 0.3, ease: 'power2.out' },
          5.2
        );
      }
      const finalParts = frames[6]?.querySelectorAll('[data-final-part]');
      if (finalParts?.length) {
        tl.fromTo(
          finalParts,
          { opacity: 0, y: 18 },
          { opacity: 1, y: 0, stagger: 0.08, duration: 0.32, ease: 'power3.out' },
          5.25
        );
      }
      // Subtle anchor tween to ensure timeline reaches exact duration 6.0
      tl.to({}, { duration: 0.3 }, 5.7);

      // Re-refresh once fonts settle
      if (document.fonts?.ready) {
        document.fonts.ready.then(() => {
          ScrollTrigger.refresh();
        });
      }

      return () => {
        ScrollTrigger.removeEventListener('refreshInit', onRefreshInit);
        masterTlRef.current = null;
      };
    });

    return () => mm.revert();
  }, [reducedMotion, measureDocks, measureConnectors, syncDynamicEffects]);

  const targetDashOffset =
    RING_CIRCUMFERENCE - (analysis.clarityPct / 100) * RING_CIRCUMFERENCE;

  return (
    <div className="hidden md:block">
      {/* Background parallax dot grid & tile-following ambient glow */}
      <div
        id="parallax-grid"
        ref={gridRef}
        className="fixed inset-0 bg-dot-grid pointer-events-none z-0"
        aria-hidden="true"
      />
      <div
        id="ambient-glow"
        ref={glowRef}
        className="fixed top-0 left-0 w-[720px] h-[720px] tile-ambient-glow z-0 pointer-events-none"
        style={{ transform: 'translate3d(calc(50vw - 360px), 120px, 0)' }}
        aria-hidden="true"
      />

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-outline-variant bg-surface/85 backdrop-blur-md">
        <div className="max-w-[1240px] mx-auto px-page-margin h-16 flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span className="w-2.5 h-2.5 rounded-sm bg-primary inline-block" aria-hidden="true" />
            <span className="font-headline text-label-lg text-on-surface tracking-tight">
              ClearScope
            </span>
            <span className="font-fragment text-mono-xs text-on-surface-variant ml-gutter-sm hidden lg:inline">
              Every requirement traced to the words that started it.
            </span>
          </div>
          <nav aria-label="Primary" className="flex items-center gap-gutter-lg">
            <a
              href="#step-1"
              onClick={(e) => {
                e.preventDefault();
                scrollToStepTime(0.85, false);
              }}
              className="font-label text-label-md text-on-surface-variant hover:text-on-surface transition-colors duration-150"
            >
              Workflow
            </a>
            <a
              href="#step-5"
              onClick={(e) => {
                e.preventDefault();
                scrollToStepTime(4.88, false);
              }}
              className="font-label text-label-md text-on-surface-variant hover:text-on-surface transition-colors duration-150"
            >
              Brief Output
            </a>
            <Link
              to="/intake"
              className="font-label text-label-md text-on-surface-variant hover:text-on-surface transition-colors duration-150"
            >
              Open Workspace
            </Link>
            <button
              type="button"
              onClick={handleReturnToHero}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90 transition-opacity duration-150"
            >
              <span>Try ClearScope</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Right-Edge 6-Step Vertical Progress Rail */}
      <aside
        aria-label="Scroll progress"
        className="fixed right-6 top-1/2 -translate-y-1/2 z-40 hidden xl:flex flex-col items-end gap-gutter-md"
      >
        {STEP_ITEMS.map((item) => {
          const isActive = activeStep === item.step;
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              data-step-link={item.step}
              aria-current={isActive ? 'step' : undefined}
              onClick={(e) => {
                e.preventDefault();
                scrollToStepTime(item.targetTime, item.step === 0);
              }}
              className="group flex items-center gap-gutter-sm"
            >
              <span
                className={`font-fragment text-mono-xs transition-colors ${
                  isActive
                    ? 'text-on-surface'
                    : 'text-on-surface-variant group-hover:text-on-surface'
                }`}
              >
                {item.label}
              </span>
              <span
                className={`step-dot rounded-full transition-all ${
                  isActive
                    ? 'w-2.5 h-2.5 bg-primary shadow-[0_0_12px_#F07030]'
                    : 'w-2 h-2 bg-outline group-hover:bg-primary'
                }`}
              />
            </a>
          );
        })}
      </aside>

      {/* ONE Real Traveling Prompt Tile (position: fixed, GPU transform only) */}
      {!reducedMotion && (
        <TravelingTile
          ref={tileRef}
          textareaRef={textareaRef}
          text={text}
          tokens={analysis.tokens}
          isHeroEditable={isHeroEditable}
          activeStep={activeStep}
          onChangeText={onChangeText}
          onAnalyse={handleAnalyseClick}
        />
      )}

      {/* Scroll Stage Container */}
      <main
        ref={stageWrapRef}
        className="relative z-10 max-w-[1240px] mx-auto px-page-margin"
      >
        <div
          ref={stageRef}
          className={
            reducedMotion
              ? 'space-y-16 py-10'
              : 'relative w-full h-[calc(100dvh-64px)] min-h-[600px] overflow-hidden'
          }
        >
          {/* =========================================================
               FRAME 0: HERO
               ========================================================= */}
          <section
            id="hero"
            data-step="0"
            ref={(el) => {
              frameRefs.current[0] = el;
            }}
            className={
              reducedMotion
                ? 'py-12 flex flex-col items-center text-center border-b border-outline-variant'
                : 'absolute inset-0 flex flex-col items-center justify-center text-center'
            }
          >
            <div data-hero-fade className="max-w-3xl mx-auto mb-7">
              <span className="font-fragment text-mono-xs uppercase tracking-widest text-primary inline-block mb-4">
                Scroll-Driven Requirement Tracer
              </span>
              <h1 className="font-headline text-[54px] lg:text-display-lg leading-[1.06] tracking-[-2.2px] font-bold text-on-surface text-balance mb-4">
                Turn vague requests into <span className="text-primary">clear</span> decisions.
              </h1>
              <p className="text-body-lg text-on-surface-variant max-w-2xl mx-auto text-pretty">
                Type any client message below. Watch one single tile detach, trace every ambiguous word, and assemble a structured brief.
              </p>
            </div>

            {reducedMotion ? (
              <div className="w-full max-w-[580px] mx-auto mb-6">
                <TravelingTile
                  textareaRef={textareaRef}
                  text={text}
                  tokens={analysis.tokens}
                  isHeroEditable
                  activeStep={0}
                  onChangeText={onChangeText}
                  onAnalyse={handleAnalyseClick}
                  isStaticFallback
                />
              </div>
            ) : (
              <div
                data-tile-dock="hero"
                ref={(el) => {
                  dockRefs.current.hero = el;
                }}
                aria-hidden="true"
                className="w-[580px] max-w-full mx-auto mb-6 min-h-[126px] pointer-events-none"
              />
            )}

            <div data-hero-fade className="flex flex-wrap items-center justify-center gap-gutter-sm">
              <span className="font-fragment text-mono-xs text-on-surface-variant mr-1">
                Try sample:
              </span>
              {SAMPLE_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  data-sample={chip.sample}
                  onClick={() => {
                    onSelectSample(chip.sample);
                    textareaRef.current?.focus();
                  }}
                  className="sample-chip inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-surface-container border border-outline text-on-surface-variant font-label text-label-md transition-colors duration-150 hover:border-primary hover:text-on-surface"
                >
                  <span>{chip.label}</span>
                </button>
              ))}
            </div>
          </section>

          {/* =========================================================
               FRAME 1: SCROLL STEP 1 — "The tile lifts off"
               ========================================================= */}
          <section
            id="step-1"
            data-step="1"
            ref={(el) => {
              frameRefs.current[1] = el;
            }}
            className={
              reducedMotion
                ? 'py-10 border-b border-outline-variant'
                : 'absolute inset-0 flex items-center'
            }
          >
            <div className="w-full grid grid-cols-12 gap-gutter-xl items-start">
              <div className="col-span-12 lg:col-span-8 bg-surface-container/40 border border-outline rounded-tile p-7 relative min-h-[410px] overflow-hidden">
                <div className="flex items-center justify-between mb-6">
                  <span className="font-fragment text-mono-xs text-primary">SCROLL STEP 01</span>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    The tile lifts off
                  </h2>
                </div>

                <div className="text-center py-5 opacity-20 blur-[1px] select-none" aria-hidden="true">
                  <p className="font-headline text-headline-lg text-on-surface">
                    Turn vague requests into clear decisions.
                  </p>
                </div>

                <svg className="w-full h-24 pointer-events-none" viewBox="0 0 600 100" fill="none" aria-hidden="true">
                  <path
                    data-draw-path
                    d="M 340 86 C 250 86, 195 45, 145 20"
                    stroke="#F07030"
                    strokeWidth="1.5"
                    strokeDasharray="5 5"
                  />
                  <polygon points="139,16 150,15 146,25" fill="#F07030" />
                  <line x1="80" y1="32" x2="80" y2="96" stroke="#F07030" strokeWidth="1.5" strokeDasharray="3 4" opacity="0.55" />
                  <line x1="200" y1="32" x2="200" y2="96" stroke="#F07030" strokeWidth="1.5" strokeDasharray="3 4" opacity="0.35" />
                </svg>

                <div className="flex items-start justify-between gap-gutter-lg -mt-14">
                  {reducedMotion ? (
                    <div className="w-[348px] max-w-full">
                      <TravelingTile
                        text={text}
                        tokens={analysis.tokens}
                        isHeroEditable={false}
                        activeStep={1}
                        isStaticFallback
                      />
                    </div>
                  ) : (
                    <div
                      data-tile-dock="lift"
                      ref={(el) => {
                        dockRefs.current.lift = el;
                      }}
                      aria-hidden="true"
                      className="w-[348px] shrink-0 min-h-[82px] pointer-events-none"
                    />
                  )}

                  <div
                    data-lift-origin
                    className="border border-dashed border-outline bg-surface/80 rounded-tile p-4 w-[230px] hidden sm:block"
                  >
                    <span className="font-fragment text-mono-xs text-on-surface-variant">
                      ORIGIN · HERO CENTER
                    </span>
                  </div>
                </div>
              </div>

              <aside className="col-span-12 lg:col-span-4 bg-surface-container border border-outline rounded-lg p-6">
                <div className="flex items-center gap-2 mb-4 pb-3 border-b border-outline">
                  <span className="material-symbols-outlined text-primary text-body-lg" aria-hidden="true">
                    animation
                  </span>
                  <span className="font-fragment text-mono-sm text-on-surface">
                    MOTION SPEC · STEP 01
                  </span>
                </div>
                <p className="text-body-md text-on-surface-variant mb-6">
                  Pressing Analyse or scrolling detaches the Prompt Tile from the hero, scaling it to 60% and docking it top-left with a subtle overshoot.
                </p>
                <dl className="space-y-2 font-fragment text-mono-xs">
                  <div className="flex justify-between py-1 border-b border-outline-variant">
                    <dt className="text-on-surface-variant">DURATION</dt>
                    <dd className="text-on-surface">650ms (scrubbed)</dd>
                  </div>
                  <div className="flex justify-between py-1 border-b border-outline-variant">
                    <dt className="text-on-surface-variant">EASING</dt>
                    <dd className="text-primary">cubic-bezier(0.22, 1.12, 0.36, 1)</dd>
                  </div>
                  <div className="flex justify-between py-1">
                    <dt className="text-on-surface-variant">TRIGGER</dt>
                    <dd className="text-on-surface">hero-bottom / Analyse click</dd>
                  </div>
                </dl>
              </aside>
            </div>
          </section>

          {/* =========================================================
               FRAME 2: SCROLL STEP 2 — "Tracing the words"
               ========================================================= */}
          <section
            id="step-2"
            data-step="2"
            ref={(el) => {
              frameRefs.current[2] = el;
            }}
            className={
              reducedMotion
                ? 'py-10 border-b border-outline-variant'
                : 'absolute inset-0 flex items-center'
            }
          >
            <div className="w-full grid grid-cols-12 gap-gutter-xl items-start">
              <div
                ref={step2CanvasRef}
                className="col-span-12 lg:col-span-8 bg-surface-container/40 border border-outline rounded-tile p-7 relative min-h-[380px]"
              >
                <div className="flex items-center justify-between mb-7">
                  <span className="font-fragment text-mono-xs text-primary">SCROLL STEP 02</span>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Tracing the words
                  </h2>
                </div>

                {/* Dynamic SVG connectors from vague words inside tile -> right cards */}
                <svg
                  ref={step2SvgRef}
                  className="pointer-events-none absolute inset-0 w-full h-full z-20"
                  aria-hidden="true"
                >
                  {step2Paths.map((p) => (
                    <path
                      key={p.id}
                      data-draw-path
                      d={p.d}
                      fill="none"
                      stroke={p.isVague ? '#F07030' : '#F5F5F5'}
                      strokeWidth={p.isVague ? '1.6' : '1'}
                      strokeDasharray={p.isVague ? undefined : '4 4'}
                      opacity={p.isVague ? '0.95' : '0.4'}
                    />
                  ))}
                </svg>

                <div className="grid grid-cols-12 gap-6 items-center relative z-10">
                  <div className="col-span-12 md:col-span-6">
                    {reducedMotion ? (
                      <div className="w-[348px] max-w-full">
                        <TravelingTile
                          text={text}
                          tokens={analysis.tokens}
                          isHeroEditable={false}
                          activeStep={2}
                          isStaticFallback
                        />
                      </div>
                    ) : (
                      <div
                        data-tile-dock="trace"
                        ref={(el) => {
                          dockRefs.current.trace = el;
                        }}
                        aria-hidden="true"
                        className="w-[348px] max-w-full min-h-[82px] pointer-events-none"
                      />
                    )}
                  </div>

                  <div className="col-span-12 md:col-span-6 space-y-2.5 pl-4">
                    {analysis.classifications.map((c) => (
                      <div
                        key={c.id}
                        data-trace-card={c.id}
                        data-vague-target={c.vagueId || ''}
                        className={`bg-surface-container border ${
                          c.kind === 'vague' ? 'border-primary/50' : 'border-outline'
                        } rounded-md p-2.5 flex items-center justify-between gap-2`}
                      >
                        <span
                          className={`font-crimson-italic text-quote-md ${
                            c.kind === 'vague' ? 'text-primary' : 'text-on-surface'
                          }`}
                        >
                          “{c.word}”
                        </span>
                        <span
                          className={`font-fragment text-mono-xs shrink-0 ${
                            c.kind === 'vague' ? 'text-primary' : 'text-on-success-container'
                          }`}
                        >
                          {c.badge}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <aside className="col-span-12 lg:col-span-4 bg-surface-container border border-outline rounded-lg p-6">
                <div className="flex items-center gap-2 mb-4 pb-3 border-b border-outline">
                  <span className="material-symbols-outlined text-primary text-body-lg" aria-hidden="true">
                    draw
                  </span>
                  <span className="font-fragment text-mono-sm text-on-surface">
                    MOTION SPEC · STEP 02
                  </span>
                </div>
                <p className="text-body-md text-on-surface-variant mb-6">
                  Words underline sequentially left-to-right. Clear terms lock in solid white; vague terms pulse with wavy orange underlines and draw SVG paths right.
                </p>
                <dl className="space-y-2 font-fragment text-mono-xs">
                  <div className="flex justify-between py-1 border-b border-outline-variant">
                    <dt className="text-on-surface-variant">DURATION</dt>
                    <dd className="text-on-surface">400ms / word (80ms stagger)</dd>
                  </div>
                  <div className="flex justify-between py-1 border-b border-outline-variant">
                    <dt className="text-on-surface-variant">EASING</dt>
                    <dd className="text-primary">cubic-bezier(0.16, 1, 0.3, 1)</dd>
                  </div>
                  <div className="flex justify-between py-1">
                    <dt className="text-on-surface-variant">TRIGGER</dt>
                    <dd className="text-on-surface">step-2 enter (0% → 65%)</dd>
                  </div>
                </dl>
              </aside>
            </div>
          </section>

          {/* =========================================================
               FRAME 3: SCROLL STEP 3 — "Questions on the tile"
               ========================================================= */}
          <section
            id="step-3"
            data-step="3"
            ref={(el) => {
              frameRefs.current[3] = el;
            }}
            className={
              reducedMotion
                ? 'py-10 border-b border-outline-variant'
                : 'absolute inset-0 flex items-center'
            }
          >
            <div className="w-full grid grid-cols-12 gap-gutter-xl items-start">
              <div
                ref={step3CanvasRef}
                className="col-span-12 lg:col-span-8 bg-surface-container/40 border border-outline rounded-tile p-6 relative min-h-[410px]"
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="font-fragment text-mono-xs text-primary">SCROLL STEP 03</span>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Questions on the tile
                  </h2>
                </div>

                {/* Dynamic SVG connectors from vague words -> question bubbles */}
                <svg
                  ref={step3SvgRef}
                  className="pointer-events-none absolute inset-0 w-full h-full z-20"
                  aria-hidden="true"
                >
                  {step3Paths.map((p) => (
                    <path
                      key={p.id}
                      data-draw-path
                      d={p.d}
                      fill="none"
                      stroke="#F07030"
                      strokeWidth="1.6"
                    />
                  ))}
                </svg>

                <div className="grid grid-cols-12 gap-6 items-start relative z-10">
                  <div className="col-span-12 md:col-span-6 pt-2">
                    {reducedMotion ? (
                      <div className="w-[348px] max-w-full">
                        <TravelingTile
                          text={text}
                          tokens={analysis.tokens}
                          isHeroEditable={false}
                          activeStep={3}
                          isStaticFallback
                        />
                      </div>
                    ) : (
                      <div
                        data-tile-dock="questions"
                        ref={(el) => {
                          dockRefs.current.questions = el;
                        }}
                        aria-hidden="true"
                        className="w-[348px] max-w-full min-h-[82px] pointer-events-none"
                      />
                    )}
                  </div>

                  <div className="col-span-12 md:col-span-6 space-y-2.5 pl-4">
                    {analysis.questions
                      .filter((q) => Boolean(q.vagueId))
                      .slice(0, 3)
                      .map((q, idx) => (
                        <div
                          key={q.id}
                          data-question-bubble={q.id}
                          data-vague-target={q.vagueId || ''}
                          className={`bg-surface-container border border-outline rounded-md p-3 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.6)] ${
                            idx % 2 === 1 ? 'md:translate-x-2' : ''
                          }`}
                        >
                          <header className="mb-1 flex items-center justify-between gap-2">
                            <span className="font-fragment text-mono-xs text-primary">
                              FROM “{q.word.toUpperCase()}”
                            </span>
                            <span className="font-fragment text-mono-xs text-on-surface-variant">
                              {q.category}
                            </span>
                          </header>
                          <p className="text-body-sm text-on-surface mb-2 text-balance">
                            {q.question}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {q.chips.map((chip) => {
                              const isSelected = selectedAnswers[q.id] === chip.label;
                              return (
                                <button
                                  key={chip.label}
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => onToggleAnswer(q.id, chip.label)}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-fragment text-mono-xs transition-colors ${
                                    isSelected
                                      ? 'bg-primary/15 border-primary text-primary'
                                      : 'bg-surface-container-high border-outline text-on-surface-variant hover:border-primary hover:text-on-surface'
                                  }`}
                                >
                                  {chip.icon && (
                                    <span
                                      className="material-symbols-outlined text-body-sm text-primary"
                                      aria-hidden="true"
                                    >
                                      {chip.icon}
                                    </span>
                                  )}
                                  <span>{chip.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}

                    {analysis.questions.some((q) => !q.vagueId) && (
                      <div className="pt-1 space-y-2">
                        <div className="font-fragment text-[10px] tracking-wider uppercase text-on-surface-variant">
                          Missing baseline areas · not yet mentioned
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {analysis.questions
                            .filter((q) => !q.vagueId)
                            .map((q) => (
                              <div
                                key={q.id}
                                data-question-bubble={q.id}
                                className="bg-surface-container border border-outline border-l-2 border-l-primary rounded-md p-2.5"
                              >
                                <div className="font-fragment text-[10px] text-primary mb-1">
                                  {q.category}
                                </div>
                                <p className="text-[12px] leading-snug text-on-surface mb-2">
                                  {q.question}
                                </p>
                                <div className="flex flex-wrap gap-1">
                                  {q.chips.map((chip) => {
                                    const isSelected = selectedAnswers[q.id] === chip.label;
                                    return (
                                      <button
                                        key={chip.label}
                                        type="button"
                                        onMouseDown={(e) => e.preventDefault()}
                                        onClick={() => onToggleAnswer(q.id, chip.label)}
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-fragment text-[10px] transition-colors ${
                                          isSelected
                                            ? 'bg-primary/15 border-primary text-primary'
                                            : 'bg-surface-container-high border-outline text-on-surface-variant hover:border-primary hover:text-on-surface'
                                        }`}
                                      >
                                        <span>{chip.label}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <aside className="col-span-12 lg:col-span-4 bg-surface-container border border-outline rounded-lg p-6">
                <div className="flex items-center gap-2 mb-4 pb-3 border-b border-outline">
                  <span className="material-symbols-outlined text-primary text-body-lg" aria-hidden="true">
                    chat_bubble
                  </span>
                  <span className="font-fragment text-mono-sm text-on-surface">
                    MOTION SPEC · STEP 03
                  </span>
                </div>
                <p className="text-body-md text-on-surface-variant mb-6">
                  Each vague word sprouts an animated SVG connector and a staggered question bubble with an inline answer chip.
                </p>
                <dl className="space-y-2 font-fragment text-mono-xs">
                  <div className="flex justify-between py-1 border-b border-outline-variant">
                    <dt className="text-on-surface-variant">DURATION</dt>
                    <dd className="text-on-surface">450ms (120ms stagger)</dd>
                  </div>
                  <div className="flex justify-between py-1 border-b border-outline-variant">
                    <dt className="text-on-surface-variant">EASING</dt>
                    <dd className="text-primary">cubic-bezier(0.22, 1.15, 0.36, 1)</dd>
                  </div>
                  <div className="flex justify-between py-1">
                    <dt className="text-on-surface-variant">TRIGGER</dt>
                    <dd className="text-on-surface">step-3 20% → 80%</dd>
                  </div>
                </dl>
              </aside>
            </div>
          </section>

          {/* =========================================================
               FRAME 4: SCROLL STEP 4 — "Baseline check"
               ========================================================= */}
          <section
            id="step-4"
            data-step="4"
            ref={(el) => {
              frameRefs.current[4] = el;
            }}
            className={
              reducedMotion
                ? 'py-10 border-b border-outline-variant'
                : 'absolute inset-0 flex items-center'
            }
          >
            <div className="w-full grid grid-cols-12 gap-gutter-xl items-start">
              <div className="col-span-12 lg:col-span-8 bg-surface-container/40 border border-outline rounded-tile p-7 relative">
                <div className="flex items-center justify-between mb-5">
                  <span className="font-fragment text-mono-xs text-primary">SCROLL STEP 04</span>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Baseline check
                  </h2>
                </div>

                <div className="flex flex-col items-center mb-5">
                  {reducedMotion ? (
                    <div className="w-[406px] max-w-full">
                      <TravelingTile
                        text={text}
                        tokens={analysis.tokens}
                        isHeroEditable={false}
                        activeStep={4}
                        isStaticFallback
                      />
                    </div>
                  ) : (
                    <div
                      data-tile-dock="baseline"
                      ref={(el) => {
                        dockRefs.current.baseline = el;
                      }}
                      aria-hidden="true"
                      className="w-[406px] max-w-full min-h-[92px] pointer-events-none"
                    />
                  )}

                  <svg className="w-full max-w-lg h-10 mt-1" viewBox="0 0 480 40" fill="none" aria-hidden="true">
                    <path data-draw-path d="M 240 0 L 48 38" stroke="#2A2A2A" strokeWidth="1.2" />
                    <path data-draw-path d="M 240 0 L 144 38" stroke="#F07030" strokeWidth="1.2" strokeDasharray="3 3" />
                    <path data-draw-path d="M 240 0 L 240 38" stroke="#2A2A2A" strokeWidth="1.2" />
                    <path data-draw-path d="M 240 0 L 336 38" stroke="#2A2A2A" strokeWidth="1.2" />
                    <path data-draw-path d="M 240 0 L 432 38" stroke="#2A2A2A" strokeWidth="1.2" />
                  </svg>
                </div>

                <div className="flex flex-col md:flex-row items-center gap-5">
                  <div className="grid grid-cols-5 gap-2 flex-1 w-full">
                    {analysis.baseline.map((b) => (
                      <div
                        key={b.key}
                        data-baseline-card
                        className={`bg-surface-container border ${
                          b.status === 'Vague' ? 'border-primary/50' : 'border-outline'
                        } rounded-md p-2.5 flex flex-col justify-between gap-3 min-w-0`}
                      >
                        <span className="text-label-md text-on-surface leading-snug break-words">
                          {b.label}
                        </span>
                        <span
                          role="status"
                          className={`inline-flex self-start px-2 py-0.5 rounded-sm font-fragment text-mono-xs ${badgeClasses(
                            b.status
                          )}`}
                        >
                          {b.status}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="bg-surface-container border border-outline rounded-md p-4 flex items-center gap-4 shrink-0">
                    <svg
                      className="w-16 h-16 -rotate-90"
                      viewBox="0 0 64 64"
                      aria-label={`${analysis.clarityPct}% baseline clarity`}
                    >
                      <circle cx="32" cy="32" r="26" stroke="#2A2A2A" strokeWidth="5" fill="none" />
                      <circle
                        ref={ringCircleRef}
                        cx="32"
                        cy="32"
                        r="26"
                        stroke="#F07030"
                        strokeWidth="5"
                        fill="none"
                        strokeDasharray={RING_CIRCUMFERENCE.toFixed(2)}
                        strokeDashoffset={
                          reducedMotion ? targetDashOffset.toFixed(2) : RING_CIRCUMFERENCE.toFixed(2)
                        }
                        strokeLinecap="round"
                      />
                    </svg>
                    <div>
                      <span
                        ref={ringPctRef}
                        className="font-headline text-headline-sm text-on-surface tabular-nums block"
                      >
                        {analysis.clarityPct}%
                      </span>
                      <span className="font-fragment text-mono-xs text-on-surface-variant">
                        {analysis.clearCount} / {analysis.baseline.length} CLEAR
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <aside className="col-span-12 lg:col-span-4 bg-surface-container border border-outline rounded-lg p-6">
                <div className="flex items-center gap-2 mb-4 pb-3 border-b border-outline">
                  <span className="material-symbols-outlined text-primary text-body-lg" aria-hidden="true">
                    checklist
                  </span>
                  <span className="font-fragment text-mono-sm text-on-surface">
                    MOTION SPEC · STEP 04
                  </span>
                </div>
                <p className="text-body-md text-on-surface-variant mb-6">
                  Tile slides top-center; 5 status cards drop and fan out beneath it while the clarity ring sweeps from 0% to {analysis.clarityPct}%.
                </p>
                <dl className="space-y-2 font-fragment text-mono-xs">
                  <div className="flex justify-between py-1 border-b border-outline-variant">
                    <dt className="text-on-surface-variant">DURATION</dt>
                    <dd className="text-on-surface">550ms (60ms fan stagger)</dd>
                  </div>
                  <div className="flex justify-between py-1 border-b border-outline-variant">
                    <dt className="text-on-surface-variant">EASING</dt>
                    <dd className="text-primary">cubic-bezier(0.22, 1.12, 0.36, 1)</dd>
                  </div>
                  <div className="flex justify-between py-1">
                    <dt className="text-on-surface-variant">TRIGGER</dt>
                    <dd className="text-on-surface">step-4 enter (scrub)</dd>
                  </div>
                </dl>
              </aside>
            </div>
          </section>

          {/* =========================================================
               FRAME 5: SCROLL STEP 5 — "Becoming the brief"
               ========================================================= */}
          <section
            id="step-5"
            data-step="5"
            ref={(el) => {
              frameRefs.current[5] = el;
            }}
            className={
              reducedMotion
                ? 'py-10 border-b border-outline-variant'
                : 'absolute inset-0 flex items-center'
            }
          >
            <div className="w-full grid grid-cols-12 gap-gutter-xl items-start">
              <div className="col-span-12 lg:col-span-8 bg-surface-container/40 border border-outline rounded-tile p-7 relative">
                <div className="flex items-center justify-between mb-5">
                  <span className="font-fragment text-mono-xs text-primary">SCROLL STEP 05</span>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Becoming the brief
                  </h2>
                </div>

                <article className="bg-surface-container border border-outline rounded-tile p-6 shadow-[0_0_56px_-14px_rgba(240,112,48,0.2)]">
                  <header className="flex items-center justify-between border-b border-outline pb-3 mb-4">
                    <div>
                      <h3 className="font-headline text-headline-sm text-on-surface">
                        Project Brief
                      </h3>
                      <span className="font-fragment text-mono-xs text-on-surface-variant">
                        5 SECTIONS · TRACED TO SOURCE
                      </span>
                    </div>
                    <span className="px-2.5 py-1 rounded-sm bg-primary-container text-on-primary-container font-fragment text-mono-xs">
                      DRAFT v1.0
                    </span>
                  </header>

                  <div className="space-y-3 mb-5">
                    {/* Section 1: Dock where the ONE TravelingTile converges */}
                    <div className="flex items-center justify-between gap-4">
                      {reducedMotion ? (
                        <div className="w-[395px] max-w-full">
                          <TravelingTile
                            text={text}
                            tokens={analysis.tokens}
                            isHeroEditable={false}
                            activeStep={5}
                            isStaticFallback
                          />
                        </div>
                      ) : (
                        <div
                          data-tile-dock="brief"
                          ref={(el) => {
                            dockRefs.current.brief = el;
                          }}
                          aria-hidden="true"
                          className="w-[395px] max-w-full min-h-[84px] pointer-events-none"
                        />
                      )}
                      <span
                        data-brief-part
                        className="font-fragment text-mono-xs text-on-surface-variant shrink-0 hidden sm:inline"
                      >
                        1. ORIGINAL REQUEST · TRACED
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div data-brief-part className="bg-surface-variant border border-outline rounded-md p-3">
                        <span className="font-fragment text-mono-xs text-on-success-container block mb-1">
                          2. SCOPE &amp; DELIVERABLES
                        </span>
                        <p className="text-body-sm text-on-surface">{analysis.brief.scope}</p>
                      </div>
                      <div data-brief-part className="bg-surface-variant border border-outline rounded-md p-3">
                        <span className="font-fragment text-mono-xs text-primary block mb-1">
                          3. TIMELINE
                        </span>
                        <p className="text-body-sm text-on-surface">{analysis.brief.timeline}</p>
                      </div>
                      <div data-brief-part className="bg-surface-variant border border-outline rounded-md p-3">
                        <span className="font-fragment text-mono-xs text-primary block mb-1">
                          4. VISUAL REFERENCES
                        </span>
                        <p className="text-body-sm text-on-surface">
                          {analysis.brief.visualReferences}
                        </p>
                      </div>
                      <div data-brief-part className="bg-surface-variant border border-outline rounded-md p-3">
                        <span className="font-fragment text-mono-xs text-on-error-container block mb-1">
                          5. OPEN GAPS ({analysis.brief.openGaps.length})
                        </span>
                        <p className="text-body-sm text-on-surface-variant">
                          {analysis.brief.openGaps.length
                            ? analysis.brief.openGaps.join(', ')
                            : 'All 5 baseline areas confirmed'}
                        </p>
                        {analysis.brief.answeredExtras?.length > 0 && (
                          <p className="text-body-sm text-on-success-container mt-1">
                            Confirmed: {analysis.brief.answeredExtras.join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <footer
                    data-brief-part
                    className="flex flex-wrap items-center gap-2 pt-4 border-t border-outline"
                  >
                    <button
                      id="copy-brief-btn"
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={onCopyBrief}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded bg-surface-container-high border border-outline text-on-surface font-label text-label-md hover:border-primary transition-colors"
                    >
                      <span className="material-symbols-outlined text-body-sm text-primary" aria-hidden="true">
                        content_copy
                      </span>
                      <span>Copy Brief</span>
                    </button>
                    <button
                      id="download-md-btn"
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={onDownloadMd}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded bg-surface-container-high border border-outline text-on-surface font-label text-label-md hover:border-primary transition-colors"
                    >
                      <span className="material-symbols-outlined text-body-sm text-primary" aria-hidden="true">
                        download
                      </span>
                      <span>Download .md</span>
                    </button>
                    <button
                      id="share-brief-btn"
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={onShareBrief}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded bg-surface-container-high border border-outline text-on-surface font-label text-label-md hover:border-primary transition-colors"
                    >
                      <span className="material-symbols-outlined text-body-sm text-primary" aria-hidden="true">
                        ios_share
                      </span>
                      <span>Share</span>
                    </button>
                    {feedbackMsg && (
                      <span
                        role="status"
                        className="font-fragment text-mono-xs text-on-success-container ml-auto"
                      >
                        {feedbackMsg}
                      </span>
                    )}
                  </footer>
                </article>
              </div>

              <aside className="col-span-12 lg:col-span-4 bg-surface-container border border-outline rounded-lg p-6">
                <div className="flex items-center gap-2 mb-4 pb-3 border-b border-outline">
                  <span className="material-symbols-outlined text-primary text-body-lg" aria-hidden="true">
                    merge
                  </span>
                  <span className="font-fragment text-mono-sm text-on-surface">
                    MOTION SPEC · STEP 05
                  </span>
                </div>
                <p className="text-body-md text-on-surface-variant mb-6">
                  The Prompt Tile, answered questions, and status tiles converge into the Project Brief card; the tile settles into Section 1.
                </p>
                <dl className="space-y-2 font-fragment text-mono-xs">
                  <div className="flex justify-between py-1 border-b border-outline-variant">
                    <dt className="text-on-surface-variant">DURATION</dt>
                    <dd className="text-on-surface">700ms (FLUID MERGE)</dd>
                  </div>
                  <div className="flex justify-between py-1 border-b border-outline-variant">
                    <dt className="text-on-surface-variant">EASING</dt>
                    <dd className="text-primary">cubic-bezier(0.16, 1, 0.3, 1)</dd>
                  </div>
                  <div className="flex justify-between py-1">
                    <dt className="text-on-surface-variant">TRIGGER</dt>
                    <dd className="text-on-surface">step-5 15% → 85%</dd>
                  </div>
                </dl>
              </aside>
            </div>
          </section>

          {/* =========================================================
               FRAME 6: FINAL CTA (Centered Floating Brief + CTA)
               ========================================================= */}
          <section
            id="final-cta"
            data-step="6"
            ref={(el) => {
              frameRefs.current[6] = el;
            }}
            className={
              reducedMotion
                ? 'py-14 flex flex-col items-center text-center space-y-6'
                : 'absolute inset-0 flex flex-col items-center justify-center text-center'
            }
          >
            {/* Floating Centered Project Brief Summary */}
            <div
              data-final-fade
              className="bg-surface-container border border-outline rounded-tile p-5 max-w-xl w-full shadow-[0_0_64px_-14px_rgba(240,112,48,0.22)] mb-5 text-left"
            >
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-outline">
                <span className="font-headline text-label-lg text-on-surface">Project Brief</span>
                <span className="font-fragment text-mono-xs text-primary">
                  {analysis.clarityPct}% CLARITY · {analysis.clearCount}/5 CLEAR
                </span>
              </div>

              <div className="flex justify-center mb-4">
                {reducedMotion ? (
                  <div className="w-[395px] max-w-full">
                    <TravelingTile
                      text={text}
                      tokens={analysis.tokens}
                      isHeroEditable={false}
                      activeStep={6}
                      isStaticFallback
                    />
                  </div>
                ) : (
                  <div
                    data-tile-dock="final"
                    ref={(el) => {
                      dockRefs.current.final = el;
                    }}
                    aria-hidden="true"
                    className="w-[395px] max-w-full min-h-[84px] pointer-events-none"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onCopyBrief}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded bg-surface-container-high border border-outline text-on-surface font-label text-body-sm hover:border-primary transition-colors"
                  >
                    Copy Brief
                  </button>
                  <button
                    type="button"
                    onClick={onDownloadMd}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded bg-surface-container-high border border-outline text-on-surface font-label text-body-sm hover:border-primary transition-colors"
                  >
                    Download .md
                  </button>
                </div>
                {feedbackMsg && (
                  <span className="font-fragment text-mono-xs text-on-success-container">
                    {feedbackMsg}
                  </span>
                )}
              </div>
            </div>

            <div
              data-final-part
              className="bg-surface-container border border-outline rounded-tile p-7 max-w-xl w-full shadow-[0_0_80px_-12px_rgba(240,112,48,0.28)] mb-5"
            >
              <span className="font-fragment text-mono-xs uppercase tracking-widest text-primary block mb-2">
                READY TO TRACE
              </span>
              <h2 className="font-headline text-headline-lg text-on-surface text-balance mb-3">
                Stop guessing what your client meant.
              </h2>
              <p className="text-body-md text-on-surface-variant mb-5 text-pretty">
                Paste a real Slack message, email, or voice note and generate a traceable brief in seconds.
              </p>
              <a
                href="#hero"
                id="final-try-btn"
                onClick={handleReturnToHero}
                className="inline-flex items-center justify-center gap-2 px-8 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 transition-opacity"
              >
                <span>Try it with your own client message</span>
              </a>
            </div>

            <footer
              data-final-part
              className="w-full max-w-4xl pt-4 border-t border-outline-variant flex flex-col sm:flex-row items-center justify-between gap-4 text-on-surface-variant"
            >
              <span className="font-fragment text-mono-xs">
                ClearScope · Every requirement traced to the words that started it.
              </span>
              <span className="font-fragment text-mono-xs">
                GSAP ScrollTrigger Ready
              </span>
            </footer>
          </section>
        </div>
      </main>
    </div>
  );
}
