/**
 * Central timing & step configuration for the ClearScope scroll-driven landing page.
 * Tweak STEP_SCROLL_PX or timeline segment offsets in DesktopLandingStage to adjust pacing.
 */

export const STEP_SCROLL_PX = 760; // Scroll distance (px) allocated to each story transition

export const STEP_ITEMS = [
  { step: 0, id: 'hero', label: '00 HERO', targetTime: 0 },
  { step: 1, id: 'step-2', label: '01 LIFT OFF', targetTime: 0.55 },
  { step: 2, id: 'step-2', label: '02 TRACE', targetTime: 1.55 },
  { step: 3, id: 'step-3', label: '03 QUESTIONS', targetTime: 2.88 },
  { step: 4, id: 'step-4', label: '04 BASELINE', targetTime: 3.88 },
  { step: 5, id: 'step-5', label: '05 BRIEF', targetTime: 4.88 },
];

export const TOTAL_TIMELINE_UNITS = 6; // 0..6 (Hero -> Lift/Trace -> Absorb/Questions -> Baseline -> Brief -> Final CTA)

export const TILE_BASE_WIDTH = 580; // Unscaled base width of the single traveling tile on desktop
