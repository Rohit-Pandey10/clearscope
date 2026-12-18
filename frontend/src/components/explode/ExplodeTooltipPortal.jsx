import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { getHudExclusionZones } from './explodeLayout.js';
import { getPartDisplay } from './explodeParts.js';

const VIEWPORT_MARGIN = 12;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function overlapArea(r1, obstacles) {
  let area = 0;
  for (const o of obstacles) {
    const ox = Math.max(0, Math.min(r1.r, o.r) - Math.max(r1.l, o.l));
    const oy = Math.max(0, Math.min(r1.b, o.b) - Math.max(r1.t, o.t));
    area += ox * oy;
  }
  return area;
}

/**
 * Computes a collision-free, viewport-clamped position for the portal tooltip.
 * - Prefers above; automatically flips below when there is no room above.
 * - Avoids sibling tiles AND HUD exclusion zones (top-left terminal, top-right chips, bottom dock).
 * - Clamps strictly inside [12, vw - cardW - 12] × [12, vh - cardH - 12].
 */
export function computeTooltipPlacement({
  anchorRect,
  vw,
  vh,
  layoutMap = null,
  scrollX = 0,
  isMobile = false,
}) {
  if (!anchorRect || vw <= 0 || vh <= 0) return null;

  const cardW = isMobile ? Math.min(310, Math.max(200, vw - VIEWPORT_MARGIN * 2)) : 284;
  const cardH = isMobile ? 104 : 96;
  const gap = isMobile ? 10 : 22;

  const minX = VIEWPORT_MARGIN;
  const maxX = Math.max(minX, vw - cardW - VIEWPORT_MARGIN);
  const minY = VIEWPORT_MARGIN;
  const maxY = Math.max(minY, vh - cardH - VIEWPORT_MARGIN);

  const cx = anchorRect.left + anchorRect.width / 2;
  const cy = anchorRect.top + anchorRect.height / 2;

  if (isMobile) {
    const fitsAbove = anchorRect.top - gap - cardH >= minY;
    const dir = fitsAbove ? 'above' : 'below';
    const rawY = fitsAbove ? anchorRect.top - gap - cardH : anchorRect.bottom + gap;
    const cardX = clamp(cx - cardW / 2, minX, maxX);
    const cardY = clamp(rawY, minY, maxY);
    return {
      dir,
      cardX: Math.round(cardX),
      cardY: Math.round(cardY),
      cardW: Math.round(cardW),
      cardH,
      showLeader: false,
    };
  }

  // Desktop: avoid every floating tile + every HUD overlay box (including top-left terminal)
  const pad = 10;
  const obstacles = [];
  if (layoutMap) {
    layoutMap.forEach((p) => {
      const vx = p.x - scrollX;
      obstacles.push({
        l: vx - p.w / 2 - pad,
        r: vx + p.w / 2 + pad,
        t: p.y - p.h / 2 - pad,
        b: p.y + p.h / 2 + pad,
      });
    });
  } else {
    obstacles.push({
      l: anchorRect.left - pad,
      r: anchorRect.right + pad,
      t: anchorRect.top - pad,
      b: anchorRect.bottom + pad,
    });
  }

  const hud = getHudExclusionZones(vw, vh);
  for (const obs of hud.obstacles) {
    obstacles.push({ l: obs.left, r: obs.right, t: obs.top, b: obs.bottom });
  }
  // Right-edge clarity gauge zone
  obstacles.push({ l: vw - 108, r: vw, t: vh * 0.2, b: vh * 0.8 });

  const fitsAbove = anchorRect.top - gap - cardH >= minY;
  const fitsBelow = anchorRect.bottom + gap + cardH <= vh - VIEWPORT_MARGIN;
  const fitsRight = anchorRect.right + gap + cardW <= vw - VIEWPORT_MARGIN;
  const fitsLeft = anchorRect.left - gap - cardW >= minX;

  const candidates = [
    ...(fitsAbove
      ? [{
          dir: 'above',
          cardX: clamp(cx - cardW / 2, minX, maxX),
          cardY: clamp(anchorRect.top - gap - cardH, minY, maxY),
        }]
      : []),
    ...(fitsBelow
      ? [{
          dir: 'below',
          cardX: clamp(cx - cardW / 2, minX, maxX),
          cardY: clamp(anchorRect.bottom + gap, minY, maxY),
        }]
      : []),
    ...(fitsRight
      ? [{
          dir: 'right',
          cardX: clamp(anchorRect.right + gap, minX, maxX),
          cardY: clamp(cy - cardH / 2, minY, maxY),
        }]
      : []),
    ...(fitsLeft
      ? [{
          dir: 'left',
          cardX: clamp(anchorRect.left - gap - cardW, minX, maxX),
          cardY: clamp(cy - cardH / 2, minY, maxY),
        }]
      : []),
  ];

  // Fallback if anchor is unusually large: still flip below if no room above
  if (!candidates.length) {
    candidates.push({
      dir: fitsAbove ? 'above' : 'below',
      cardX: clamp(cx - cardW / 2, minX, maxX),
      cardY: clamp(fitsAbove ? anchorRect.top - gap - cardH : anchorRect.bottom + gap, minY, maxY),
    });
  }

  let best = candidates[0];
  let bestScore = Infinity;
  for (const c of candidates) {
    const score = overlapArea(
      { l: c.cardX, r: c.cardX + cardW, t: c.cardY, b: c.cardY + cardH },
      obstacles
    );
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }

  const { dir, cardX, cardY } = best;
  let anchorX;
  let anchorY;
  let elbowX;
  let elbowY;
  let connectX;
  let connectY;

  if (dir === 'right') {
    anchorX = anchorRect.right + 4;
    anchorY = cy;
    connectX = cardX;
    connectY = cardY + cardH / 2;
    elbowX = (anchorX + connectX) / 2;
    elbowY = connectY;
  } else if (dir === 'left') {
    anchorX = anchorRect.left - 4;
    anchorY = cy;
    connectX = cardX + cardW;
    connectY = cardY + cardH / 2;
    elbowX = (anchorX + connectX) / 2;
    elbowY = connectY;
  } else if (dir === 'above') {
    anchorX = cx;
    anchorY = anchorRect.top - 4;
    connectX = cardX + cardW / 2;
    connectY = cardY + cardH;
    elbowX = connectX;
    elbowY = (anchorY + connectY) / 2;
  } else {
    anchorX = cx;
    anchorY = anchorRect.bottom + 4;
    connectX = cardX + cardW / 2;
    connectY = cardY;
    elbowX = connectX;
    elbowY = (anchorY + connectY) / 2;
  }

  return {
    dir,
    cardX: Math.round(cardX),
    cardY: Math.round(cardY),
    cardW: Math.round(cardW),
    cardH,
    anchorX,
    anchorY,
    elbowX,
    elbowY,
    connectX,
    connectY,
    showLeader: true,
  };
}

