import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { TravelingTile } from './TravelingTile.jsx';
import { buildConnectorPath } from './connectorPath.js';
import {
  AUTO_SCROLL_DURATION,
  AUTO_SCROLL_EASE,
  AUTO_TOUR_STAGES,
  SLIDE_TIMES,
  STAGE_SNAP_PROGRESS,
  STEP_ITEMS,
  STEP_SCROLL_PX,
  TILE_BASE_WIDTH,
  TOTAL_TIMELINE_UNITS,
} from './scrollConfig.js';
import { SAMPLE_CHIPS } from '../../lib/landingAnalyzer.js';
import { useScope } from '../../context/ScopeContext.jsx';

gsap.registerPlugin(ScrollTrigger);

const RING_CIRCUMFERENCE = 2 * Math.PI * 26;

function badgeClasses(status) {
  if (status === 'Clear') return 'bg-success-container text-on-success-container';
  if (status === 'Vague') return 'bg-primary-container text-on-primary-container';
  return 'bg-error-container text-on-error-container';
}

// Deterministic per-prompt seed so sub-block placement feels organic & varied per message
// without ever jumping during scroll/resize or causing cards/connectors to collide.
function promptSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function DesktopLandingStage({
  text,
  analysis,
  selectedAnswers,
  heroCopyHidden,
  onResetHeroCopy,
  onChangeText,
  onSelectSample,
  onToggleAnswer,
  onSetAnswer,
  onCopyBrief,
  onDownloadMd,
  onShareBrief,
  feedbackMsg,
  onAnalyseTrigger,
}) {
  const { clearWorkspace } = useScope();
  const stageWrapRef = useRef(null);
  const stageRef = useRef(null);
  const tileRef = useRef(null);
  const tileBackdropRef = useRef(null);
  const textareaRef = useRef(null);
  const gridRef = useRef(null);
  const glowRef = useRef(null);

  const frameRefs = useRef({});
  const dockRefs = useRef({});
  const traceCanvasRef = useRef(null);
  const traceSvgWrapRef = useRef(null);
  const traceSvgRef = useRef(null);
  const questionsCanvasRef = useRef(null);
  const questionsSvgWrapRef = useRef(null);
  const questionsSvgRef = useRef(null);
  const baselineCanvasRef = useRef(null);
  const baselineSvgWrapRef = useRef(null);
  const baselineSvgRef = useRef(null);
  const ringCircleRef = useRef(null);
  const ringPctRef = useRef(null);

  const masterTlRef = useRef(null);
  const dockMetricsRef = useRef({
    hero: { x: 430, y: 470, scale: 1 },
    trace: { x: 180, y: 310, scale: 0.6 },
    questions: { x: 180, y: 310, scale: 0.6 },
    baseline: { x: 517, y: 340, scale: 0.7 },
    brief: { x: 290, y: 390, scale: 0.68 },
    final: { x: 522, y: 252, scale: 0.68 },
  });

  // Vectors for Step 1 Absorb (box -> exact word in tile)
  const traceAbsorbVectorsRef = useRef([]);

  const [activeStep, setActiveStep] = useState(0);
  const [isHeroEditable, setIsHeroEditable] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [tracePaths, setTracePaths] = useState([]);
  const [questionsPaths, setQuestionsPaths] = useState([]);
  const [baselinePaths, setBaselinePaths] = useState([]);
  const [autoScrolling, setAutoScrolling] = useState(false);
  const [autoStageLabel, setAutoStageLabel] = useState('');
  const [isAtFinalSlide, setIsAtFinalSlide] = useState(false);
  const [isBubbleAnimating, setIsBubbleAnimating] = useState(false);
  const [nextBtnHidden, setNextBtnHidden] = useState(false);
  const [allQuestionsOpen, setAllQuestionsOpen] = useState(false);
  const [modalFilter, setModalFilter] = useState('all');
  const allQuestionsOpenRef = useRef(false);
  allQuestionsOpenRef.current = allQuestionsOpen;
  const pendingFocusRef = useRef(false);
  const targetPctRef = useRef(analysis.clarityPct);
  const currentTimeRef = useRef(0);
  const maxProgressSeenRef = useRef(0);
  const autoTourRef = useRef({ active: false, tween: null, timer: null });
  const programmaticLockUntilRef = useRef(0);
  const snapTweenRef = useRef(null);
  const scrollJumpTweenRef = useRef(null);
  const isBubbleAnimatingRef = useRef(false);
  const nextBtnRef = useRef(null);
  const bubbleRef = useRef(null);
  const bubbleSphereRef = useRef(null);
  const bubbleInnerRef = useRef(null);
  const bubbleShadowRef = useRef(null);
  const siblingRefs = useRef([]);
  const nextAnimTlRef = useRef(null);

  targetPctRef.current = analysis.clarityPct;

  const syncDynamicEffects = useCallback((time) => {
    const tile = tileRef.current;
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    const easeOutBack = (t) => {
      const c1 = 1.4;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    };

    // 1. Word underlines inside the ONE traveling tile
    if (tile) {
      const solidLines = tile.querySelectorAll('.tile-solid-line');
      solidLines.forEach((el, idx) => {
        const p = clamp01((time - (1.0 + idx * 0.05)) / 0.24);
        el.style.opacity = p.toFixed(3);
        el.style.transform = `scaleX(${p.toFixed(3)})`;
      });

      const wavyLines = tile.querySelectorAll('.tile-wavy-line');
      wavyLines.forEach((el, idx) => {
        const p = clamp01((time - (1.02 + idx * 0.06)) / 0.24);
        el.style.opacity = p.toFixed(3);
      });

      const vagueLabels = tile.querySelectorAll('.tile-word[data-word-kind="vague"] .tile-word-label');
      vagueLabels.forEach((el, idx) => {
        const p = clamp01((time - (1.02 + idx * 0.06)) / 0.22);
        el.style.color = p > 0.35 ? '#F07030' : '#F5F5F5';
        if (p > 0.6) el.classList.add('vague-word-pulse');
        else el.classList.remove('vague-word-pulse');
      });
    }

    // Fade fixed SVG connector overlays cleanly with their steps
    if (traceSvgWrapRef.current) {
      const enterOp = clamp01((time - 0.96) / 0.16);
      const exitOp = 1 - clamp01((time - 2.38) / 0.08);
      traceSvgWrapRef.current.style.opacity = (enterOp * exitOp).toFixed(3);
    }
    if (questionsSvgWrapRef.current) {
      const enterOp = clamp01((time - 2.42) / 0.14);
      const exitOp = 1 - clamp01((time - 3.04) / 0.16);
      questionsSvgWrapRef.current.style.opacity = (enterOp * exitOp).toFixed(3);
    }

    // 2. Step 1 (Trace) Boxes & SVG Connectors: Appear (1.06 -> 1.55), then Absorb into tile (1.90 -> 2.45)
    const traceCards = Array.from(frameRefs.current[1]?.querySelectorAll('[data-trace-card]') || []);
    const s1Paths = Array.from(traceSvgRef.current?.querySelectorAll('path[data-draw-path]') || []);
    const boxCount = Math.max(1, traceCards.length);
    const totalAbsorbWindow = 0.55; // Fixed total absorb duration (1.90 -> 2.45) regardless of 1..6 boxes
    const singleDur = boxCount === 1 ? 0.45 : 0.28;
    const staggerSpan = boxCount === 1 ? 0 : (totalAbsorbWindow - singleDur) / (boxCount - 1);

    let pulseBump = 0;

    traceCards.forEach((card, idx) => {
      const appearStart = 1.06 + (idx / boxCount) * 0.18;
      const appearProg = clamp01((time - appearStart) / 0.22);

      const absorbStart = 1.9 + idx * staggerSpan;
      const absorbProg = clamp01((time - absorbStart) / singleDur);

      if (absorbProg <= 0) {
        // Phase A: Appearing / resting on right with smooth slide-in + fade
        const tx = (1 - easeOutBack(appearProg)) * 22;
        card.style.opacity = appearProg.toFixed(3);
        card.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0) scale(${(0.92 + 0.08 * appearProg).toFixed(3)})`;
      } else {
        // Phase B: Shrinking & flying into exact word inside the tile along its connector
        const vec = traceAbsorbVectorsRef.current[idx] || { dx: -260, dy: 0 };
        const e = easeInOut(absorbProg);
        const tx = vec.dx * e;
        const ty = vec.dy * e;
        const sc = 1 - 0.72 * e;
        const op = 1 - clamp01((absorbProg - 0.55) / 0.45);
        card.style.opacity = op.toFixed(3);
        card.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;

        if (absorbProg > 0.7 && absorbProg < 1.0) {
          const hit = (absorbProg - 0.7) / 0.3;
          pulseBump = Math.max(pulseBump, Math.sin(hit * Math.PI) * 0.045);
        }
      }
    });

    // Explicitly guard fixed SVG overlay visibility by timeline window so lines never bleed onto Hero
    if (traceSvgWrapRef.current) {
      const showTraceSvg = time >= 0.98 && time <= 2.46;
      traceSvgWrapRef.current.style.opacity = showTraceSvg ? '1' : '0';
      traceSvgWrapRef.current.style.visibility = showTraceSvg ? 'visible' : 'hidden';
    }
    if (questionsSvgWrapRef.current) {
      const showQSvg = time >= 2.42 && time <= 3.12;
      questionsSvgWrapRef.current.style.opacity = showQSvg ? '1' : '0';
      questionsSvgWrapRef.current.style.visibility = showQSvg ? 'visible' : 'hidden';
    }
    if (baselineSvgWrapRef.current) {
      const showBSvg = time >= 3.18 && time <= 4.32;
      baselineSvgWrapRef.current.style.opacity = showBSvg ? '1' : '0';
      baselineSvgWrapRef.current.style.visibility = showBSvg ? 'visible' : 'hidden';
    }

    // Sync Trace SVG connectors (draw in completely before t=1.50, retract cleanly during absorb)
    s1Paths.forEach((pEl, idx) => {
      const len = pEl.getTotalLength ? pEl.getTotalLength() : 220;
      const drawStart = 1.04 + (idx / boxCount) * 0.18;
      const drawProg = clamp01((time - drawStart) / 0.22);

      const absorbStart = 1.9 + idx * staggerSpan;
      const absorbProg = clamp01((time - absorbStart) / singleDur);

      const visibleFrac = drawProg * (1 - absorbProg);
      pEl.style.strokeDasharray = `${len}`;
      pEl.style.strokeDashoffset = `${(len * (1 - visibleFrac)).toFixed(2)}`;
    });

    // Apply subtle pulse on tile inner wrapper & synced backdrop during absorption
    const pulseEl = tile?.querySelector('[data-tile-pulse]');
    const pulseScale = pulseBump > 0 ? `scale(${(1 + pulseBump).toFixed(4)})` : 'scale(1)';
    if (pulseEl) {
      pulseEl.style.transform = pulseScale;
    }
    const backdropPulse = tileBackdropRef.current?.firstElementChild;
    if (backdropPulse) {
      backdropPulse.style.transform = pulseScale;
    }

    // 3. Step 2 (Questions) Form Phase (2.46 -> 2.88):
    // Mirrors Step 1 (Trace) exactly: squiggly SVG lines draw from vague word underlines,
    // and question cards appear one by one with identical stagger, fade, and slide-in.
    const qBubbles = Array.from(frameRefs.current[2]?.querySelectorAll('[data-question-bubble]') || []);
    const bCount = Math.max(1, qBubbles.length);
    const s2Paths = Array.from(questionsSvgRef.current?.querySelectorAll('path[data-draw-path]') || []);
    const qPathCount = Math.max(1, s2Paths.length);

    s2Paths.forEach((pEl, idx) => {
      const len = pEl.getTotalLength ? pEl.getTotalLength() : 220;
      const drawStart = 2.46 + (idx / qPathCount) * 0.18;
      const drawProg = clamp01((time - drawStart) / 0.22);
      pEl.style.strokeDasharray = `${len}`;
      pEl.style.strokeDashoffset = `${(len * (1 - drawProg)).toFixed(2)}`;
    });

    qBubbles.forEach((bubble, idx) => {
      const appearStart = 2.48 + (idx / bCount) * 0.18;
      const appearProg = clamp01((time - appearStart) / 0.22);
      const tx = (1 - easeOutBack(appearProg)) * 22;
      bubble.style.opacity = appearProg.toFixed(3);
      bubble.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0) scale(${(0.92 + 0.08 * appearProg).toFixed(3)})`;
    });

    // 4. Step 3 (Baseline) Radial Connectors, Cards (enter + symmetric closing retract), and Progress Ring
    const s3Paths = Array.from(baselineSvgRef.current?.querySelectorAll('path[data-draw-path]') || []);
    const s3Cards = Array.from(frameRefs.current[3]?.querySelectorAll('[data-baseline-card]') || []);
    const s3EdgeDist = (idx, total) => Math.min(idx, Math.max(0, total - 1 - idx));

    s3Paths.forEach((pEl, idx) => {
      const len = pEl.getTotalLength ? pEl.getTotalLength() : 160;
      const enterStart = 3.28 + idx * 0.04;
      const enterProg = clamp01((time - enterStart) / 0.28);
      const exitStart = 4.02 + s3EdgeDist(idx, s3Paths.length) * 0.03;
      const exitProg = clamp01((time - exitStart) / 0.24);
      const visible = Math.max(0, enterProg * (1 - exitProg * exitProg));
      pEl.style.strokeDasharray = `${len}`;
      pEl.style.strokeDashoffset = `${(len * (1 - visible)).toFixed(2)}`;
    });

    s3Cards.forEach((card, idx) => {
      const enterStart = 3.34 + idx * 0.05;
      const enterProg = clamp01((time - enterStart) / 0.3);
      const exitStart = 3.98 + s3EdgeDist(idx, s3Cards.length) * 0.035;
      const exitProg = clamp01((time - exitStart) / 0.24);
      const exitEase = exitProg * exitProg;
      const opacity = Math.max(0, enterProg * (1 - exitEase));
      const y = (1 - easeOutBack(enterProg)) * -16 + exitEase * -18;
      const scale = 0.92 + 0.08 * enterProg - exitEase * 0.1;
      card.style.opacity = opacity.toFixed(3);
      card.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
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

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (isHeroEditable && pendingFocusRef.current) {
      pendingFocusRef.current = false;
      requestAnimationFrame(() => {
        textareaRef.current?.focus();
      });
    }
  }, [isHeroEditable]);

  const stopAutoScroll = useCallback(() => {
    const tour = autoTourRef.current;
    if (!tour.active && !tour.tween && !tour.timer) return;
    tour.active = false;
    clearTimeout(tour.timer);
    tour.timer = null;
    tour.tween?.kill();
    tour.tween = null;
    setAutoScrolling(false);
    setAutoStageLabel('');
  }, []);

  // Cancel auto-scroll / active jump on user input, and always snap to nearest step once manual scrolling settles
  useEffect(() => {
    let snapTimer = null;

    const clearSnap = () => {
      clearTimeout(snapTimer);
      snapTimer = null;
      snapTweenRef.current?.kill();
      snapTweenRef.current = null;
    };

    const scheduleSnap = () => {
      clearTimeout(snapTimer);
      snapTimer = setTimeout(() => {
        if (reducedMotion || autoTourRef.current.active || scrollJumpTweenRef.current || snapTweenRef.current) {
          return;
        }
        const st = masterTlRef.current?.scrollTrigger;
        if (!st) return;
        const span = st.end - st.start;
        if (span <= 0) return;

        const p = Math.max(0, Math.min(1, (window.scrollY - st.start) / span));
        let closest = STAGE_SNAP_PROGRESS[0];
        let bestDist = Math.abs(p - closest);
        for (const target of STAGE_SNAP_PROGRESS) {
          const d = Math.abs(p - target);
          if (d < bestDist) {
            bestDist = d;
            closest = target;
          }
        }
        if (bestDist < 0.004) return;

        const targetY = st.start + closest * span;
        const proxy = { y: window.scrollY };
        snapTweenRef.current = gsap.to(proxy, {
          y: targetY,
          duration: Math.max(0.24, Math.min(0.45, bestDist * 1.4)),
          ease: 'power2.out',
          onUpdate: () => window.scrollTo(0, proxy.y),
          onComplete: () => {
            snapTweenRef.current = null;
          },
          onInterrupt: () => {
            snapTweenRef.current = null;
          },
        });
      }, 140);
    };

    const onUserInterrupt = () => {
      if (allQuestionsOpenRef.current) return;
      if (autoTourRef.current.active) {
        stopAutoScroll();
      }
      if (scrollJumpTweenRef.current) {
        scrollJumpTweenRef.current.kill();
        scrollJumpTweenRef.current = null;
      }
      programmaticLockUntilRef.current = 0;
      clearSnap();
      scheduleSnap();
    };

    const onScroll = () => {
      if (allQuestionsOpenRef.current || autoTourRef.current.active || scrollJumpTweenRef.current || snapTweenRef.current) {
        return;
      }
      scheduleSnap();
    };

    window.addEventListener('wheel', onUserInterrupt, { passive: true });
    window.addEventListener('touchstart', onUserInterrupt, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    const onKey = (e) => {
      if (e.key === 'Escape' && allQuestionsOpenRef.current) {
        setAllQuestionsOpen(false);
        return;
      }
      if (e.target?.closest?.('input, textarea')) return;
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Space', 'Home', 'End'].includes(e.code)) {
        onUserInterrupt();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearSnap();
      scrollJumpTweenRef.current?.kill();
      scrollJumpTweenRef.current = null;
      window.removeEventListener('wheel', onUserInterrupt);
      window.removeEventListener('touchstart', onUserInterrupt);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKey);
      nextAnimTlRef.current?.kill();
      stopAutoScroll();
    };
  }, [reducedMotion, stopAutoScroll]);

  const scrollToStepTime = useCallback(
    (targetTime, focusHero = false) => {
      stopAutoScroll();
      nextAnimTlRef.current?.kill();
      nextAnimTlRef.current = null;
      isBubbleAnimatingRef.current = false;
      setIsBubbleAnimating(false);
      setNextBtnHidden(false);
      programmaticLockUntilRef.current = Date.now() + Math.round(AUTO_SCROLL_DURATION * 1000) + 400;
      if (focusHero) {
        pendingFocusRef.current = true;
        onResetHeroCopy?.();
      }
      if (reducedMotion) {
        const idx = Math.round(targetTime);
        const id = idx === 0 ? 'hero' : idx >= 5 ? 'final-cta' : `step-${idx}`;
        document.getElementById(id)?.scrollIntoView({ behavior: 'auto' });
        if (focusHero) setTimeout(() => textareaRef.current?.focus(), 60);
        return;
      }
      const st = masterTlRef.current?.scrollTrigger;
      if (!st) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const targetY =
        st.start + (targetTime / TOTAL_TIMELINE_UNITS) * (st.end - st.start);
      snapTweenRef.current?.kill();
      snapTweenRef.current = null;
      scrollJumpTweenRef.current?.kill();
      const scrollProxy = { y: window.scrollY };
      scrollJumpTweenRef.current = gsap.to(scrollProxy, {
        y: targetY,
        duration: AUTO_SCROLL_DURATION * 0.65,
        ease: AUTO_SCROLL_EASE,
        onUpdate: () => window.scrollTo(0, scrollProxy.y),
        onComplete: () => {
          scrollJumpTweenRef.current = null;
          if (focusHero) setTimeout(() => textareaRef.current?.focus(), 40);
        },
        onInterrupt: () => {
          scrollJumpTweenRef.current = null;
        },
      });
    },
    [reducedMotion, onResetHeroCopy, stopAutoScroll]
  );

  const startAutoScrollTour = useCallback(() => {
    stopAutoScroll();
    if (reducedMotion) {
      document.getElementById('step-1')?.scrollIntoView({ behavior: 'auto' });
      return;
    }
    const st = masterTlRef.current?.scrollTrigger;
    if (!st) return;

    const tour = autoTourRef.current;
    tour.active = true;
    setAutoScrolling(true);

    const runStage = (idx) => {
      if (!tour.active || idx >= AUTO_TOUR_STAGES.length) {
        stopAutoScroll();
        return;
      }
      const stage = AUTO_TOUR_STAGES[idx];
      setAutoStageLabel(stage.label);
      const targetY =
        st.start + (stage.time / TOTAL_TIMELINE_UNITS) * (st.end - st.start);
      const scrollProxy = { y: window.scrollY };
      tour.tween = gsap.to(scrollProxy, {
        y: targetY,
        duration: AUTO_SCROLL_DURATION,
        ease: AUTO_SCROLL_EASE,
        onUpdate: () => {
          if (tour.active) window.scrollTo(0, scrollProxy.y);
        },
        onComplete: () => {
          tour.tween = null;
          if (!tour.active) return;
          if (stage.pauseMs > 0 && idx + 1 < AUTO_TOUR_STAGES.length) {
            tour.timer = setTimeout(() => runStage(idx + 1), stage.pauseMs);
          } else {
            stopAutoScroll();
          }
        },
      });
    };

    runStage(0);
  }, [reducedMotion, stopAutoScroll]);

  const handleAnalyseClick = useCallback(() => {
    onAnalyseTrigger?.();
    startAutoScrollTour();
  }, [onAnalyseTrigger, startAutoScrollTour]);

  const handleNextSlideClick = useCallback(() => {
    // Prevent double-clicking mid-animation
    if (isBubbleAnimatingRef.current) return;
    stopAutoScroll();

    const curTime = currentTimeRef.current;
    const nextTime = SLIDE_TIMES.find((t) => t > curTime + 0.15);
    if (nextTime === undefined) return;

    const btn = nextBtnRef.current;
    const bubble = bubbleRef.current;

    if (reducedMotion) {
      isBubbleAnimatingRef.current = true;
      setIsBubbleAnimating(true);
      if (btn) {
        gsap.fromTo(btn, { opacity: 0.4 }, { opacity: 1, duration: 0.25 });
      }
      scrollToStepTime(nextTime, false);
      setTimeout(() => {
        isBubbleAnimatingRef.current = false;
        setIsBubbleAnimating(false);
      }, 280);
      return;
    }

    const st = masterTlRef.current?.scrollTrigger;
    const sphere = bubbleSphereRef.current;
    const inner = bubbleInnerRef.current;
    const shadow = bubbleShadowRef.current;
    if (!st || !btn || !bubble || !sphere || !inner) {
      scrollToStepTime(nextTime, false);
      return;
    }

    isBubbleAnimatingRef.current = true;
    setIsBubbleAnimating(true);

    const scrollDur = AUTO_SCROLL_DURATION;
    programmaticLockUntilRef.current = Date.now() + scrollDur * 1000 + 1000;

    const targetY =
      st.start + (nextTime / TOTAL_TIMELINE_UNITS) * (st.end - st.start);
    const scrollProxy = { y: window.scrollY };

    const startRect = btn.getBoundingClientRect();
    const bubbleRadius = 28; // 56x56 sphere
    const startX = startRect.left + startRect.width / 2 - bubbleRadius;
    const startY = startRect.top + startRect.height / 2 - bubbleRadius;

    // Right edge, vertically centered (clean open gutter clear of the right-edge xl progress rail)
    const sideX =
      window.innerWidth >= 1280
        ? window.innerWidth - 248
        : Math.max(window.innerWidth - 118, window.innerWidth * 0.85);
    const sideY = window.innerHeight / 2 - bubbleRadius;
    const btnCenterX = startRect.left + startRect.width / 2;
    const btnCenterY = startRect.top + startRect.height / 2;
    const mainSideCenterX = sideX + bubbleRadius;
    const mainSideCenterY = sideY + bubbleRadius;

    // 3 smaller sibling glossy orange 3D bubbles that burst out, float alongside/trail, and converge back
    const siblingSpecs = [
      { radius: 13, burstX: -36, burstY: -26, orbitX: -44, orbitY: -36, bobAmp: -12, delay: 0.03 },
      { radius: 9, burstX: 34, burstY: -20, orbitX: 44, orbitY: -24, bobAmp: 12, delay: 0.06 },
      { radius: 6.5, burstX: 22, burstY: 30, orbitX: -28, orbitY: 46, bobAmp: -13, delay: 0.09 },
    ];
    const siblings = siblingSpecs
      .map((spec, i) => ({ spec, el: siblingRefs.current[i] }))
      .filter((s) => Boolean(s.el));

    nextAnimTlRef.current?.kill();
    setNextBtnHidden(true);
    gsap.set(bubble, {
      x: startX,
      y: startY,
      scale: 0.72,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
    });
    gsap.set([sphere, inner], { rotationX: 0, rotationY: 0, scaleX: 1, scaleY: 1 });
    if (shadow) gsap.set(shadow, { scale: 0.75, y: 0, opacity: 0.55 });
    siblings.forEach(({ spec, el }) => {
      gsap.set(el, {
        x: btnCenterX - spec.radius,
        y: btnCenterY - spec.radius,
        scale: 0,
        opacity: 0,
      });
    });

    const tlBtn = gsap.timeline({
      onComplete: () => {
        nextAnimTlRef.current = null;
        isBubbleAnimatingRef.current = false;
        setIsBubbleAnimating(false);
        setNextBtnHidden(false);
      },
    });
    nextAnimTlRef.current = tlBtn;

    // 1. Pop out like a 3D glossy bubble with slight overshoot (~1.15)
    tlBtn.to(bubble, { scale: 1.15, duration: 0.2, ease: 'back.out(2.2)' }, 0);
    tlBtn.to(sphere, { rotationY: 14, rotationX: -10, duration: 0.22, ease: 'power2.out' }, 0);
    tlBtn.to(inner, { rotationY: -14, rotationX: 10, duration: 0.22, ease: 'power2.out' }, 0);
    if (shadow) tlBtn.to(shadow, { scale: 1.15, opacity: 0.75, duration: 0.22 }, 0);

    // 2. Float to right edge, vertically centered with squash-and-stretch + 3D travel tilt
    tlBtn.to(bubble, { x: sideX, y: sideY, scale: 1, scaleX: 1.07, scaleY: 0.94, duration: 0.4, ease: 'power3.out' }, 0.14);
    tlBtn.to(sphere, { rotationY: 15, rotationX: -8, duration: 0.4, ease: 'power2.out' }, 0.14);
    tlBtn.to(inner, { rotationY: -15, rotationX: 8, duration: 0.4, ease: 'power2.out' }, 0.14);
    if (shadow) tlBtn.to(shadow, { scale: 0.9, y: 8, opacity: 0.5, duration: 0.4 }, 0.14);

    // 2b. Gentle idle bob + 3D wobble + flat counter-rotated icon while next slide scrolls in
    const scrollStart = 0.2;
    const arrivalTime = scrollStart + scrollDur;
    const bobDuration = Math.max(0.35, (scrollDur - 0.36) / 4);

    siblings.forEach(({ spec, el }) => {
      const sibBobStart = 0.58 + spec.delay;
      const sibConvergeStart = arrivalTime - 0.04 + spec.delay * 0.4;
      const sibBobDur = Math.max(0.28, (sibConvergeStart - sibBobStart - 0.04) / 4);
      // Burst outward from button
      tlBtn.to(
        el,
        {
          x: btnCenterX + spec.burstX - spec.radius,
          y: btnCenterY + spec.burstY - spec.radius,
          scale: 1.15,
          opacity: 1,
          duration: 0.22,
          ease: 'back.out(2.4)',
        },
        spec.delay
      );
      // Float beside/trailing the main sphere on the right side
      tlBtn.to(
        el,
        {
          x: mainSideCenterX + spec.orbitX - spec.radius,
          y: mainSideCenterY + spec.orbitY - spec.radius,
          scale: 1,
          duration: 0.42,
          ease: 'power3.out',
        },
        0.16 + spec.delay
      );
      // Gentle independent idle bob while scrolling (finishes cleanly before converge)
      tlBtn.to(
        el,
        {
          y: mainSideCenterY + spec.orbitY + spec.bobAmp - spec.radius,
          duration: sibBobDur,
          ease: 'sine.inOut',
          yoyo: true,
          repeat: 3,
        },
        sibBobStart
      );
      // Converge and merge cleanly into the arriving tile button
      tlBtn.to(
        el,
        {
          x: () => {
            const r = nextBtnRef.current?.getBoundingClientRect();
            return r ? r.left + r.width / 2 - spec.radius : mainSideCenterX;
          },
          y: () => {
            const r = nextBtnRef.current?.getBoundingClientRect();
            return r ? r.top + r.height / 2 - spec.radius : mainSideCenterY;
          },
          scale: 0.3,
          opacity: 0,
          duration: 0.34,
          ease: 'power3.inOut',
          overwrite: 'auto',
        },
        sibConvergeStart
      );
    });

    tlBtn.to(
      scrollProxy,
      {
        y: targetY,
        duration: scrollDur,
        ease: AUTO_SCROLL_EASE,
        onUpdate: () => window.scrollTo(0, scrollProxy.y),
      },
      scrollStart
    );

    tlBtn.to(
      bubble,
      {
        y: sideY - 12,
        scaleX: 0.96,
        scaleY: 1.05,
        duration: bobDuration,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: 3,
      },
      0.56
    );
    tlBtn.to(
      sphere,
      {
        rotationY: -12,
        rotationX: 11,
        duration: bobDuration * 1.15,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: 2,
      },
      0.56
    );
    tlBtn.to(
      inner,
      {
        rotationY: 12,
        rotationX: -11,
        duration: bobDuration * 1.15,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: 2,
      },
      0.56
    );
    if (shadow) {
      tlBtn.to(
        shadow,
        {
          scale: 0.72,
          opacity: 0.32,
          duration: bobDuration,
          ease: 'sine.inOut',
          yoyo: true,
          repeat: 3,
        },
        0.56
      );
    }

    // 3. Fly back into the Next slide button inside the tile on the arrived slide
    tlBtn.to(
      bubble,
      {
        x: () => {
          const r = nextBtnRef.current?.getBoundingClientRect();
          return r ? r.left + r.width / 2 - bubbleRadius : sideX;
        },
        y: () => {
          const r = nextBtnRef.current?.getBoundingClientRect();
          return r ? r.top + r.height / 2 - bubbleRadius : sideY;
        },
        scale: 0.92,
        scaleX: 1.06,
        scaleY: 0.95,
        duration: 0.32,
        ease: 'power3.inOut',
      },
      arrivalTime
    );
    tlBtn.to(sphere, { rotationY: -15, rotationX: 10, duration: 0.32, ease: 'power3.inOut' }, arrivalTime);
    tlBtn.to(inner, { rotationY: 15, rotationX: -10, duration: 0.32, ease: 'power3.inOut' }, arrivalTime);

    // Quick squash & settle into the in-tile button
    tlBtn.to(
      bubble,
      { scaleX: 1.2, scaleY: 0.82, duration: 0.09, ease: 'power2.out' },
      arrivalTime + 0.32
    );
    tlBtn.to([sphere, inner], { rotationY: 0, rotationX: 0, duration: 0.12, ease: 'power2.out' }, arrivalTime + 0.32);
    if (shadow) tlBtn.to(shadow, { scale: 1.15, opacity: 0, duration: 0.14 }, arrivalTime + 0.32);
    tlBtn.to(
      bubble,
      {
        scaleX: 1,
        scaleY: 1,
        opacity: 0,
        duration: 0.14,
        ease: 'power2.inOut',
        onStart: () => {
          setNextBtnHidden(false);
          if (nextBtnRef.current) {
            gsap.fromTo(
              nextBtnRef.current,
              { scale: 0.84, opacity: 0 },
              { scale: 1, opacity: 1, duration: 0.24, ease: 'back.out(1.6)' }
            );
          }
        },
      },
      arrivalTime + 0.41
    );
  }, [reducedMotion, scrollToStepTime, stopAutoScroll]);

  const handleBackToTopClick = useCallback(
    (e) => {
      e?.preventDefault();
      if (isBubbleAnimatingRef.current) return;
      stopAutoScroll();
      if (reducedMotion) {
        scrollToStepTime(0, true);
        return;
      }
      isBubbleAnimatingRef.current = true;
      setIsBubbleAnimating(true);
      programmaticLockUntilRef.current = Date.now() + AUTO_SCROLL_DURATION * 1000 + 400;
      pendingFocusRef.current = true;
      onResetHeroCopy?.();
      const scrollProxy = { y: window.scrollY };
      gsap.to(scrollProxy, {
        y: 0,
        duration: AUTO_SCROLL_DURATION,
        ease: AUTO_SCROLL_EASE,
        onUpdate: () => window.scrollTo(0, scrollProxy.y),
        onComplete: () => {
          isBubbleAnimatingRef.current = false;
          setIsBubbleAnimating(false);
          setTimeout(() => textareaRef.current?.focus(), 60);
        },
      });
    },
    [reducedMotion, onResetHeroCopy, scrollToStepTime, stopAutoScroll]
  );

  const handleReturnToHero = useCallback(
    (e) => {
      e?.preventDefault();
      scrollToStepTime(0, true);
    },
    [scrollToStepTime]
  );

  // Measure dock rects relative to pinned stage (pinTop = 64px)
  const measureDocks = useCallback(() => {
    const stageEl = stageRef.current;
    const tileEl = tileRef.current;
    if (!stageEl || !tileEl || reducedMotion) return;

    const stageRect = stageEl.getBoundingClientRect();
    const pinTop = 64;
    const baseWidth = TILE_BASE_WIDTH;
    const measuredH = tileEl.offsetHeight || 100;
    const heroHeight = measuredH;
    const dockedHeight = measuredH;

    if (tileBackdropRef.current) {
      tileBackdropRef.current.style.height = `${measuredH}px`;
    }

    const next = {};
    const keys = ['hero', 'trace', 'questions', 'baseline', 'brief'];
    for (const key of keys) {
      const dockEl = dockRefs.current[key];
      if (!dockEl) continue;
      const r = dockEl.getBoundingClientRect();
      const scale = Math.max(0.45, Math.min(key === 'brief' ? 1.25 : 1.1, (r.width || baseWidth) / baseWidth));
      const targetH = key === 'hero' ? heroHeight : dockedHeight;
      dockEl.style.height = `${Math.round(targetH * scale)}px`;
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

  // Compute vertical-drop + outside-tile squiggle paths (exact SVG coords, zero letter/underline/button overlap)
  const measureConnectors = useCallback(() => {
    const tileEl = tileRef.current;
    const quoteEl = tileEl?.querySelector('[data-tile-quote-text]');
    if (!tileEl || !quoteEl) return;

    const tileRect = tileEl.getBoundingClientRect();
    const currentScale =
      tileRect.width > 0 ? tileRect.width / TILE_BASE_WIDTH : 1;

    const qRect = quoteEl.getBoundingClientRect();
    const unscaledQuoteBottom = (qRect.bottom - tileRect.top) / currentScale;

    // 1. Cluster all rendered words into visual lines (in unscaled tile coordinates)
    const lines = [];
    const wordLineMap = new Map();
    const allWordEls = Array.from(quoteEl.querySelectorAll('.tile-word'));
    allWordEls.forEach((el) => {
      const r = el.getBoundingClientRect();
      const uEl = el.querySelector('[data-underline]');
      const uRect = uEl ? uEl.getBoundingClientRect() : null;
      const relTop = (r.top - tileRect.top) / currentScale;
      const relBottom = (r.bottom - tileRect.top) / currentScale;
      const relUnderlineBottom = ((uRect ? uRect.bottom : r.bottom + 3) - tileRect.top) / currentScale;

      let line = lines.find((ln) => Math.abs(ln.top - relTop) < 16);
      if (!line) {
        line = { top: relTop, bottom: relBottom, underlineBottom: relUnderlineBottom };
        lines.push(line);
      } else {
        line.top = Math.min(line.top, relTop);
        line.bottom = Math.max(line.bottom, relBottom);
        line.underlineBottom = Math.max(line.underlineBottom, relUnderlineBottom);
      }
      wordLineMap.set(el, line);
    });
    lines.sort((a, b) => a.top - b.top);
    const lineIndexOf = (lineObj) => Math.max(0, lines.indexOf(lineObj));
    const lastLineIdx = Math.max(0, lines.length - 1);

    // 2. Group span tokens (same-line multi-word spans like "simple sa" center across their combined underline)
    const spanGroups = new Map();
    quoteEl.querySelectorAll('[data-span-id]').forEach((el) => {
      const id = el.getAttribute('data-span-id');
      if (!id) return;
      if (!spanGroups.has(id)) spanGroups.set(id, []);
      spanGroups.get(id).push(el);
    });

    const spanOffsets = {};
    spanGroups.forEach((els, id) => {
      const firstLineObj = wordLineMap.get(els[0]);
      const firstLineIdx = firstLineObj ? lineIndexOf(firstLineObj) : lastLineIdx;
      const sameLineEls = els.filter((el) => {
        const ln = wordLineMap.get(el);
        return ln ? lineIndexOf(ln) === firstLineIdx : true;
      });

      let minLeft = Infinity;
      let maxRight = -Infinity;
      let sumCenterY = 0;
      let maxUnderlineBottom = -Infinity;

      sameLineEls.forEach((el) => {
        const r = el.getBoundingClientRect();
        const uEl = el.querySelector('[data-underline]');
        const uRect = uEl ? uEl.getBoundingClientRect() : null;
        const leftSrc = uRect ? uRect.left : r.left;
        const rightSrc = uRect ? uRect.right : r.right;
        minLeft = Math.min(minLeft, (leftSrc - tileRect.left) / currentScale);
        maxRight = Math.max(maxRight, (rightSrc - tileRect.left) / currentScale);
        sumCenterY += (r.top + r.height / 2 - tileRect.top) / currentScale;
        maxUnderlineBottom = Math.max(
          maxUnderlineBottom,
          ((uRect ? uRect.bottom : r.bottom + 3) - tileRect.top) / currentScale
        );
      });

      spanOffsets[id] = {
        relCenterX: (minLeft + maxRight) / 2,
        relCenterY: sumCenterY / Math.max(1, sameLineEls.length),
        relUnderlineBottom: maxUnderlineBottom,
        lineIdx: firstLineIdx,
      };
    });

    const activeBtn = nextBtnRef.current;
    let btnBoxRel;
    if (activeBtn) {
      const br = activeBtn.getBoundingClientRect();
      btnBoxRel = {
        left: (br.left - tileRect.left) / currentScale,
        top: (br.top - tileRect.top) / currentScale,
        right: (br.right - tileRect.left) / currentScale,
        bottom: (br.bottom - tileRect.top) / currentScale,
      };
    } else {
      btnBoxRel = {
        left: TILE_BASE_WIDTH - 132,
        top: unscaledQuoteBottom + 56,
        right: TILE_BASE_WIDTH - 24,
        bottom: unscaledQuoteBottom + 88,
      };
    }

    const buildRoutes = (svgEl, canvasEl, dockEl, cards, prefix, isTargetVague, cardTransformTargets) => {
      const svgRect = svgEl
        ? svgEl.getBoundingClientRect()
        : reducedMotion && canvasEl
          ? canvasEl.getBoundingClientRect()
          : { left: 0, top: 0 };
      const ox = svgRect.left;
      const oy = svgRect.top;
      const dRect = dockEl.getBoundingClientRect();
      const dScale = (dRect.width || TILE_BASE_WIDTH * 0.56) / TILE_BASE_WIDTH;

      const prevTransforms = cardTransformTargets.map((c) => c.style.transform);
      cardTransformTargets.forEach((c) => {
        c.style.transform = 'none';
      });

      const quoteBottomScreen = dRect.top - oy + unscaledQuoteBottom * dScale;
      const tileExitX = dRect.right - ox + 16;
      const btnScreen = {
        left: dRect.left - ox + btnBoxRel.left * dScale,
        top: dRect.top - oy + btnBoxRel.top * dScale,
        right: dRect.left - ox + btnBoxRel.right * dScale,
        bottom: dRect.top - oy + btnBoxRel.bottom * dScale,
      };

      const rawItems = cards.map((card, idx) => {
        const spanId = card.getAttribute('data-span-target');
        const anchor = card.getAttribute('data-anchor') || '';
        const anchorXAttr = card.getAttribute('data-anchor-x');
        const statusAttr = card.getAttribute('data-status') || '';
        const cardRect = card.getBoundingClientRect();
        const x2 = cardRect.left - ox;
        const y2 = cardRect.top + cardRect.height / 2 - oy;
        const cardCenterX = cardRect.left + cardRect.width / 2 - ox;
        const cardCenterY = y2;

        const src = spanId ? spanOffsets[spanId] : null;
        const x1 = src ? dRect.left - ox + src.relCenterX * dScale : dRect.right - ox;
        const y1 = src
          ? dRect.top - oy + src.relUnderlineBottom * dScale
          : dRect.top + dRect.height * 0.55 - oy;
        const wordTargetY = src ? dRect.top - oy + src.relCenterY * dScale : y1;

        return {
          idx,
          anchor,
          anchorX: anchorXAttr ? parseFloat(anchorXAttr) : null,
          status: statusAttr,
          cardRect,
          cardCenterX,
          cardCenterY,
          x1,
          y1,
          x2,
          y2,
          wordTargetY,
          dx: x1 - cardCenterX,
          dy: wordTargetY - cardCenterY,
          isVague: isTargetVague(card),
          lineIdx: src ? src.lineIdx : lastLineIdx,
        };
      });

      cardTransformTargets.forEach((c, i) => {
        c.style.transform = prevTransforms[i];
      });

      const tileBottomScreen = Math.max(dRect.bottom - oy, quoteBottomScreen + 48);
      const safeFloorY = Math.max(tileBottomScreen + 16, btnScreen.bottom + 14);
      const pathsByIdx = new Array(rawItems.length);

      // Radial anchor routing (top / right / bottom around centered main statement tile)
      const radialItems = rawItems.filter((it) => it.anchor);
      if (radialItems.length === rawItems.length && radialItems.length > 0) {
        const tileTopY = dRect.top - oy;
        const tileBottomY = dRect.bottom - oy;
        const tileRightX = dRect.right - ox;
        const tileMidY = (tileTopY + tileBottomY) / 2;

        radialItems.forEach((item) => {
          let d = '';
          const explicitX =
            item.anchorX !== null && !Number.isNaN(item.anchorX)
              ? dRect.left - ox + dRect.width * item.anchorX
              : item.x1;
          if (item.anchor === 'top') {
            const sx = Math.max(dRect.left - ox + 36, Math.min(tileRightX - 36, explicitX));
            const sy = tileTopY;
            const ex = item.cardCenterX;
            const ey = item.cardRect.bottom - oy;
            const midY = (sy + ey) / 2;
            d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${sx.toFixed(1)} ${midY.toFixed(1)}, ${ex.toFixed(1)} ${midY.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`;
          } else if (item.anchor === 'right') {
            const sx = tileRightX;
            const sy = Math.max(tileTopY + 24, Math.min(tileBottomY - 24, item.cardCenterY || tileMidY));
            const ex = item.cardRect.left - ox;
            const ey = item.cardCenterY;
            const midX = (sx + ex) / 2;
            d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${midX.toFixed(1)} ${sy.toFixed(1)}, ${midX.toFixed(1)} ${ey.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`;
          } else {
            // bottom
            const sx = Math.max(dRect.left - ox + 36, Math.min(tileRightX - 36, explicitX));
            const sy = tileBottomY;
            const ex = item.cardCenterX;
            const ey = item.cardRect.top - oy;
            const midY = (sy + ey) / 2;
            d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${sx.toFixed(1)} ${midY.toFixed(1)}, ${ex.toFixed(1)} ${midY.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`;
          }
          pathsByIdx[item.idx] = {
            id: `${prefix}-${item.idx}`,
            d,
            isVague: item.isVague,
            status: item.status,
          };
        });

        return {
          paths: pathsByIdx,
          vectors: rawItems.map((it) => ({ dx: it.dx, dy: it.dy })),
        };
      }

      // Partition: upper-line words (multi-line quotes) route through the empty inter-line corridor
      // so they NEVER drop across lower lines' letters or underlines; bottom-line words drop straight
      // down clear below the tile + button into staggered lanes before exiting right & squiggling.
      const upperByLine = new Map();
      const bottomFloorItems = [];
      const bottomAboveBtnItems = [];

      rawItems.forEach((item) => {
        if (item.lineIdx < lastLineIdx && lines[item.lineIdx + 1]) {
          if (!upperByLine.has(item.lineIdx)) upperByLine.set(item.lineIdx, []);
          upperByLine.get(item.lineIdx).push(item);
        } else if (item.x1 >= btnScreen.left - 5 && item.x1 <= btnScreen.right + 5) {
          bottomAboveBtnItems.push(item);
        } else {
          bottomFloorItems.push(item);
        }
      });

      // Upper lines: drop straight down into empty inter-line corridor (rightmost shallowest -> zero crossing)
      upperByLine.forEach((lineItems, lnIdx) => {
        const sorted = [...lineItems].sort((a, b) => b.x1 - a.x1);
        const curLine = lines[lnIdx];
        const nextLine = lines[lnIdx + 1];
        const corridorTop = dRect.top - oy + curLine.underlineBottom * dScale + 2.5;
        const corridorBottom = Math.max(
          corridorTop + 2,
          dRect.top - oy + nextLine.top * dScale - 2.5
        );
        const span = Math.max(0, corridorBottom - corridorTop);

        sorted.forEach((item, rank) => {
          const dropY =
            sorted.length === 1
              ? corridorTop + span * 0.5
              : corridorTop + (rank / (sorted.length - 1)) * span;
          pathsByIdx[item.idx] = {
            id: `${prefix}-${item.idx}`,
            d: buildConnectorPath({
              x1: item.x1,
              y1: item.y1,
              x2: item.x2,
              y2: item.y2,
              dropY,
              tileExitX,
              isVague: item.isVague,
              waveSeed: item.idx,
              cornerRadius: 4,
            }),
            isVague: item.isVague,
          };
        });
      });

      // Fallback guard if a bottom-line word sits directly above the Next slide button:
      // drop straight down into the open breathing-room gap above the button, then exit right past tileExitX.
      if (bottomAboveBtnItems.length) {
        const sorted = [...bottomAboveBtnItems].sort((a, b) => b.x1 - a.x1);
        const gapTop = quoteBottomScreen + 5;
        const gapBottom = Math.max(gapTop + 3, btnScreen.top - 6);
        const span = Math.max(0, gapBottom - gapTop);
        sorted.forEach((item, rank) => {
          const dropY =
            sorted.length === 1
              ? gapTop + span * 0.45
              : gapTop + (rank / (sorted.length - 1)) * span;
          pathsByIdx[item.idx] = {
            id: `${prefix}-${item.idx}`,
            d: buildConnectorPath({
              x1: item.x1,
              y1: item.y1,
              x2: item.x2,
              y2: item.y2,
              dropY,
              tileExitX,
              isVague: item.isVague,
              waveSeed: item.idx,
              cornerRadius: 6,
            }),
            isVague: item.isVague,
          };
        });
      }

      // Bottom-line words (all single-line quotes + bottom row of multi-line quotes):
      // When every target card sits cleanly below the tile, drop straight down to each card's exact y2
      // for pure non-overlapping L-connectors; otherwise stagger lanes strictly below tile & button.
      const byRightFirst = [...bottomFloorItems].sort((a, b) => b.x1 - a.x1);
      const allBelowTile =
        byRightFirst.length > 0 && byRightFirst.every((it) => it.y2 >= safeFloorY + 6);
      byRightFirst.forEach((item, rank) => {
        const dropY = allBelowTile
          ? item.y2
          : Math.max(item.y1 + 24, safeFloorY) + rank * 16;
        const bendRatio =
          byRightFirst.length <= 1
            ? 0.5
            : 0.28 + (rank / (byRightFirst.length - 1)) * 0.44;
        pathsByIdx[item.idx] = {
          id: `${prefix}-${item.idx}`,
          d: buildConnectorPath({
            x1: item.x1,
            y1: item.y1,
            x2: item.x2,
            y2: item.y2,
            dropY,
            tileExitX: allBelowTile ? item.x2 : tileExitX,
            bendRatio,
            cornerRadius: 12,
          }),
          isVague: item.isVague,
        };
      });

      return {
        paths: pathsByIdx,
        vectors: rawItems.map((it) => ({ dx: it.dx, dy: it.dy })),
      };
    };

    // Step 1 (Trace)
    const s1Canvas = traceCanvasRef.current;
    const s1Dock = dockRefs.current.trace;
    if (s1Canvas && s1Dock) {
      const cards = Array.from(s1Canvas.querySelectorAll('[data-trace-card]'));
      const res = buildRoutes(
        traceSvgRef.current,
        s1Canvas,
        s1Dock,
        cards,
        's1',
        (c) => Boolean(c.getAttribute('data-vague-target')),
        cards
      );
      traceAbsorbVectorsRef.current = res.vectors;
      setTracePaths((prev) =>
        prev.length === res.paths.length &&
          prev.every((p, i) => p.d === res.paths[i].d && p.isVague === res.paths[i].isVague)
          ? prev
          : res.paths
      );
    }

    // Step 2 (Questions)
    const s2Canvas = questionsCanvasRef.current;
    const s2Dock = dockRefs.current.questions;
    if (s2Canvas && s2Dock) {
      const bubbles = Array.from(s2Canvas.querySelectorAll('[data-question-bubble]')).filter((el) =>
        Boolean(el.getAttribute('data-span-target'))
      );
      const res = buildRoutes(
        questionsSvgRef.current,
        s2Canvas,
        s2Dock,
        bubbles,
        's2',
        () => true,
        bubbles
      );
      setQuestionsPaths((prev) =>
        prev.length === res.paths.length && prev.every((p, i) => p.d === res.paths[i].d)
          ? prev
          : res.paths
      );
    }

    // Step 3 (Baseline)
    const s3Canvas = baselineCanvasRef.current;
    const s3Dock = dockRefs.current.baseline;
    if (s3Canvas && s3Dock) {
      const bCards = Array.from(s3Canvas.querySelectorAll('[data-baseline-card]'));
      const res = buildRoutes(
        baselineSvgRef.current,
        s3Canvas,
        s3Dock,
        bCards,
        's3',
        (c) => c.getAttribute('data-status') === 'Vague',
        bCards
      );
      setBaselinePaths((prev) =>
        prev.length === res.paths.length &&
          prev.every((p, i) => p.d === res.paths[i].d && p.status === res.paths[i].status)
          ? prev
          : res.paths
      );
    }
  }, [reducedMotion]);

  // Recompute docks & connectors cleanly on window resize and tile size changes
  useEffect(() => {
    let rafId = 0;
    const scheduleMeasure = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (!reducedMotion && masterTlRef.current?.scrollTrigger) {
          ScrollTrigger.refresh();
      const liveTime = (masterTlRef.current?.scrollTrigger?.progress || 0) * TOTAL_TIMELINE_UNITS;
      currentTimeRef.current = liveTime;
      syncDynamicEffects(liveTime);
        } else {
          measureDocks();
          measureConnectors();
        }
      });
    };
    window.addEventListener('resize', scheduleMeasure);
    let ro = null;
    if (typeof ResizeObserver !== 'undefined' && tileRef.current) {
      ro = new ResizeObserver(scheduleMeasure);
      ro.observe(tileRef.current);
    }
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleMeasure);
      ro?.disconnect();
    };
  }, [measureDocks, measureConnectors, syncDynamicEffects, reducedMotion]);

  // Recompute docks cleanly on text change (and sync without interrupting active scrolls on hero toggle)
  useLayoutEffect(() => {
    measureDocks();
    if (!reducedMotion && masterTlRef.current?.scrollTrigger) {
      ScrollTrigger.refresh();
      const liveTime = (masterTlRef.current?.scrollTrigger?.progress || 0) * TOTAL_TIMELINE_UNITS;
      currentTimeRef.current = liveTime;
      syncDynamicEffects(liveTime);
    }
  }, [text, reducedMotion, measureDocks]);

  useLayoutEffect(() => {
    measureDocks();
  }, [isHeroEditable, measureDocks]);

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
      const tileBackdrop = tileBackdropRef.current;
      if (!stageWrap || !stage || !tile) return;
      const tileEls = tileBackdrop ? [tile, tileBackdrop] : [tile];

      const onRefreshInit = () => {
        // ScrollTrigger unpins stage before re-measuring; docks are measured in onRefresh
        // once stage is back at its exact post-resize dimensions.
      };
      ScrollTrigger.addEventListener('refreshInit', onRefreshInit);

      measureDocks();
      measureConnectors();

      if (glowRef.current) {
        const h = dockMetricsRef.current.hero;
        const centerX = h.x + (TILE_BASE_WIDTH * h.scale) / 2 - 360;
        const centerY = h.y + 60 - 360;
        glowRef.current.style.transform = `translate3d(${centerX.toFixed(1)}px, ${centerY.toFixed(1)}px, 0)`;
      }

      gsap.set(tileEls, {
        x: () => dockMetricsRef.current.hero.x,
        y: () => dockMetricsRef.current.hero.y,
        scale: () => dockMetricsRef.current.hero.scale,
      });

      const frames = frameRefs.current;
      gsap.set(frames[0], { autoAlpha: 1, y: 0 });
      [1, 2, 3, 4, 5].forEach((i) => {
        if (frames[i]) gsap.set(frames[i], { autoAlpha: 0 });
      });

      const step3FanPaths = frameRefs.current[3]?.querySelectorAll('path[data-draw-path]');
      if (step3FanPaths) {
        step3FanPaths.forEach((p) => {
          gsap.set(p, { strokeDasharray: 100, strokeDashoffset: 100 });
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
          onRefresh: (self) => {
            measureDocks();
            gsap.set(frames[0], { autoAlpha: 1, y: 0 });
            [1, 2, 3, 4, 5].forEach((i) => {
              if (frames[i]) gsap.set(frames[i], { autoAlpha: 0 });
            });
            const h = dockMetricsRef.current.hero;
            gsap.set(tileEls, { x: h.x, y: h.y, scale: h.scale });
            tl.invalidate().progress(self.progress);
            const liveTime = self.progress * TOTAL_TIMELINE_UNITS;
            currentTimeRef.current = liveTime;
            measureConnectors();
            syncDynamicEffects(liveTime);
          },
          onUpdate: (self) => {
            const p = self.progress;
            const time = p * TOTAL_TIMELINE_UNITS;
            currentTimeRef.current = time;

            if (p > 0.08) maxProgressSeenRef.current = p;
            // Scrolling back to the top restores the Hero headline & chips after scrolling down
            if (p <= 0.015 && maxProgressSeenRef.current > 0.08) {
              maxProgressSeenRef.current = 0;
              onResetHeroCopy?.();
            }

            setIsHeroEditable((prev) => {
              const next = p <= 0.025;
              return prev === next ? prev : next;
            });
            setIsAtFinalSlide((prev) => {
              const next = time >= 5.55;
              return prev === next ? prev : next;
            });

            // Sync 5-item right-edge step rail (00 HERO -> 01 TRACE -> 02 QUESTIONS -> 03 BASELINE -> 04 BRIEF)
            let step = 0;
            if (time >= 4.45) step = 4;
            else if (time >= 3.45) step = 3;
            else if (time >= 2.42) step = 2;
            else if (time >= 0.45) step = 1;
            setActiveStep((prev) => (prev === step ? prev : step));

            syncDynamicEffects(time);

            if (gridRef.current) {
              gridRef.current.style.setProperty('--grid-offset', `${-(p * 320).toFixed(1)}px`);
            }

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
      // STEP 0 -> STEP 1 (TRACE): DIAGONAL LIFT OFF WHILE COMPRESSING (t: 0.0 -> 1.3)
      // ---------------------------------------------------------
      const heroCopy = frames[0]?.querySelectorAll('[data-hero-fade]');
      if (heroCopy?.length) {
        tl.fromTo(
          heroCopy,
          { opacity: 1, y: 0 },
          { opacity: 0, y: -80, ease: 'power2.out', duration: 0.45 },
          0.02
        );
      }
      tl.fromTo(frames[0], { autoAlpha: 1, y: 0 }, { autoAlpha: 0, duration: 0.25 }, 0.35);

      // Continuous diagonal move up-left while scaling down directly into Step 1 dock
      tl.fromTo(
        tileEls,
        {
          x: () => dockMetricsRef.current.hero.x,
          y: () => dockMetricsRef.current.hero.y,
          scale: () => dockMetricsRef.current.hero.scale,
        },
        {
          x: () => dockMetricsRef.current.trace.x,
          y: () => dockMetricsRef.current.trace.y,
          scale: () => dockMetricsRef.current.trace.scale,
          ease: 'power3.inOut',
          duration: 0.85,
        },
        0.04
      );
      tl.to(
        tileEls,
        {
          scale: () => dockMetricsRef.current.trace.scale,
          ease: 'back.out(1.25)',
          duration: 0.16,
        },
        0.89
      );

      // Step 1 (Trace) container fades in cleanly behind the arriving tile (unscaled for invariant connectors)
      tl.fromTo(
        frames[1],
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: 0.42, ease: 'power3.out' },
        0.66
      );

      // ---------------------------------------------------------
      // STEP 1 -> STEP 2: ABSORB (1.90->2.45) THEN QUESTIONS FORM (2.45->3.0)
      // ---------------------------------------------------------
      tl.to(frames[1], { autoAlpha: 0, duration: 0.18 }, 2.4);
      tl.to(frames[2], { autoAlpha: 1, duration: 0.22 }, 2.44);
      tl.to(
        tileEls,
        {
          x: () => dockMetricsRef.current.questions.x,
          y: () => dockMetricsRef.current.questions.y,
          scale: () => dockMetricsRef.current.questions.scale,
          ease: 'power3.inOut',
          duration: 0.25,
        },
        2.42
      );

      // ---------------------------------------------------------
      // STEP 2 -> STEP 3: BASELINE CHECK (t: 3.05 -> 4.0)
      // ---------------------------------------------------------
      tl.to(frames[2], { autoAlpha: 0, duration: 0.22 }, 3.05);
      tl.to(frames[3], { autoAlpha: 1, duration: 0.25 }, 3.12);
      tl.to(
        tileEls,
        {
          x: () => dockMetricsRef.current.baseline.x,
          y: () => dockMetricsRef.current.baseline.y,
          scale: () => dockMetricsRef.current.baseline.scale,
          ease: 'power3.inOut',
          duration: 0.36,
        },
        3.05
      );

      // ---------------------------------------------------------
      // STEP 3 -> STEP 4: CLOSING RETRACT + BECOMING THE BRIEF (t: 3.98 -> 5.0)
      // ---------------------------------------------------------
      tl.to(frames[3], { autoAlpha: 0, duration: 0.2 }, 4.2);
      tl.to(frames[4], { autoAlpha: 1, duration: 0.26 }, 4.24);
      tl.to(
        tileEls,
        {
          x: () => dockMetricsRef.current.brief.x,
          y: () => dockMetricsRef.current.brief.y,
          scale: () => dockMetricsRef.current.brief.scale,
          ease: 'power3.inOut',
          duration: 0.38,
        },
        4.18
      );

      const briefParts = frames[4]?.querySelectorAll('[data-brief-part]');
      if (briefParts?.length) {
        tl.fromTo(
          briefParts,
          { opacity: 0, y: 14, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, stagger: 0.06, duration: 0.32, ease: 'power3.out' },
          4.4
        );
      }

      tl.to({}, { duration: 0.25 }, 4.75);

      if (document.fonts?.ready) {
        document.fonts.ready.then(() => {
          ScrollTrigger.refresh();
      const liveTime = (masterTlRef.current?.scrollTrigger?.progress || 0) * TOTAL_TIMELINE_UNITS;
      currentTimeRef.current = liveTime;
      syncDynamicEffects(liveTime);
        });
      }

      return () => {
        ScrollTrigger.removeEventListener('refreshInit', onRefreshInit);
        masterTlRef.current = null;
      };
    });

    return () => mm.revert();
  }, [reducedMotion, measureDocks, measureConnectors, syncDynamicEffects, onResetHeroCopy]);

  const targetDashOffset =
    RING_CIRCUMFERENCE - (analysis.clarityPct / 100) * RING_CIRCUMFERENCE;

  const vagueQuestions = analysis.questions.filter((q) => Boolean(q.vagueId));
  const seed = promptSeed(text || '');
  const baselineStaggers = [0, 18, 6, 22, 12];
  const step3Offsets = analysis.baseline.map((_, i) => baselineStaggers[(i + (seed % 5)) % 5]);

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
          </div>
          <nav aria-label="Primary" className="flex items-center gap-gutter-lg">
            <a
              href="#step-1"
              onClick={(e) => {
                e.preventDefault();
                scrollToStepTime(1.55, false);
              }}
              className="font-label text-label-md text-on-surface-variant hover:text-on-surface transition-colors duration-150"
            >
              Workflow
            </a>
            <a
              href="#step-4"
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
            <a
              href="#hero"
              onClick={handleReturnToHero}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90 transition-opacity duration-150"
            >
              <span>Try ClearScope</span>
            </a>
          </nav>
        </div>
      </header>

      {/* Right-Edge 5-Step Vertical Progress Rail (00 HERO -> 04 BRIEF) */}
      <aside
        aria-label="Scroll progress"
        className="fixed right-6 top-1/2 -translate-y-1/2 z-40 hidden xl:flex flex-col items-end gap-gutter-md"
      >
        {STEP_ITEMS.map((item) => {
          const isActive = activeStep === item.step;
          return (
            <a
              key={item.id + item.step}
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
                className={`font-fragment text-mono-xs transition-colors ${isActive
                  ? 'text-on-surface'
                  : 'text-on-surface-variant group-hover:text-on-surface'
                  }`}
              >
                {item.label}
              </span>
              <span
                className={`step-dot rounded-full transition-all ${isActive
                  ? 'w-2.5 h-2.5 bg-primary shadow-[0_0_12px_#F07030]'
                  : 'w-2 h-2 bg-outline group-hover:bg-primary'
                  }`}
              />
            </a>
          );
        })}
      </aside>

      {/* Optional Auto-scroll Status / Pause pill (only shown during Analyse auto-tour) */}
      {autoScrolling && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 pointer-events-none">
          <button
            type="button"
            onClick={stopAutoScroll}
            className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface-container/95 border border-primary/50 text-on-surface shadow-[0_8px_28px_-6px_rgba(240,112,48,0.35)] backdrop-blur-md font-fragment text-mono-xs hover:border-primary transition-colors"
          >
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" aria-hidden="true" />
            <span>{autoStageLabel || 'Auto-scrolling'}</span>
            <span className="text-on-surface-variant">· Pause</span>
          </button>
        </div>
      )}

      {/* Floating Vibrant #F07030 3D Glossy Sphere + Sibling Bubbles Overlay */}
      {!reducedMotion && (
        <>
          {[0, 1, 2].map((i) => {
            const sizeCls =
              i === 0 ? 'w-[26px] h-[26px]' : i === 1 ? 'w-[18px] h-[18px]' : 'w-[13px] h-[13px]';
            const glossCls =
              i === 0
                ? 'top-[3px] left-[4px] w-2.5 h-1.5'
                : i === 1
                  ? 'top-[2px] left-[3px] w-2 h-1'
                  : 'top-[1.5px] left-[2px] w-1.5 h-1';
            return (
              <div
                key={`sib-${i}`}
                ref={(el) => {
                  siblingRefs.current[i] = el;
                }}
                aria-hidden="true"
                style={{ willChange: 'transform, opacity' }}
                className={`fixed top-0 left-0 ${sizeCls} rounded-full bubble-sibling-3d overflow-hidden pointer-events-none opacity-0 z-[44]`}
              >
                <span
                  className={`pointer-events-none absolute ${glossCls} rounded-full -rotate-[30deg] bubble-sphere-gloss`}
                />
              </div>
            );
          })}
          <div
            id="next-slide-bubble"
            ref={bubbleRef}
            aria-hidden="true"
            style={{ willChange: 'transform, opacity' }}
            className="fixed top-0 left-0 w-14 h-14 bubble-sphere-stage pointer-events-none opacity-0 z-[45]"
          >
            <div
              ref={bubbleShadowRef}
              style={{ willChange: 'transform, opacity' }}
              className="absolute left-1/2 -bottom-3 -translate-x-1/2 w-12 h-3.5 rounded-full bubble-sphere-shadow pointer-events-none"
            />
            <div
              ref={bubbleSphereRef}
              style={{ willChange: 'transform' }}
              className="relative w-14 h-14 rounded-full bubble-sphere-3d flex items-center justify-center overflow-hidden"
            >
              <span className="pointer-events-none absolute top-1.5 left-2.5 w-6 h-3.5 rounded-full -rotate-[32deg] bubble-sphere-gloss" />
              <span className="pointer-events-none absolute bottom-1 right-2 w-4 h-2 rounded-full -rotate-[24deg] bubble-sphere-rim" />
              <span
                ref={bubbleInnerRef}
                style={{ willChange: 'transform' }}
                className="relative z-10 text-[#0A0A0A] drop-shadow-[0_1px_1px_rgba(255,255,255,0.45)] flex items-center justify-center"
              >
                <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6" aria-hidden="true">
                  <path
                    d="M12 5V19M12 19L6.5 13.5M12 19L17.5 13.5"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </div>
          </div>
        </>
      )}

      {/* Traveling Tile Glass Backdrop (z-28, sits below z-29 connector SVGs and z-30 tile text/button) */}
      {!reducedMotion && (
        <div
          ref={tileBackdropRef}
          aria-hidden="true"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: `${TILE_BASE_WIDTH}px`,
            transformOrigin: 'top left',
            willChange: 'transform',
            zIndex: 28,
          }}
          className="pointer-events-none"
        >
          <div
            style={{ willChange: 'transform' }}
            className={`w-full h-full prompt-tile-glass border ${activeStep >= 4 ? 'border-primary/40' : 'border-outline'
              } rounded-tile transition-colors duration-150`}
          />
        </div>
      )}

      {/* Viewport SVG Connector Overlays (z-29 < tile text/button z-30, all #F07030 orange) */}
      {!reducedMotion && (
        <>
          <div
            ref={traceSvgWrapRef}
            aria-hidden="true"
            className="fixed inset-0 pointer-events-none z-[29] opacity-0"
          >
            <svg ref={traceSvgRef} className="w-full h-full">
              {tracePaths.map((p) => (
                <path
                  key={p.id}
                  data-draw-path
                  d={p.d}
                  fill="none"
                  stroke={p.isVague ? '#F07030' : '#22C55E'}
                  strokeWidth="2"
                  strokeLinecap="round"
                  opacity={p.isVague ? '0.96' : '0.92'}
                />
              ))}
            </svg>
          </div>
          <div
            ref={questionsSvgWrapRef}
            aria-hidden="true"
            className="fixed inset-0 pointer-events-none z-[29] opacity-0"
          >
            <svg ref={questionsSvgRef} className="w-full h-full">
              {questionsPaths.map((p) => (
                <path
                  key={p.id}
                  data-draw-path
                  d={p.d}
                  fill="none"
                  stroke="#F07030"
                  strokeWidth="2"
                  strokeLinecap="round"
                  opacity="0.98"
                />
              ))}
            </svg>
          </div>
          <div
            ref={baselineSvgWrapRef}
            aria-hidden="true"
            className="fixed inset-0 pointer-events-none z-[29] opacity-0"
          >
            <svg ref={baselineSvgRef} className="w-full h-full">
              {baselinePaths.map((p) => {
                const stroke =
                  p.status === 'Clear'
                    ? '#22C55E'
                    : p.status === 'Vague'
                      ? '#F07030'
                      : 'rgba(239, 68, 68, 0.72)';
                return (
                  <path
                    key={p.id}
                    data-draw-path
                    d={p.d}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={p.status === 'Missing' ? '1.6' : '2'}
                    strokeLinecap="round"
                    opacity="0.95"
                  />
                );
              })}
            </svg>
          </div>
        </>
      )}

      {/* ONE Real Traveling Prompt Tile Foreground (z-30, strictly above z-29 connector SVGs) */}
      {!reducedMotion && (
        <TravelingTile
          ref={tileRef}
          textareaRef={textareaRef}
          nextBtnRef={nextBtnRef}
          text={text}
          tokens={analysis.tokens}
          isHeroEditable={isHeroEditable}
          activeStep={activeStep}
          onChangeText={onChangeText}
          onAnalyse={handleAnalyseClick}
          onNextSlide={handleNextSlideClick}
          onBackToTop={handleBackToTopClick}
          isAtFinalSlide={isAtFinalSlide}
          isBubbleAnimating={isBubbleAnimating}
          nextBtnHidden={nextBtnHidden}
          hasSeparateBackdrop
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
            <div
              data-hero-fade
              className="max-w-3xl mx-auto mb-7"
            >
              <div
                style={{
                  transform: heroCopyHidden ? 'translateY(-80px)' : 'translateY(0px)',
                  opacity: heroCopyHidden ? 0 : 1,
                  transition: 'transform 500ms ease-out, opacity 500ms ease-out',
                  pointerEvents: heroCopyHidden ? 'none' : 'auto',
                }}
              >
                <h1 className="font-headline text-[54px] lg:text-display-lg leading-[1.06] tracking-[-2.2px] font-bold text-on-surface text-balance mb-4">
                  Turn vague requests into <span className="text-primary">clear</span> decisions.
                </h1>
                <p className="text-body-lg text-on-surface-variant max-w-2xl mx-auto text-pretty">
                  Type any client message below. Watch one single tile detach, trace every ambiguous word, and assemble a structured brief.
                </p>
              </div>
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
                  onNextSlide={() => scrollToStepTime(1.55, false)}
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
                className="w-[580px] max-w-full mx-auto mb-6 min-h-[124px] pointer-events-none"
              />
            )}

            <div data-hero-fade className="flex flex-wrap items-center justify-center gap-gutter-sm">
              <div
                style={{
                  transform: heroCopyHidden ? 'translateY(-80px)' : 'translateY(0px)',
                  opacity: heroCopyHidden ? 0 : 1,
                  transition: 'transform 500ms ease-out, opacity 500ms ease-out',
                  pointerEvents: heroCopyHidden ? 'none' : 'auto',
                }}
                className="flex flex-wrap items-center justify-center gap-gutter-sm"
              >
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
            </div>
          </section>

          {/* =========================================================
               FRAME 1: STEP 01 TRACE — "Tracing the words"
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
            <div className="w-full max-w-6xl mx-auto xl:pr-20">
              <div
                ref={traceCanvasRef}
                className="bg-surface-container/40 border border-outline rounded-tile p-8 pb-10 relative min-h-[600px] flex flex-col"
              >
                <div className="flex items-center justify-between gap-4 mb-4">
                  <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 font-fragment text-mono-xs text-primary tracking-wider">
                    STEP 01 / 04
                  </span>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Tracing the words
                  </h2>
                </div>

                {/* Static fallback SVG connectors in reduced-motion mode (z-[5] < z-10 quote text & button) */}
                {reducedMotion && (
                  <svg
                    ref={traceSvgRef}
                    className="pointer-events-none absolute inset-0 w-full h-full z-[5]"
                    aria-hidden="true"
                  >
                    {tracePaths.map((p) => (
                      <path
                        key={p.id}
                        data-draw-path
                        d={p.d}
                        fill="none"
                        stroke={p.isVague ? '#F07030' : '#22C55E'}
                        strokeWidth="2"
                        strokeLinecap="round"
                        opacity={p.isVague ? '0.96' : '0.92'}
                      />
                    ))}
                  </svg>
                )}

                {(() => {
                  const topTrace = analysis.classifications[0] || null;
                  const rightTrace = analysis.classifications[1] || null;
                  const bottomTraces = analysis.classifications.slice(2);
                  const renderTraceCard = (c, anchor, extraClass = '') => (
                    <div
                      key={c.id}
                      data-trace-card={c.id}
                      data-span-target={c.spanId || ''}
                      data-vague-target={c.vagueId || ''}
                      data-anchor={anchor}
                      className={`bg-surface-container border ${c.kind === 'vague' ? 'border-primary/50' : 'border-success/45'
                        } rounded-md px-5 py-4 space-y-1.5 ${extraClass}`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={`font-crimson-italic text-[22px] leading-snug truncate ${c.kind === 'vague' ? 'text-primary' : 'text-on-surface'
                            }`}
                        >
                          “{c.word}”
                        </span>
                        <span
                          className={`font-fragment text-xs shrink-0 ${c.kind === 'vague' ? 'text-primary' : 'text-on-success-container'
                            }`}
                        >
                          {c.badge}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-on-surface-variant">
                        {c.kind === 'vague'
                          ? 'Subjective wording flagged by lexicon — needs a concrete client decision.'
                          : 'Exact quote verified verbatim in code — never assumed or paraphrased.'}
                      </p>
                    </div>
                  );

                  return (
                    <div className="my-auto flex flex-col gap-10 relative z-10">
                      {topTrace && (
                        <div className="flex justify-center">
                          {renderTraceCard(topTrace, 'top', 'w-full max-w-[460px]')}
                        </div>
                      )}

                      <div className="flex items-center justify-center gap-10">
                        <div className="w-[500px] max-w-full shrink-0">
                          {reducedMotion ? (
                            <div className="w-[500px] max-w-full">
                              <TravelingTile
                                text={text}
                                tokens={analysis.tokens}
                                isHeroEditable={false}
                                activeStep={1}
                                onNextSlide={() => scrollToStepTime(2.88, false)}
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
                              className="w-[500px] max-w-full min-h-[88px] pointer-events-none"
                            />
                          )}
                        </div>

                        {rightTrace && renderTraceCard(rightTrace, 'right', 'w-[280px] shrink-0 py-5')}
                      </div>

                      {bottomTraces.length > 0 && (
                        <div
                          className={
                            bottomTraces.length === 1
                              ? 'flex justify-center'
                              : 'grid grid-cols-2 gap-4 w-full max-w-[820px] mx-auto'
                          }
                        >
                          {bottomTraces.map((c) =>
                            renderTraceCard(
                              c,
                              'bottom',
                              bottomTraces.length === 1 ? 'w-full max-w-[460px]' : 'w-full'
                            )
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </section>

          {/* =========================================================
               FRAME 2: STEP 02 QUESTIONS — "Questions on the tile"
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
            <div className="w-full max-w-6xl mx-auto xl:pr-20">
              <div
                ref={questionsCanvasRef}
                className="bg-surface-container/40 border border-outline rounded-tile p-8 pb-10 relative min-h-[600px] flex flex-col"
              >
                <div className="flex items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 font-fragment text-mono-xs text-primary tracking-wider">
                      STEP 02 / 04
                    </span>
                    <button
                      id="answer-all-questions-btn"
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        stopAutoScroll();
                        setAllQuestionsOpen(true);
                      }}
                      className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md bg-primary text-on-primary font-label text-xs font-semibold hover:opacity-90 transition-opacity shadow-[0_6px_18px_-6px_rgba(240,112,48,0.65)]"
                    >
                      <span>Answer all questions</span>
                      <span className="px-1.5 py-0.5 rounded bg-black/25 font-fragment text-[10px] leading-none">
                        {(analysis.allQuestions || []).filter((q) => Boolean(selectedAnswers[q.id]?.trim?.())).length}/{(analysis.allQuestions || []).length}
                      </span>
                    </button>
                  </div>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Questions on the tile
                  </h2>
                </div>

                {/* Static fallback SVG connectors in reduced-motion mode (z-[5] < z-10 quote text & button) */}
                {reducedMotion && (
                  <svg
                    ref={questionsSvgRef}
                    className="pointer-events-none absolute inset-0 w-full h-full z-[5]"
                    aria-hidden="true"
                  >
                    {questionsPaths.map((p) => (
                      <path
                        key={p.id}
                        data-draw-path
                        d={p.d}
                        fill="none"
                        stroke="#F07030"
                        strokeWidth="2"
                        strokeLinecap="round"
                        opacity="0.98"
                      />
                    ))}
                  </svg>
                )}

                {(() => {
                  const topQ = vagueQuestions[0] || null;
                  const rightQ = vagueQuestions.length >= 3 ? vagueQuestions[2] : null;
                  const bottomQs =
                    vagueQuestions.length >= 2
                      ? [vagueQuestions[1], ...vagueQuestions.slice(3)]
                      : [];

                  const renderQuestionCard = (q, anchor, extraClass = '') => (
                    <div
                      key={q.id}
                      data-question-bubble={q.id}
                      data-span-target={q.spanId || ''}
                      data-vague-target={q.vagueId || ''}
                      data-anchor={anchor}
                      className={`bg-surface-container border border-outline rounded-md p-4 px-5 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.6)] ${extraClass}`}
                    >
                      <header className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="font-fragment text-xs text-primary">
                          FROM “{q.word.toUpperCase()}”
                        </span>
                        <span className="font-fragment text-xs text-on-surface-variant">
                          {q.category}
                        </span>
                      </header>
                      <p className="text-[15px] leading-snug text-on-surface mb-3 text-balance">
                        {q.question}
                      </p>
                      <input
                        type="text"
                        aria-label={`Answer for ${q.word}`}
                        value={selectedAnswers[q.id] || ''}
                        onFocus={() => stopAutoScroll()}
                        onKeyDown={(e) => e.stopPropagation()}
                        onChange={(e) => onSetAnswer?.(q.id, e.target.value)}
                        placeholder="Type your answer..."
                        className="w-full rounded border border-outline bg-surface-container-high/80 px-3 py-1.5 text-xs text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none transition-colors"
                      />
                    </div>
                  );

                  return (
                    <div className="my-auto flex flex-col gap-10 relative z-10">
                      {topQ && (
                        <div className="flex justify-center">
                          {renderQuestionCard(topQ, 'top', 'w-full max-w-[540px]')}
                        </div>
                      )}

                      <div className="flex items-center justify-center gap-10">
                        <div className="w-[500px] max-w-full shrink-0">
                          {reducedMotion ? (
                            <div className="w-[500px] max-w-full">
                              <TravelingTile
                                text={text}
                                tokens={analysis.tokens}
                                isHeroEditable={false}
                                activeStep={2}
                                onNextSlide={() => scrollToStepTime(3.88, false)}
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
                              className="w-[500px] max-w-full min-h-[88px] pointer-events-none"
                            />
                          )}
                        </div>

                        {rightQ && renderQuestionCard(rightQ, 'right', 'w-[320px] shrink-0')}
                      </div>

                      {bottomQs.length > 0 ? (
                        <div
                          className={
                            bottomQs.length === 1
                              ? 'flex justify-center'
                              : 'grid grid-cols-2 gap-4 w-full max-w-[860px] mx-auto'
                          }
                        >
                          {bottomQs.map((q) =>
                            renderQuestionCard(
                              q,
                              'bottom',
                              bottomQs.length === 1 ? 'w-full max-w-[540px]' : 'w-full'
                            )
                          )}
                        </div>
                      ) : (
                        vagueQuestions.length === 0 && (
                          <div className="flex justify-center">
                            <div
                              data-question-bubble="none"
                              className="w-full max-w-[520px] bg-surface-container border border-outline rounded-md p-4"
                            >
                              <span className="font-fragment text-mono-xs text-on-success-container block mb-1">
                                NO VAGUE PHRASES DETECTED
                              </span>
                              <p className="text-body-sm text-on-surface-variant">
                                All stated words in this message are concrete. Continue to Baseline check to inspect any missing project details.
                              </p>
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </section>

          {/* =========================================================
               FRAME 3: STEP 03 BASELINE — "Baseline check"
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
            <div className="w-full max-w-6xl mx-auto xl:pr-20">
              <div
                ref={baselineCanvasRef}
                className="bg-surface-container/40 border border-outline rounded-tile p-8 pb-10 relative min-h-[628px] flex flex-col"
              >
                <div className="flex items-center justify-between gap-4 mb-4">
                  <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 font-fragment text-mono-xs text-primary tracking-wider">
                    STEP 03 / 04
                  </span>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Baseline check
                  </h2>
                </div>

                {reducedMotion && (
                  <svg
                    ref={baselineSvgRef}
                    className="pointer-events-none absolute inset-0 w-full h-full z-[5]"
                    aria-hidden="true"
                  >
                    {baselinePaths.map((p) => {
                      const stroke =
                        p.status === 'Clear'
                          ? '#22C55E'
                          : p.status === 'Vague'
                            ? '#F07030'
                            : 'rgba(239, 68, 68, 0.72)';
                      return (
                        <path
                          key={p.id}
                          data-draw-path
                          d={p.d}
                          fill="none"
                          stroke={stroke}
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          opacity="0.95"
                        />
                      );
                    })}
                  </svg>
                )}

                {(() => {
                  const hints = {
                    scope: 'Pages & core features',
                    timeline: 'Target launch date',
                    content: 'Copy, logo & assets',
                    acceptance: 'Revisions & sign-off',
                    budget: 'Price & constraints',
                  };
                  const [bScope, bTimeline, bContent, bAcceptance, bBudget] = analysis.baseline;
                  const renderBaselineCard = (b, anchor, anchorX, extraClass = '') => {
                    if (!b) return null;
                    return (
                      <div
                        key={b.key}
                        data-baseline-card
                        data-anchor={anchor}
                        data-anchor-x={anchorX || ''}
                        data-status={b.status}
                        className={`bg-surface-container border ${b.status === 'Clear'
                          ? 'border-success/50'
                          : b.status === 'Vague'
                            ? 'border-primary/50'
                            : 'border-error/40'
                          } rounded-md p-4 flex flex-col justify-between gap-2.5 min-w-0 ${extraClass}`}
                      >
                        <div>
                          <span className="block text-[15px] font-medium text-on-surface leading-snug break-words">
                            {b.label}
                          </span>
                          <span className="mt-1 block text-xs text-on-surface-variant leading-snug">
                            {hints[b.key] || 'Checked in code'}
                          </span>
                        </div>
                        <span
                          role="status"
                          className={`inline-flex self-start px-2.5 py-0.5 rounded-sm font-fragment text-xs ${badgeClasses(
                            b.status
                          )}`}
                        >
                          {b.status}
                        </span>
                      </div>
                    );
                  };

                  return (
                    <div className="my-auto flex flex-col gap-10 relative z-10">
                      {/* Top row: 2 baseline cards above Main Request */}
                      <div className="flex items-stretch justify-center gap-12 pr-24">
                        {renderBaselineCard(bScope, 'top', '0.30', 'w-[260px]')}
                        {renderBaselineCard(bTimeline, 'top', '0.72', 'w-[260px]')}
                      </div>

                      {/* Middle row: Main Request tile + right baseline card */}
                      <div className="flex items-center justify-center gap-10">
                        <div className="w-[500px] max-w-full shrink-0">
                          {reducedMotion ? (
                            <div className="w-[500px] max-w-full">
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
                              data-tile-dock="baseline"
                              ref={(el) => {
                                dockRefs.current.baseline = el;
                              }}
                              aria-hidden="true"
                              className="w-[500px] max-w-full min-h-[88px] pointer-events-none"
                            />
                          )}
                        </div>
                        {renderBaselineCard(bContent, 'right', '', 'w-[250px] shrink-0')}
                      </div>

                      {/* Bottom row: 2 baseline cards below Main Request + Percent checker on bottom-right */}
                      <div className="flex items-stretch justify-center gap-8">
                        {renderBaselineCard(bAcceptance, 'bottom', '0.28', 'w-[240px]')}
                        {renderBaselineCard(bBudget, 'bottom', '0.72', 'w-[240px]')}
                        <div className="w-[230px] shrink-0 bg-surface-container border border-outline rounded-md p-4 flex items-center gap-4">
                          <svg
                            className="w-16 h-16 -rotate-90 shrink-0"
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
                  );
                })()}
              </div>
            </div>
          </section>

          {/* =========================================================
               FRAME 4: STEP 04 BRIEF — "Becoming the brief"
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
            <div className="w-full max-w-6xl mx-auto xl:pr-20">
              <div className="bg-surface-container/40 border border-outline rounded-tile p-9 pb-12 relative min-h-[628px] flex flex-col justify-between">
                <div className="flex items-center justify-between gap-4 mb-5">
                  <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 font-fragment text-mono-xs text-primary tracking-wider">
                    STEP 04 / 04
                  </span>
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
                  </header>

                  <div className="space-y-3 mb-5">
                    <div className="w-full">
                      {reducedMotion ? (
                        <div className="w-[700px] max-w-full mx-auto">
                          <TravelingTile
                            text={text}
                            tokens={analysis.tokens}
                            isHeroEditable={false}
                            activeStep={4}
                            onNextSlide={() => scrollToStepTime(5.85, false)}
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
                          className="w-[700px] max-w-full mx-auto min-h-[88px] pointer-events-none"
                        />
                      )}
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
            </div>
          </section>
        </div>
      </main>

      {/* Answer All Questions Popup Modal (mirrors Workspace Questions tab) */}
      {allQuestionsOpen && (() => {
        const allQs = analysis.allQuestions || [];
        const answeredCount = allQs.filter((q) => Boolean(selectedAnswers[q.id]?.trim?.())).length;
        const filteredQs = allQs.filter((q) => {
          const isAnswered = Boolean(selectedAnswers[q.id]?.trim?.());
          if (modalFilter === 'open') return !isAnswered;
          if (modalFilter === 'answered') return isAnswered;
          return true;
        });

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="all-questions-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setAllQuestionsOpen(false);
            }}
            onWheel={(e) => e.stopPropagation()}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-6"
          >
            <div className="w-full max-w-2xl max-h-[82vh] flex flex-col bg-[#141414]/95 border border-outline rounded-tile shadow-[0_24px_80px_-16px_rgba(0,0,0,0.85),0_0_48px_-12px_rgba(240,112,48,0.22)] overflow-hidden">
              <header className="px-6 py-4 border-b border-outline flex items-center justify-between gap-4 shrink-0">
                <div>
                  <h3 id="all-questions-modal-title" className="font-headline text-headline-sm text-on-surface">
                    Questions to Clarify
                  </h3>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    Answer all vague phrases and missing baseline areas ({answeredCount} of {allQs.length} answered) — updates your brief live.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close questions modal"
                  onClick={() => setAllQuestionsOpen(false)}
                  className="w-8 h-8 rounded-md border border-outline bg-surface-container-high text-on-surface-variant hover:text-on-surface hover:border-primary flex items-center justify-center transition-colors shrink-0"
                >
                  ✕
                </button>
              </header>

              <div className="px-6 pt-3 border-b border-outline flex items-center gap-5 shrink-0">
                {[
                  { id: 'all', label: `All (${allQs.length})` },
                  { id: 'open', label: `Open (${allQs.length - answeredCount})` },
                  { id: 'answered', label: `Confirmed (${answeredCount})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setModalFilter(tab.id)}
                    className={`pb-2.5 text-xs font-medium border-b-2 -mb-px transition-colors ${
                      modalFilter === tab.id
                        ? 'border-primary text-on-surface'
                        : 'border-transparent text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-outline/60 px-6">
                {filteredQs.length === 0 ? (
                  <div className="py-10 text-center text-sm text-on-surface-variant">
                    No questions in this view.
                  </div>
                ) : (
                  filteredQs.map((q, idx) => {
                    const val = selectedAnswers[q.id] || '';
                    const isAnswered = Boolean(val.trim());
                    return (
                      <div key={q.id} className="py-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-fragment text-xs text-primary shrink-0">
                              {idx + 1}.
                            </span>
                            <span className="font-fragment text-[11px] text-primary truncate">
                              {q.word ? `FROM “${q.word.toUpperCase()}”` : `MISSING BASELINE · ${q.category}`}
                            </span>
                          </div>
                          <span
                            className={`font-fragment text-[11px] shrink-0 ${
                              isAnswered ? 'text-on-success-container' : 'text-primary'
                            }`}
                          >
                            {isAnswered ? 'Confirmed' : 'Open'}
                          </span>
                        </div>

                        <p className="text-sm text-on-surface leading-snug">
                          {q.question}
                        </p>

                        <input
                          type="text"
                          aria-label={`Answer for question ${idx + 1}`}
                          value={val}
                          onKeyDown={(e) => e.stopPropagation()}
                          onChange={(e) => onSetAnswer?.(q.id, e.target.value)}
                          placeholder="Type the client's answer..."
                          className="w-full rounded-md border border-outline bg-surface-container-high/80 px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none transition-colors"
                        />
                      </div>
                    );
                  })
                )}
              </div>

              <footer className="px-6 py-3.5 border-t border-outline flex items-center justify-between gap-4 shrink-0 bg-surface-container/60">
                <span className="font-fragment text-mono-xs text-on-surface-variant">
                  CLARITY: {analysis.clarityPct}% ({analysis.clearCount}/5 CLEAR)
                </span>
                <button
                  type="button"
                  onClick={() => setAllQuestionsOpen(false)}
                  className="px-5 py-1.5 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90 transition-opacity"
                >
                  Done
                </button>
              </footer>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
