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

// Exact timeline progress positions where manual scroll snaps and stops
export const STAGE_SNAP_PROGRESS = [
  0,
  1.55 / TOTAL_TIMELINE_UNITS,
  2.88 / TOTAL_TIMELINE_UNITS,
  3.88 / TOTAL_TIMELINE_UNITS,
  4.88 / TOTAL_TIMELINE_UNITS,
  5.85 / TOTAL_TIMELINE_UNITS,
];

// Guided auto-scroll tour triggered by clicking Analyse (glides to each stage and stops briefly)
export const AUTO_TOUR_STAGES = [
  { time: 1.55, travelSec: 1.05, pauseMs: 1800, label: 'Tracing the words' },
  { time: 2.88, travelSec: 1.25, pauseMs: 2000, label: 'Questions on the tile' },
  { time: 3.88, travelSec: 1.0, pauseMs: 1800, label: 'Baseline check' },
  { time: 4.88, travelSec: 1.0, pauseMs: 1800, label: 'Becoming the brief' },
  { time: 5.85, travelSec: 0.9, pauseMs: 0, label: 'Project Brief' },
];

export const TILE_BASE_WIDTH = 580; // Unscaled base width of the single traveling tile on desktop
