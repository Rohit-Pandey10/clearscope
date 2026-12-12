import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AUTO_SCROLL_DURATION, AUTO_SCROLL_EASE } from './scrollConfig.js';
import { SAMPLE_CHIPS } from '../../lib/landingAnalyzer.js';
import { useScope } from '../../context/ScopeContext.jsx';

gsap.registerPlugin(ScrollTrigger);

const RING_CIRCUMFERENCE = 2 * Math.PI * 26;

function mobileBadgeClasses(status) {
  if (status === 'Clear') return 'bg-success-container text-on-success-container';
  if (status === 'Vague') return 'bg-primary-container text-on-primary-container';
  return 'bg-error-container text-on-error-container';
}

function TokenizedQuote({ tokens }) {
  return (
    <>
      “
      {tokens.map((tok) => {
        if (!tok.isWord) return <span key={tok.id}>{tok.text}</span>;
        if (tok.kind === 'vague') {
          return (
            <span key={tok.id} className="wavy-orange text-primary vague-word-pulse">
              {tok.text}
            </span>
          );
        }
        if (tok.kind === 'clear') {
          return (
            <span key={tok.id} className="solid-white">
              {tok.text}
            </span>
          );
        }
        return <span key={tok.id}>{tok.text}</span>;
      })}
      ”
    </>
  );
}

