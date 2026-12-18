import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

export const INTRO_STORAGE_KEY = 'clearscope_intro_seen';
export const INTRO_WORDMARK = 'CLEARSCOPE';

// Track completion in memory for the current document load so SPA route switches
// stay instant while every browser page load / refresh replays the intro consistently.
let introPlayedThisLoad = false;

const TRIANGLE_LAYERS = [
  'cs-triangle',
  'cs-triangle cs-triangle--big',
  'cs-triangle cs-triangle--bigger',
  'cs-triangle cs-triangle--other',
  'cs-triangle cs-triangle--other cs-triangle--big',
  'cs-triangle cs-triangle--other cs-triangle--bigger',
];

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function shouldPlayIntro(search = '') {
  if (prefersReducedMotion()) {
    return false;
  }

  const params = new URLSearchParams(search);
  if (params.get('intro') === '1') {
    return true;
  }

  if (typeof window === 'undefined') {
    return false;
  }

  return !introPlayedThisLoad;
}

export function markIntroSeen() {
  introPlayedThisLoad = true;
}

export function resetIntroSeen() {
  introPlayedThisLoad = false;
}

export function KineticIntro({
  mode = 'intro',
  ready = false,
  onCovered,
  onComplete,
}) {
  const isTransition = mode === 'transition';
  const overlayRef = useRef(null);
  const loaderRef = useRef(null);
  const onCompleteRef = useRef(onComplete);
  const onCoveredRef = useRef(onCovered);
  const readyRef = useRef(ready);
  const completedRef = useRef(false);
  const coveredRef = useRef(false);
  const minHoldDoneRef = useRef(false);
  const exitingRef = useRef(false);
  const startExitRef = useRef(null);

  onCompleteRef.current = onComplete;
  onCoveredRef.current = onCovered;
  readyRef.current = ready;

  useEffect(() => {
    if (!isTransition || !ready) return;
    if (minHoldDoneRef.current && !exitingRef.current && !completedRef.current) {
      startExitRef.current?.();
    }
  }, [isTransition, ready]);

  useGSAP(
    () => {
      const overlayEl = overlayRef.current;
      if (!overlayEl) return;

      completedRef.current = false;
      coveredRef.current = false;
      minHoldDoneRef.current = false;
      exitingRef.current = false;
      startExitRef.current = null;

      const prevBodyOverflow = document.body.style.overflow;
      const prevHtmlOverflow = document.documentElement.style.overflow;

      const lockScroll = () => {
        document.body.style.overflow = 'hidden';
        document.documentElement.style.overflow = 'hidden';
      };

      const unlockScroll = () => {
        document.body.style.overflow = prevBodyOverflow;
        document.documentElement.style.overflow = prevHtmlOverflow;
      };

      const finish = () => {
        if (completedRef.current) return;
        completedRef.current = true;
        if (!isTransition) {
          markIntroSeen();
        }
        unlockScroll();
        if (typeof window !== 'undefined') {
          window.requestAnimationFrame(() => {
            window.dispatchEvent(new Event('resize'));
          });
        }
        onCompleteRef.current?.();
      };

      const notifyCovered = () => {
        if (coveredRef.current) return;
        coveredRef.current = true;
        onCoveredRef.current?.();
      };

      let activeTl = null;
      let exitTl = null;

      const killTimelines = () => {
        if (activeTl) {
          activeTl.kill();
          activeTl = null;
        }
        if (exitTl) {
          exitTl.kill();
          exitTl = null;
        }
      };

      const skipIntro = () => {
        if (isTransition) return;
        killTimelines();
        finish();
      };

      const onKeyDown = (e) => {
        if (!isTransition && e.key === 'Escape') {
          e.preventDefault();
          skipIntro();
        }
      };

      if (!isTransition) {
        if (typeof window !== 'undefined') {
          window.addEventListener('keydown', onKeyDown);
        }
        overlayEl.addEventListener('click', skipIntro);
      }

      const buildIntroTimeline = () => {
        lockScroll();

        const chars = overlayEl.querySelectorAll('.kinetic-intro-char');
        const loaderEl = loaderRef.current;

        gsap.set(chars, {
          scaleY: 1.85,
          skewX: -18,
          y: 44,
          opacity: 0,
          transformOrigin: '50% 100%',
          force3D: true,
        });

        const tl = gsap.timeline({
          onComplete: finish,
        });
        activeTl = tl;

        // 0.10s -> 0.75s: Wordmark warp-to-lock while 3D triangle loader spins behind it
        tl.to(
          chars,
          {
            scaleY: 1,
            skewX: 0,
            y: 0,
            opacity: 1,
            duration: 0.38,
            stagger: 0.03,
            ease: 'power4.out',
            force3D: true,
          },
          0.1
        );

        // Tuck loader cleanly right before the upward curtain wipe
        if (loaderEl) {
          tl.to(
            loaderEl,
            {
              opacity: 0,
              scale: 0.85,
              duration: 0.25,
              ease: 'power3.in',
              force3D: true,
            },
            2.15
          );
        }

        // 2.35s -> 2.85s: Full-bleed Signal Orange curtain wipes upward to reveal Vraj's landing page untouched
        tl.set(overlayEl, { pointerEvents: 'none' }, 2.35);
        tl.to(
          overlayEl,
          {
            yPercent: -100,
            duration: 0.5,
            ease: 'expo.inOut',
            force3D: true,
          },
          2.35
        );
      };

      const buildTransitionTimeline = () => {
        lockScroll();

        const chars = overlayEl.querySelectorAll('.kinetic-intro-char');
        const loaderEl = loaderRef.current;

        gsap.set(overlayEl, {
          yPercent: -100,
          pointerEvents: 'auto',
          force3D: true,
        });
        gsap.set(chars, {
          scaleY: 1.85,
          skewX: -18,
          y: 44,
          opacity: 0,
          transformOrigin: '50% 100%',
          force3D: true,
        });
        if (loaderEl) {
          gsap.set(loaderEl, { opacity: 1, scale: 1, force3D: true });
        }

        const startExit = () => {
          if (exitingRef.current || completedRef.current) return;
          exitingRef.current = true;

          const outTl = gsap.timeline({
            onComplete: finish,
          });
          exitTl = outTl;

          if (loaderEl) {
            outTl.to(
              loaderEl,
              {
                opacity: 0,
                scale: 0.85,
                duration: 0.2,
                ease: 'power3.in',
                force3D: true,
              },
              0
            );
          }

          // Slide out downward to reveal the finalized exploded view
          outTl.set(overlayEl, { pointerEvents: 'none' }, 0.12);
          outTl.to(
            overlayEl,
            {
              yPercent: 100,
              duration: 0.5,
              ease: 'expo.inOut',
              force3D: true,
            },
            0.12
          );
        };
        startExitRef.current = startExit;

        const enterTl = gsap.timeline({
          onComplete: () => {
            notifyCovered();
            minHoldDoneRef.current = true;
            if (readyRef.current) {
              startExit();
            }
          },
        });
        activeTl = enterTl;

        // 0.00s -> 0.44s: Curtain slides IN from the top to fully cover viewport
        enterTl.to(
          overlayEl,
          {
            yPercent: 0,
            duration: 0.44,
            ease: 'expo.inOut',
            force3D: true,
          },
          0
        );

        // 0.16s -> 0.56s: Wordmark warps to lock while 3D triangle loader spins behind it
        enterTl.to(
          chars,
          {
            scaleY: 1,
            skewX: 0,
            y: 0,
            opacity: 1,
            duration: 0.34,
            stagger: 0.024,
            ease: 'power4.out',
            force3D: true,
          },
          0.16
        );

        // Once full-bleed curtain covers the screen, notify caller so exploded view can mount behind it
        enterTl.call(notifyCovered, null, 0.44);

        // Minimum hold beat so fast API responses never cause an abrupt flicker
        enterTl.to({}, { duration: 0.41 }, 0.44);
      };

      const handleReducedMotion = () => {
        if (isTransition) {
          startExitRef.current = finish;
          minHoldDoneRef.current = true;
          notifyCovered();
          if (readyRef.current) {
            finish();
          }
          return;
        }
        finish();
      };

      const startAnimated = () => {
        if (isTransition) {
          buildTransitionTimeline();
        } else {
          buildIntroTimeline();
        }
      };

      const cleanupListeners = () => {
        if (!isTransition) {
          if (typeof window !== 'undefined') {
            window.removeEventListener('keydown', onKeyDown);
          }
          overlayEl.removeEventListener('click', skipIntro);
        }
      };

      if (typeof window.matchMedia === 'function') {
        const mm = gsap.matchMedia();

        mm.add('(prefers-reduced-motion: reduce)', () => {
          handleReducedMotion();
        });

        mm.add('(prefers-reduced-motion: no-preference)', () => {
          startAnimated();
        });

        return () => {
          cleanupListeners();
          killTimelines();
          startExitRef.current = null;
          mm.revert();
          unlockScroll();
        };
      }

      if (prefersReducedMotion()) {
        handleReducedMotion();
        return () => {
          cleanupListeners();
          startExitRef.current = null;
          unlockScroll();
        };
      }

      startAnimated();
      return () => {
        cleanupListeners();
        killTimelines();
        startExitRef.current = null;
        unlockScroll();
      };
    },
    { scope: overlayRef, dependencies: [isTransition] }
  );

  return (
    <div
      ref={overlayRef}
      data-testid="kinetic-intro-overlay"
      data-kinetic-mode={mode}
      role={isTransition ? 'status' : undefined}
      aria-live={isTransition ? 'polite' : undefined}
      aria-label={isTransition ? 'Analysing client message' : undefined}
      aria-hidden={isTransition ? undefined : 'true'}
      className="fixed inset-0 z-[10100] isolate flex items-center justify-center bg-[#FF4D2A] overflow-hidden select-none px-4 sm:px-8"
    >
      <div
        ref={loaderRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center"
      >
        <div className="cs-triangles" data-testid="kinetic-intro-triangles">
          {TRIANGLE_LAYERS.map((className, layerIndex) => (
            <div key={layerIndex} className={className}>
              <div className="cs-dot" />
              <div className="cs-dot" />
              <div className="cs-dot" />
            </div>
          ))}
        </div>
      </div>

      <div aria-hidden="true" className="relative z-10 overflow-hidden pt-[0.5em] pb-[0.22em] px-[0.18em]">
        <span className="block font-intro uppercase tracking-[0.03em] leading-none text-[#F4F3EE] text-[clamp(2.75rem,11vw,9.5rem)] whitespace-nowrap">
          {INTRO_WORDMARK.split('').map((char, index) => (
            <span
              key={`${char}-${index}`}
              className="kinetic-intro-char inline-block opacity-0 will-change-transform"
            >
              {char}
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}