/**
 * Top-level portal tooltip attached directly to document.body (z-index: 9999, pointer-events: none).
 * Positioned from the active tile's live getBoundingClientRect() so no ancestor transform,
 * overflow: hidden, or HUD stacking context can ever cover or clip it.
 */
export function ExplodeTooltipPortal({
  part,
  anchorEl,
  fallbackPos = null,
  layoutMap = null,
  scrollX = 0,
  vw,
  vh,
  isMobile = false,
}) {
  const [rect, setRect] = useState(null);

  useEffect(() => {
    if (!part) {
      setRect(null);
      return undefined;
    }

    const measure = () => {
      if (anchorEl && anchorEl.isConnected !== false && typeof anchorEl.getBoundingClientRect === 'function') {
        const r = anchorEl.getBoundingClientRect();
        if (r && (r.width > 0 || r.height > 0)) {
          setRect({
            left: r.left,
            top: r.top,
            right: r.right,
            bottom: r.bottom,
            width: r.width,
            height: r.height,
          });
          return;
        }
      }
      if (fallbackPos) {
        const left = fallbackPos.x - scrollX - fallbackPos.w / 2;
        const top = fallbackPos.y - fallbackPos.h / 2;
        setRect({
          left,
          top,
          right: left + fallbackPos.w,
          bottom: top + fallbackPos.h,
          width: fallbackPos.w,
          height: fallbackPos.h,
        });
      } else {
        setRect({ left: 16, top: 120, right: Math.min(350, vw - 16), bottom: 196, width: Math.min(334, vw - 32), height: 76 });
      }
    };

    measure();
    window.addEventListener('scroll', measure, { passive: true, capture: true });
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      window.removeEventListener('scroll', measure, { capture: true });
      window.removeEventListener('resize', measure);
      setRect(null);
    };
  }, [part?.id, anchorEl, fallbackPos, scrollX, vw, vh]);

  if (!part || !rect || typeof document === 'undefined') return null;

  const placement = computeTooltipPlacement({
    anchorRect: rect,
    vw,
    vh,
    layoutMap,
    scrollX,
    isMobile,
  });
  if (!placement) return null;

  const display = getPartDisplay(part);
  const accent =
    part.status === 'VAGUE'
      ? '#FF4D2A'
      : part.status === 'CLEAR'
        ? '#22C55E'
        : '#C9C4BA';
  const labelAccent =
    part.status === 'VAGUE'
      ? '#FF4D2A'
      : part.status === 'CLEAR'
        ? '#4ADE80'
        : '#C9C4BA';

  return createPortal(
    <>
      {placement.showLeader && (
        <svg
          aria-hidden="true"
          width={vw}
          height={vh}
          viewBox={`0 0 ${vw} ${vh}`}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9998,
            pointerEvents: 'none',
          }}
          className="overflow-visible"
        >
          <g data-testid="explode-hover-leader">
            <circle cx={placement.anchorX} cy={placement.anchorY} r="3.2" fill={accent} />
            <polyline
              points={`${placement.anchorX},${placement.anchorY} ${placement.elbowX},${placement.elbowY} ${placement.connectX},${placement.connectY}`}
              fill="none"
              stroke={accent}
              strokeWidth="1.4"
            />
            <circle cx={placement.connectX} cy={placement.connectY} r="2.4" fill={accent} />
          </g>
        </svg>
      )}

      <div
        role="tooltip"
        data-testid="explode-portal-tooltip"
        data-tooltip-part-id={part.id}
        data-tooltip-dir={placement.dir}
        style={{
          position: 'fixed',
          left: `${placement.cardX}px`,
          top: `${placement.cardY}px`,
          width: `${placement.cardW}px`,
          zIndex: 9999,
          pointerEvents: 'none',
          borderColor: `${accent}88`,
        }}
        className="bg-[#141417]/95 backdrop-blur-md rounded px-3.5 py-3 border text-left"
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="font-sans text-[13px] font-semibold text-[#F5F2EB] truncate">
            {part.kind === 'word' ? display.title : display.fullTitle}
          </span>
          <span
            className="font-sans text-[11px] font-semibold uppercase tracking-wider shrink-0"
            style={{ color: labelAccent }}
          >
            {part.answered ? 'RESOLVED' : part.status}
          </span>
        </div>
        <p className="text-[13px] leading-[18px] text-[#C9C4BA] line-clamp-2">
          {display.subtitle}
        </p>
        {isMobile && (
          <div className="mt-1.5 font-sans text-[11px] font-medium uppercase tracking-wider text-[#FF4D2A]">
            Tap card again to clarify · Tap outside to close
          </div>
        )}
      </div>
    </>,
    document.body
  );
}

