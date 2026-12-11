/**
 * Central timing & step configuration for the ClearScope scroll-driven landing page.
 * Tweak STEP_SCROLL_PX, AUTO_TOUR_STAGES, or timeline segment offsets to adjust pacing.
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

// Ordered desktop slide timestamps for the "Next slide" button
export const SLIDE_TIMES = [0, 1.55, 2.88, 3.88, 4.88, 5.85];

// Guided auto-scroll tour triggered by clicking Analyse (slower glide + longer stage stops)
export const AUTO_TOUR_STAGES = [
  { time: 1.55, travelSec: 2.1, pauseMs: 2800, label: 'Tracing the words' },
  { time: 2.88, travelSec: 2.3, pauseMs: 3000, label: 'Questions on the tile' },
  { time: 3.88, travelSec: 2.0, pauseMs: 2800, label: 'Baseline check' },
  { time: 4.88, travelSec: 2.0, pauseMs: 2800, label: 'Becoming the brief' },
  { time: 5.85, travelSec: 1.9, pauseMs: 0, label: 'Project Brief' },
];

export const TILE_BASE_WIDTH = 580; // Unscaled base width of the single traveling tile on desktop