export function MobileLandingView({
  text,
  analysis,
  selectedAnswers,
  heroCopyHidden,
  onResetHeroCopy,
  onChangeText,
  onSelectSample,
  onToggleAnswer,
  onCopyBrief,
  onDownloadMd,
  onShareBrief,
  feedbackMsg,
  onAnalyseTrigger,
}) {
  const { clearWorkspace } = useScope();
  const rootRef = useRef(null);
  const inputRef = useRef(null);
  const ringCircleRef = useRef(null);
  const ringPctRef = useRef(null);

  const [barVisible, setBarVisible] = useState(false);
  const [barExpanded, setBarExpanded] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [autoScrolling, setAutoScrolling] = useState(false);
  const [autoStageLabel, setAutoStageLabel] = useState('');
  const [isBubbleAnimating, setIsBubbleAnimating] = useState(false);
  const [nextBtnHidden, setNextBtnHidden] = useState(false);
  const targetPctRef = useRef(analysis.clarityPct);
  const ringProgressRef = useRef(0);
  const scrolledPastHeroRef = useRef(false);
  const autoTourRef = useRef({ active: false, tween: null, timer: null });
  const isBubbleAnimatingRef = useRef(false);
  const pinnedNextBtnRef = useRef(null);
  const bubbleRef = useRef(null);
  const bubbleSphereRef = useRef(null);
  const bubbleInnerRef = useRef(null);
  const bubbleShadowRef = useRef(null);
  const siblingRefs = useRef([]);
  const nextAnimTlRef = useRef(null);

  targetPctRef.current = analysis.clarityPct;

  const syncMobileRing = useCallback((prog) => {
    const targetPct = targetPctRef.current;
    const curPct = Math.round(prog * targetPct);
    const curOffset =
      RING_CIRCUMFERENCE - ((prog * targetPct) / 100) * RING_CIRCUMFERENCE;
    if (ringCircleRef.current) {
      ringCircleRef.current.style.strokeDashoffset = curOffset.toFixed(2);
    }
    if (ringPctRef.current) {
      ringPctRef.current.textContent = `${curPct}% Baseline`;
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
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(32, Math.min(el.scrollHeight, 120))}px`;
  }, [text]);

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

  useEffect(() => {
    const onInterrupt = () => {
      if (autoTourRef.current.active) stopAutoScroll();
    };
    window.addEventListener('wheel', onInterrupt, { passive: true });
    window.addEventListener('touchstart', onInterrupt, { passive: true });
    return () => {
      window.removeEventListener('wheel', onInterrupt);
      window.removeEventListener('touchstart', onInterrupt);
      nextAnimTlRef.current?.kill();
      stopAutoScroll();
    };
  }, [stopAutoScroll]);

  const scrollToHeroAndFocus = useCallback(
    (e) => {
      e?.preventDefault();
      if (isBubbleAnimatingRef.current) return;
      stopAutoScroll();
      setBarExpanded(false);
      onResetHeroCopy?.();
      if (reducedMotion) {
        window.scrollTo({ top: 0, behavior: 'auto' });
        setTimeout(() => inputRef.current?.focus(), 20);
        return;
      }
      isBubbleAnimatingRef.current = true;
      setIsBubbleAnimating(true);
      const scrollProxy = { y: window.scrollY };
      gsap.to(scrollProxy, {
        y: 0,
        duration: AUTO_SCROLL_DURATION,
        ease: AUTO_SCROLL_EASE,
        onUpdate: () => window.scrollTo(0, scrollProxy.y),
        onComplete: () => {
          isBubbleAnimatingRef.current = false;
          setIsBubbleAnimating(false);
          inputRef.current?.focus();
        },
      });
    },
    [reducedMotion, onResetHeroCopy, stopAutoScroll]
  );

  const handleMobileAnalyse = useCallback(() => {
    onAnalyseTrigger?.();
    stopAutoScroll();
    if (reducedMotion) {
      document.getElementById('mobile-step-1')?.scrollIntoView({ behavior: 'auto' });
      return;
    }

    const stages = [
      { id: 'mobile-step-1', label: 'Tracing the words', travelSec: AUTO_SCROLL_DURATION, pauseMs: 2600 },
      { id: 'mobile-step-2', label: 'Questions on the tile', travelSec: AUTO_SCROLL_DURATION, pauseMs: 2800 },
      { id: 'mobile-step-3', label: 'Baseline check', travelSec: AUTO_SCROLL_DURATION, pauseMs: 2600 },
      { id: 'mobile-step-4', label: 'Becoming the brief', travelSec: AUTO_SCROLL_DURATION, pauseMs: 2600 },
      { id: 'mobile-final-cta', label: 'Project Brief', travelSec: AUTO_SCROLL_DURATION, pauseMs: 0 },
    ];

    const tour = autoTourRef.current;
    tour.active = true;
    setAutoScrolling(true);

    const runStage = (idx) => {
      if (!tour.active || idx >= stages.length) {
        stopAutoScroll();
        return;
      }
      const stg = stages[idx];
      const el = document.getElementById(stg.id);
      if (!el) {
        stopAutoScroll();
        return;
      }
      setAutoStageLabel(stg.label);
      const topOffset = 124; // Clear sticky header + compact pinned bar
      const targetY = Math.max(0, el.getBoundingClientRect().top + window.scrollY - topOffset);
      const scrollProxy = { y: window.scrollY };
      tour.tween = gsap.to(scrollProxy, {
        y: targetY,
        duration: stg.travelSec,
        ease: AUTO_SCROLL_EASE,
        onUpdate: () => {
          if (tour.active) window.scrollTo(0, scrollProxy.y);
        },
        onComplete: () => {
          tour.tween = null;
          if (!tour.active) return;
          if (stg.pauseMs > 0 && idx + 1 < stages.length) {
            tour.timer = setTimeout(() => runStage(idx + 1), stg.pauseMs);
          } else {
            stopAutoScroll();
          }
        },
      });
    };

    runStage(0);
  }, [onAnalyseTrigger, reducedMotion, stopAutoScroll]);

  const handleMobileNextSlide = useCallback(
    (sourceBtn) => {
      if (isBubbleAnimatingRef.current) return;
      stopAutoScroll();

      const order = [
        'mobile-hero',
        'mobile-step-1',
        'mobile-step-2',
        'mobile-step-3',
        'mobile-step-4',
        'mobile-final-cta',
      ];
      const curY = window.scrollY;
      const topOffset = 124;
      let nextId = null;
      for (const id of order) {
        const el = document.getElementById(id);
        if (!el) continue;
        const top = Math.max(0, el.getBoundingClientRect().top + curY - topOffset);
        if (top > curY + 40) {
          nextId = id;
          break;
        }
      }
      if (!nextId) return;

      const targetEl = document.getElementById(nextId);
      const targetY = Math.max(0, targetEl.getBoundingClientRect().top + curY - topOffset);
      const activeSource = sourceBtn || pinnedNextBtnRef.current;
      const bubble = bubbleRef.current;
      const sphere = bubbleSphereRef.current;
      const inner = bubbleInnerRef.current;
      const shadow = bubbleShadowRef.current;

      if (reducedMotion || !activeSource || !bubble || !sphere || !inner) {
        isBubbleAnimatingRef.current = true;
        setIsBubbleAnimating(true);
        if (activeSource) {
          gsap.fromTo(activeSource, { opacity: 0.4 }, { opacity: 1, duration: 0.25 });
        }
        window.scrollTo({ top: targetY, behavior: reducedMotion ? 'auto' : 'smooth' });
        setTimeout(() => {
          isBubbleAnimatingRef.current = false;
          setIsBubbleAnimating(false);
        }, 280);
        return;
      }

      isBubbleAnimatingRef.current = true;
      setIsBubbleAnimating(true);

      const bubbleRadius = 24; // 48x48 3D sphere
      const startRect = activeSource.getBoundingClientRect();
      const startX = startRect.left + startRect.width / 2 - bubbleRadius;
      const startY = startRect.top + startRect.height / 2 - bubbleRadius;
      const sideX = Math.max(window.innerWidth - 82, window.innerWidth * 0.76);
      const sideY = window.innerHeight / 2 - bubbleRadius;
      const btnCenterX = startRect.left + startRect.width / 2;
      const btnCenterY = startRect.top + startRect.height / 2;
      const mainSideCenterX = sideX + bubbleRadius;
      const mainSideCenterY = sideY + bubbleRadius;

      const siblingSpecs = [
        { radius: 10, burstX: -26, burstY: -20, orbitX: -32, orbitY: -28, bobAmp: -10, delay: 0.03 },
        { radius: 7.5, burstX: 24, burstY: -16, orbitX: 30, orbitY: -20, bobAmp: 10, delay: 0.06 },
        { radius: 5.5, burstX: 16, burstY: 24, orbitX: -20, orbitY: 36, bobAmp: -11, delay: 0.09 },
      ];
      const siblings = siblingSpecs
        .map((spec, i) => ({ spec, el: siblingRefs.current[i] }))
        .filter((s) => Boolean(s.el));

      const scrollDur = AUTO_SCROLL_DURATION;
      const scrollStart = 0.2;
      const arrivalTime = scrollStart + scrollDur;
      const bobDuration = Math.max(0.35, (scrollDur - 0.36) / 4);
      const scrollProxy = { y: curY };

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

      // 1. Pop out like a 3D bubble with overshoot (~1.15)
      tlBtn.to(bubble, { scale: 1.15, duration: 0.2, ease: 'back.out(2.2)' }, 0);
      tlBtn.to(sphere, { rotationY: 14, rotationX: -10, duration: 0.22, ease: 'power2.out' }, 0);
      tlBtn.to(inner, { rotationY: -14, rotationX: 10, duration: 0.22, ease: 'power2.out' }, 0);
      if (shadow) tlBtn.to(shadow, { scale: 1.15, opacity: 0.75, duration: 0.22 }, 0);

      // 2. Float to right edge, vertically centered
      tlBtn.to(
        bubble,
        { x: sideX, y: sideY, scale: 1, scaleX: 1.07, scaleY: 0.94, duration: 0.4, ease: 'power3.out' },
        0.14
      );
      tlBtn.to(sphere, { rotationY: 15, rotationX: -8, duration: 0.4, ease: 'power2.out' }, 0.14);
      tlBtn.to(inner, { rotationY: -15, rotationX: 8, duration: 0.4, ease: 'power2.out' }, 0.14);
      if (shadow) tlBtn.to(shadow, { scale: 0.9, y: 8, opacity: 0.5, duration: 0.4 }, 0.14);

      siblings.forEach(({ spec, el }) => {
        const sibBobStart = 0.58 + spec.delay;
        const sibConvergeStart = arrivalTime - 0.04 + spec.delay * 0.4;
        const sibBobDur = Math.max(0.28, (sibConvergeStart - sibBobStart - 0.04) / 4);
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
        tlBtn.to(
          el,
          {
            x: () => {
              const targetBtn = pinnedNextBtnRef.current;
              const r = targetBtn?.getBoundingClientRect();
              return r ? r.left + r.width / 2 - spec.radius : mainSideCenterX;
            },
            y: () => {
              const targetBtn = pinnedNextBtnRef.current;
              const r = targetBtn?.getBoundingClientRect();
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

      // 2b. Gentle idle bob + 3D tilt while scrolling smoothly with AUTO_SCROLL_DURATION & AUTO_SCROLL_EASE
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
          y: sideY - 10,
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
        { rotationY: -12, rotationX: 11, duration: bobDuration * 1.15, ease: 'sine.inOut', yoyo: true, repeat: 2 },
        0.56
      );
      tlBtn.to(
        inner,
        { rotationY: 12, rotationX: -11, duration: bobDuration * 1.15, ease: 'sine.inOut', yoyo: true, repeat: 2 },
        0.56
      );
      if (shadow) {
        tlBtn.to(
          shadow,
          { scale: 0.72, opacity: 0.32, duration: bobDuration, ease: 'sine.inOut', yoyo: true, repeat: 3 },
          0.56
        );
      }

      // 3. Fly back into the sticky tile button on the arrived slide with squash & settle
      tlBtn.to(
        bubble,
        {
          x: () => {
            const targetBtn = pinnedNextBtnRef.current;
            const r = targetBtn?.getBoundingClientRect();
            return r ? r.left + r.width / 2 - bubbleRadius : sideX;
          },
          y: () => {
            const targetBtn = pinnedNextBtnRef.current;
            const r = targetBtn?.getBoundingClientRect();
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
      tlBtn.to(
        bubble,
        { scaleX: 1.18, scaleY: 0.84, duration: 0.09, ease: 'power2.out' },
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
            const targetBtn = pinnedNextBtnRef.current;
            if (targetBtn) {
              gsap.fromTo(
                targetBtn,
                { scale: 0.84, opacity: 0 },
                { scale: 1, opacity: 1, duration: 0.24, ease: 'back.out(1.6)' }
              );
            }
          },
        },
        arrivalTime + 0.41
      );
    },
    [reducedMotion, stopAutoScroll]
  );

  // Mobile ScrollTrigger choreography (< 768px)
  useLayoutEffect(() => {
    const mm = gsap.matchMedia();

    mm.add('(max-width: 767px)', () => {
      const root = rootRef.current;
      if (!root) return;

      const heroEl = document.getElementById('mobile-hero');
      if (heroEl) {
        ScrollTrigger.create({
          trigger: heroEl,
          start: 'bottom 240px',
          end: 'max',
          onEnter: () => {
            scrolledPastHeroRef.current = true;
            setBarVisible(true);
          },
          onLeaveBack: () => {
            setBarVisible(false);
            setBarExpanded(false);
            if (scrolledPastHeroRef.current) {
              scrolledPastHeroRef.current = false;
              onResetHeroCopy?.();
            }
          },
        });
      }

      const stepEls = Array.from(root.querySelectorAll('[data-mobile-step]'));
      stepEls.forEach((sec) => {
        const stepNum = Number(sec.getAttribute('data-mobile-step') || 0);
        ScrollTrigger.create({
          trigger: sec,
          start: 'top 45%',
          end: 'bottom 45%',
          onEnter: () => setActiveStep(stepNum),
          onEnterBack: () => setActiveStep(stepNum),
        });
      });

      if (reducedMotion) return;

      const cards = root.querySelectorAll('[data-mobile-reveal]');
      cards.forEach((card) => {
        gsap.fromTo(
          card,
          { opacity: 0.25, y: 18 },
          {
            opacity: 1,
            y: 0,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: card,
              start: 'top 88%',
              end: 'top 52%',
              scrub: true,
            },
          }
        );
      });

      // Questions on mobile match Trace reveal style (stagger, fade, slide-in from right)
      const qCards = root.querySelectorAll('[data-mobile-question]');
      if (qCards.length) {
        gsap.fromTo(
          qCards,
          { opacity: 0, x: 22, scale: 0.94 },
          {
            opacity: 1,
            x: 0,
            scale: 1,
            stagger: 0.12,
            ease: 'back.out(1.3)',
            scrollTrigger: {
              trigger: '#mobile-step-2',
              start: 'top 82%',
              end: 'top 38%',
              scrub: true,
            },
          }
        );
      }

      ScrollTrigger.create({
        trigger: '#mobile-step-3',
        start: 'top 80%',
        end: 'top 35%',
        scrub: true,
        onUpdate: (self) => {
          ringProgressRef.current = self.progress;
          syncMobileRing(self.progress);
        },
      });
    });

    return () => mm.revert();
  }, [reducedMotion, syncMobileRing, onResetHeroCopy]);

  useEffect(() => {
    syncMobileRing(reducedMotion ? 1 : ringProgressRef.current);
  }, [analysis.clarityPct, reducedMotion, syncMobileRing]);

  const targetDashOffset =
    RING_CIRCUMFERENCE - (analysis.clarityPct / 100) * RING_CIRCUMFERENCE;

  const vagueQuestions = analysis.questions.filter((q) => Boolean(q.vagueId));

  return (
    <div ref={rootRef} className="md:hidden relative overflow-x-clip">
      <div className="fixed inset-0 bg-dot-grid pointer-events-none z-0" aria-hidden="true" />

      {/* Optional Auto-scroll Status / Pause badge (only during Analyse auto-tour) */}
      {autoScrolling && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 pointer-events-none">
          <button
            type="button"
            onClick={stopAutoScroll}
            className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-container/95 border border-primary/50 text-on-surface shadow-[0_8px_24px_-6px_rgba(240,112,48,0.35)] backdrop-blur-md font-fragment text-mono-xs"
          >
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" aria-hidden="true" />
            <span>{autoStageLabel || 'Auto-scrolling'}</span>
            <span className="text-on-surface-variant">· Pause</span>
          </button>
        </div>
      )}

      {/* Mobile 3D Glossy Sphere + Sibling Bubbles Overlay */}
      {!reducedMotion && (
        <>
          {[0, 1, 2].map((i) => {
            const sz = i === 0 ? 'w-5 h-5' : i === 1 ? 'w-[15px] h-[15px]' : 'w-[11px] h-[11px]';
            const gl =
              i === 0
                ? 'top-[2px] left-[3px] w-2 h-1.5'
                : i === 1
                  ? 'top-[2px] left-[2.5px] w-1.5 h-1'
                  : 'top-[1.5px] left-[2px] w-1 h-1';
            return (
              <div
                key={`msib-${i}`}
                ref={(el) => {
                  siblingRefs.current[i] = el;
                }}
                aria-hidden="true"
                style={{ willChange: 'transform, opacity' }}
                className={`fixed top-0 left-0 ${sz} rounded-full bubble-sibling-3d overflow-hidden pointer-events-none opacity-0 z-[44]`}
              >
                <span
                  className={`pointer-events-none absolute ${gl} rounded-full -rotate-[30deg] bubble-sphere-gloss`}
                />
              </div>
            );
          })}
          <div
            id="mobile-next-slide-bubble"
            ref={bubbleRef}
            aria-hidden="true"
            style={{ willChange: 'transform, opacity' }}
            className="fixed top-0 left-0 w-12 h-12 bubble-sphere-stage pointer-events-none opacity-0 z-[45]"
          >
            <div
              ref={bubbleShadowRef}
              style={{ willChange: 'transform, opacity' }}
              className="absolute left-1/2 -bottom-2.5 -translate-x-1/2 w-10 h-3 rounded-full bubble-sphere-shadow pointer-events-none"
            />
            <div
              ref={bubbleSphereRef}
              style={{ willChange: 'transform' }}
              className="relative w-12 h-12 rounded-full bubble-sphere-3d flex items-center justify-center overflow-hidden"
            >
              <span className="pointer-events-none absolute top-1 left-2 w-5 h-3 rounded-full -rotate-[32deg] bubble-sphere-gloss" />
              <span className="pointer-events-none absolute bottom-1 right-1.5 w-3.5 h-2 rounded-full -rotate-[24deg] bubble-sphere-rim" />
              <span
                ref={bubbleInnerRef}
                style={{ willChange: 'transform' }}
                className="relative z-10 text-[#0A0A0A] drop-shadow-[0_1px_1px_rgba(255,255,255,0.45)] flex items-center justify-center"
              >
                <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" aria-hidden="true">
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

      {/* Mobile Header + Compact Sticky Pinned Tile Bar */}
      <header className="sticky top-0 z-40 border-b border-outline-variant bg-surface/90 backdrop-blur-md">
        <div className="px-gutter-md h-14 flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs">
            <span className="w-2 h-2 rounded-sm bg-primary inline-block" aria-hidden="true" />
            <span className="font-headline text-label-lg text-on-surface">ClearScope</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/intake"
              className="font-label text-label-md text-on-surface-variant hover:text-on-surface"
            >
              Workspace
            </Link>
            <span className="font-fragment text-mono-xs text-primary">
              0{Math.min(4, Math.max(0, activeStep))}/04
            </span>
          </div>
        </div>

        {/* Compact Pinned Tile Bar (collapsed to 1 line with Tap to Expand + Next slide inside tile) */}
        {barVisible && (
          <div id="mobile-pinned-bar" className="px-gutter-md pb-gutter-sm">
            <div className="prompt-tile-glass border border-outline rounded-md px-3 py-2 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="font-crimson-italic text-body-md text-on-surface truncate min-w-0">
                  “{analysis.text}”
                </p>
                <button
                  type="button"
                  aria-expanded={barExpanded}
                  aria-controls="mobile-pinned-expanded"
                  onClick={() => setBarExpanded((v) => !v)}
                  className="shrink-0 inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-surface-container-high border border-outline font-fragment text-[10px] text-on-surface-variant hover:text-on-surface"
                >
                  <span>{barExpanded ? 'Collapse' : 'Tap to expand'}</span>
                </button>
              </div>

              {barExpanded && (
                <div
                  id="mobile-pinned-expanded"
                  className="pt-2 border-t border-outline-variant space-y-2"
                >
                  <p className="font-crimson-italic text-quote-md text-on-surface leading-relaxed">
                    <TokenizedQuote tokens={analysis.tokens} />
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-fragment text-mono-xs text-on-surface-variant">
                      {analysis.clearCount}/5 baseline clear
                    </span>
                    <button
                      type="button"
                      onClick={scrollToHeroAndFocus}
                      className="font-fragment text-mono-xs text-primary hover:underline"
                    >
                      Edit message ↑
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end pt-1">
                <button
                  ref={pinnedNextBtnRef}
                  id="mobile-pinned-next-btn"
                  data-mobile-next-trigger
                  type="button"
                  disabled={isBubbleAnimating}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={
                    activeStep >= 5
                      ? scrollToHeroAndFocus
                      : (e) => handleMobileNextSlide(e.currentTarget)
                  }
                  style={{
                    willChange: 'transform, opacity',
                    opacity: nextBtnHidden ? 0 : 1,
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-on-primary font-label text-mono-xs font-semibold hover:opacity-90 disabled:opacity-70 whitespace-nowrap shadow-[0_4px_14px_-4px_rgba(240,112,48,0.45)]"
                >
                  <span>{activeStep >= 5 ? 'Back to top' : 'Next slide'}</span>
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                    className="w-3.5 h-3.5 shrink-0"
                  >
                    {activeStep >= 5 ? (
                      <path
                        d="M10 15.5V4.5M10 4.5L5.5 9M10 4.5L14.5 9"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ) : (
                      <path
                        d="M10 4.5V15.5M10 15.5L5.5 11M10 15.5L14.5 11"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                  </svg>
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10 px-gutter-md pb-gutter-xl space-y-gutter-xl">
        {/* HERO */}
        <section
          id="mobile-hero"
          data-mobile-step="0"
          className="pt-gutter-xl pb-gutter-lg border-b border-outline-variant text-center"
        >
          <div
            style={{
              transform: heroCopyHidden ? 'translateY(-80px)' : 'translateY(0px)',
              opacity: heroCopyHidden ? 0 : 1,
              transition: 'transform 500ms ease-out, opacity 500ms ease-out',
              pointerEvents: heroCopyHidden ? 'none' : 'auto',
            }}
          >
            <span className="font-fragment text-mono-xs uppercase tracking-widest text-primary block mb-gutter-sm">
              Requirement Tracer
            </span>
            <h1 className="font-headline text-display-lg-mobile text-on-surface text-balance mb-gutter-sm">
              Turn vague requests into <span className="text-primary">clear</span> decisions.
            </h1>
            <p className="text-body-md text-on-surface-variant mb-gutter-lg text-pretty">
              Type any client message. Watch one tile pin to the top and trace every word.
            </p>
          </div>

          <article className="group prompt-tile-glass border border-outline rounded-tile p-gutter-md text-left mb-gutter-md">
            <header className="mb-gutter-xs flex items-center justify-between">
              <span className="font-fragment text-mono-xs uppercase tracking-wider text-on-surface-variant">
                Original client message
              </span>
              <span className="w-0.5 h-4 bg-primary blink-cursor group-focus-within:hidden" aria-hidden="true" />
            </header>
            <label htmlFor="mobile-prompt-input" className="sr-only">
              Original client message
            </label>
            <textarea
              ref={inputRef}
              id="mobile-prompt-input"
              rows={2}
              value={text}
              onChange={(e) => onChangeText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleMobileAnalyse();
                }
              }}
              placeholder="Type a client message..."
              aria-label="Original client message"
              className="w-full resize-none bg-transparent border-0 p-0 mb-gutter-md font-crimson-italic text-quote-md text-on-surface caret-primary focus:ring-0 focus:outline-none"
            />
            <button
              id="mobile-analyse-btn"
              type="button"
              onClick={handleMobileAnalyse}
              className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-lg"
            >
              <span>Analyse</span>
            </button>
          </article>

          <div
            style={{
              transform: heroCopyHidden ? 'translateY(-80px)' : 'translateY(0px)',
              opacity: heroCopyHidden ? 0 : 1,
              transition: 'transform 500ms ease-out, opacity 500ms ease-out',
              pointerEvents: heroCopyHidden ? 'none' : 'auto',
            }}
            className="flex flex-wrap items-center justify-center gap-gutter-xs"
          >
            {SAMPLE_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                data-sample={chip.sample}
                onClick={() => {
                  onSelectSample(chip.sample);
                  inputRef.current?.focus();
                }}
                className="sample-chip px-gutter-sm py-gutter-xs rounded-full bg-surface-container border border-outline text-on-surface-variant font-label text-label-md hover:border-primary hover:text-on-surface"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </section>

        {/* STEP 1: Tracing the words */}
        <section
          id="mobile-step-1"
          data-mobile-step="1"
          className="pb-gutter-lg border-b border-outline-variant space-y-gutter-md"
        >
          <div className="flex items-center justify-end">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Tracing the words
            </h2>
          </div>
          <div
            data-mobile-reveal
            className="bg-surface-container/40 border border-outline rounded-tile p-gutter-md space-y-gutter-md"
          >
            <p className="font-crimson-italic text-quote-lg text-on-surface leading-relaxed">
              <TokenizedQuote tokens={analysis.tokens} />
            </p>
            <div className="space-y-gutter-xs font-fragment text-mono-xs">
              {analysis.classifications.map((c) => (
                <div
                  key={c.id}
                  className={`flex justify-between gap-2 p-gutter-xs rounded bg-surface-container border ${c.kind === 'vague' ? 'border-primary/40' : 'border-outline'
                    }`}
                >
                  <span className={`${c.kind === 'vague' ? 'text-primary' : 'text-on-surface'} truncate`}>
                    “{c.word}”
                  </span>
                  <span
                    className={`shrink-0 ${c.kind === 'vague'
                      ? 'text-primary'
                      : 'text-on-success-container'
                      }`}
                  >
                    {c.badge}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* STEP 2: Questions on the tile (stacked beneath pinned bar) */}
        <section
          id="mobile-step-2"
          data-mobile-step="2"
          className="pb-gutter-lg border-b border-outline-variant space-y-gutter-md"
        >
          <div className="flex items-center justify-end">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Questions on the tile
            </h2>
          </div>
          <div className="space-y-gutter-sm">
            {vagueQuestions.length > 0 ? (
              vagueQuestions.map((q) => (
                <div
                  key={q.id}
                  data-mobile-question
                  className="bg-surface-container border border-outline rounded-md p-gutter-md"
                >
                  <div className="flex items-center justify-between gap-2 mb-gutter-xs">
                    <span className="font-fragment text-mono-xs text-primary">
                      FROM “{q.word.toUpperCase()}”
                    </span>
                    <span className="font-fragment text-mono-xs text-on-surface-variant">
                      {q.category}
                    </span>
                  </div>
                  <p className="text-body-md text-on-surface mb-gutter-sm">{q.question}</p>
                  <div className="flex flex-wrap gap-gutter-xs font-fragment text-mono-xs">
                    {q.chips.map((chip) => {
                      const isSelected = selectedAnswers[q.id] === chip.label;
                      return (
                        <button
                          key={chip.label}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            stopAutoScroll();
                            onToggleAnswer(q.id, chip.label);
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border transition-colors ${isSelected
                            ? 'bg-primary/15 border-primary text-primary'
                            : 'bg-surface-container-high border-outline text-on-surface-variant'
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
              ))
            ) : (
              <div
                data-mobile-question
                className="bg-surface-container border border-outline rounded-md p-gutter-md"
              >
                <span className="font-fragment text-mono-xs text-on-success-container block mb-1">
                  NO VAGUE PHRASES DETECTED
                </span>
                <p className="text-body-sm text-on-surface-variant">
                  All stated words are concrete. Check Baseline check below for any unmentioned project details.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* STEP 3: Baseline check */}
        <section
          id="mobile-step-3"
          data-mobile-step="3"
          className="pb-gutter-lg border-b border-outline-variant space-y-gutter-md"
        >
          <div className="flex items-center justify-end">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Baseline check
            </h2>
          </div>

          <div
            data-mobile-reveal
            className="bg-surface-container border border-outline rounded-md p-gutter-md flex items-center gap-gutter-md"
          >
            <svg
              className="w-14 h-14 -rotate-90 shrink-0"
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
                {analysis.clarityPct}% Baseline
              </span>
              <span className="font-fragment text-mono-xs text-on-surface-variant">
                {analysis.clearCount} / {analysis.baseline.length} CLEAR
              </span>
            </div>
          </div>

          <div className="space-y-gutter-xs">
            {analysis.baseline.map((b) => (
              <div
                key={b.key}
                className={`bg-surface-container border ${b.status === 'Vague' ? 'border-primary/40' : 'border-outline'
                  } rounded-md p-gutter-sm flex items-center justify-between`}
              >
                <span className="text-label-md text-on-surface">{b.label}</span>
                <span
                  className={`px-gutter-sm py-gutter-xs rounded-sm font-fragment text-mono-xs ${mobileBadgeClasses(
                    b.status
                  )}`}
                >
                  {b.status}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* STEP 4: Becoming the brief */}
        <section
          id="mobile-step-4"
          data-mobile-step="4"
          className="pb-gutter-lg border-b border-outline-variant space-y-gutter-md"
        >
          <div className="flex items-center justify-end">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Becoming the brief
            </h2>
          </div>

          <article
            data-mobile-reveal
            className="bg-surface-container border border-outline rounded-tile p-gutter-md space-y-gutter-sm shadow-[0_0_40px_-10px_rgba(240,112,48,0.22)]"
          >
            <header className="flex items-center justify-between border-b border-outline pb-gutter-sm">
              <h3 className="font-headline text-headline-sm text-on-surface">
                Project Brief
              </h3>
              <span className="font-fragment text-mono-xs text-primary">5 SECTIONS</span>
            </header>
            <div className="bg-surface-container-high border border-primary/40 rounded-md p-gutter-sm">
              <span className="font-fragment text-mono-xs text-primary block">
                1. ORIGINAL REQUEST
              </span>
              <p className="font-crimson-italic text-quote-md text-on-surface">
                “{analysis.brief.originalRequest}”
              </p>
            </div>
            <div className="bg-surface-variant border border-outline rounded-md p-gutter-sm">
              <span className="font-fragment text-mono-xs text-on-success-container block">
                2. SCOPE
              </span>
              <p className="text-body-sm text-on-surface">{analysis.brief.scope}</p>
            </div>
            <div className="bg-surface-variant border border-outline rounded-md p-gutter-sm">
              <span className="font-fragment text-mono-xs text-primary block">
                3. TIMELINE
              </span>
              <p className="text-body-sm text-on-surface">{analysis.brief.timeline}</p>
            </div>
            <div className="bg-surface-variant border border-outline rounded-md p-gutter-sm">
              <span className="font-fragment text-mono-xs text-primary block">
                4. VISUAL REFERENCES
              </span>
              <p className="text-body-sm text-on-surface">{analysis.brief.visualReferences}</p>
            </div>
            <div className="bg-surface-variant border border-outline rounded-md p-gutter-sm">
              <span className="font-fragment text-mono-xs text-on-error-container block">
                5. OPEN GAPS ({analysis.brief.openGaps.length})
              </span>
              <p className="text-body-sm text-on-surface-variant">
                {analysis.brief.openGaps.length
                  ? analysis.brief.openGaps.join(', ')
                  : 'All 5 baseline areas confirmed'}
              </p>
            </div>
            <footer className="flex flex-wrap items-center gap-gutter-xs pt-gutter-sm border-t border-outline">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={onCopyBrief}
                className="px-gutter-sm py-gutter-xs rounded bg-surface-container-high border border-outline text-on-surface font-label text-body-sm"
              >
                Copy Brief
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={onDownloadMd}
                className="px-gutter-sm py-gutter-xs rounded bg-surface-container-high border border-outline text-on-surface font-label text-body-sm"
              >
                Download .md
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={onShareBrief}
                className="px-gutter-sm py-gutter-xs rounded bg-surface-container-high border border-outline text-on-surface font-label text-body-sm"
              >
                Share
              </button>
              {feedbackMsg && (
                <span className="font-fragment text-mono-xs text-on-success-container w-full pt-1">
                  {feedbackMsg}
                </span>
              )}
            </footer>
          </article>
        </section>

        {/* FINAL CTA */}
        <section
          id="mobile-final-cta"
          data-mobile-step="5"
          className="pt-gutter-md pb-gutter-xl text-center space-y-gutter-lg"
        >
          <div className="bg-surface-container border border-outline rounded-tile p-gutter-lg shadow-[0_0_48px_-10px_rgba(240,112,48,0.28)]">
            <h2 className="font-headline text-headline-lg-mobile text-on-surface mb-gutter-sm">
              Stop guessing what your client meant.
            </h2>
            <Link
              to="/intake"
              onClick={() => clearWorkspace({ silent: true })}
              className="w-full inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-lg"
            >
              Try it with your own client message
            </Link>
          </div>
          <footer className="pt-gutter-md border-t border-outline-variant text-on-surface-variant">
            <span className="font-fragment text-mono-xs">
              ClearScope · Every requirement traced to the words that started it.
            </span>
          </footer>
        </section>
      </main>
    </div>
  );
}
