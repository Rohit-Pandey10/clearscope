/**
 * Central timing & step configuration for the ClearScope scroll-driven landing page.
 * Tweak STEP_SCROLL_PX, AUTO_TOUR_STAGES, or timeline segment offsets to adjust pacing.
 */

export const STEP_SCROLL_PX = 760; // Scroll distance (px) allocated to each story transition

// Single source of truth for Next slide & auto-scroll transitions (matches Hero -> Trace)
export const AUTO_SCROLL_DURATION = 2.1;
export const AUTO_SCROLL_EASE = 'power2.inOut';

export const STEP_ITEMS = [
  { step: 0, id: 'hero', label: '00 HERO', targetTime: 0 },
  { step: 1, id: 'step-1', label: '01 TRACE', targetTime: 1.55 },
  { step: 2, id: 'step-2', label: '02 QUESTIONS', targetTime: 2.88 },
  { step: 3, id: 'step-3', label: '03 BASELINE', targetTime: 3.88 },
  { step: 4, id: 'step-4', label: '04 BRIEF', targetTime: 5 },
];

export const TOTAL_TIMELINE_UNITS = 5; // 0..5 (Hero -> Trace -> Questions -> Baseline -> Brief)

// Exact timeline progress positions where manual scroll snaps and stops
export const STAGE_SNAP_PROGRESS = [
  0,
  1.55 / TOTAL_TIMELINE_UNITS,
  2.88 / TOTAL_TIMELINE_UNITS,
  3.88 / TOTAL_TIMELINE_UNITS,
  1,
];

// Ordered desktop slide timestamps
export const SLIDE_TIMES = [0, 1.55, 2.88, 3.88, 5];

// Guided auto-scroll tour triggered by clicking Analyse (uses AUTO_SCROLL_DURATION consistently)
export const AUTO_TOUR_STAGES = [
  { time: 1.55, travelSec: AUTO_SCROLL_DURATION, pauseMs: 2800, label: 'Tracing the words' },
  { time: 2.88, travelSec: AUTO_SCROLL_DURATION, pauseMs: 3000, label: 'Questions on the tile' },
  { time: 3.88, travelSec: AUTO_SCROLL_DURATION, pauseMs: 2800, label: 'Baseline check' },
  { time: 5, travelSec: AUTO_SCROLL_DURATION, pauseMs: 0, label: 'Becoming the brief' },
];

export const TILE_BASE_WIDTH = 580; // Unscaled base width of the single traveling tile on desktop
