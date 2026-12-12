/**
 * Single source of truth for timing, easing, and state machine constants
 * for "THE EXPLODED PROMPT" experimental desktop view (/explode).
 */

export const EXPLODE_TIME = 1.1; // seconds — bar breaks apart into floating parts
export const REASSEMBLE_TIME = 0.72; // seconds — parts pull back into the prompt bar
export const ZOOM_TIME = 0.8; // seconds — stage camera zooms into a clicked part
export const ZOOM_OUT_TIME = 0.72; // seconds — stage camera pulls back to exploded view
export const COLLAPSE_TIME = 0.78; // seconds — all parts collapse into the Project Brief card
export const STAGGER_TIME = 0.042; // seconds — per-part stagger during explode & collapse
export const LINE_DRAW_TIME = 0.65; // seconds — SVG dashed arc stroke-dashoffset draw-in

export const EASE_EXPLODE = 'back.out(1.25)';
export const EASE_ZOOM = 'power3.inOut';
export const EASE_COLLAPSE = 'power3.inOut';
export const EASE_REASSEMBLE = 'power3.inOut';

export const MAX_TOTAL_PARTS = 12; // cap total exploded parts (word parts + 5 baseline parts)
export const MIN_DESKTOP_WIDTH = 900;

export const EXPLODE_STATES = {
  IDLE: 'idle',
  EXPLODING: 'exploding',
  EXPLODED: 'exploded',
  ZOOMING: 'zooming',
  FOCUSED: 'focused',
  ZOOMING_OUT: 'zoomingOut',
  COLLAPSING: 'collapsing',
  BRIEF: 'brief',
  REASSEMBLING: 'reassembling',
};

export function isExplodeTransitioning(state) {
  return (
    state === EXPLODE_STATES.EXPLODING ||
    state === EXPLODE_STATES.ZOOMING ||
    state === EXPLODE_STATES.ZOOMING_OUT ||
    state === EXPLODE_STATES.COLLAPSING ||
    state === EXPLODE_STATES.REASSEMBLING
  );
}

export const EXPLODE_DEFAULT_MESSAGE = 'Build a modern trading website quickly.';

export const EXPLODE_SAMPLES = [
  {
    label: 'Trading website',
    sample: 'Build a modern trading website quickly.',
  },
  {
    label: 'Hinglish cafe',
    sample:
      'Bhai mujhe ek simple sa website chahiye cafe ke liye, menu aur contact form ke saath. Budget Rs 15000 hai, jaldi chahiye.',
  },
  {
    label: 'One word',
    sample: 'website',
  },
  {
    label: 'Online store',
    sample: 'Need an online store that converts fast.',
  },
];

