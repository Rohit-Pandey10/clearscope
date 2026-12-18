import { useCallback, useEffect, useRef, useState } from 'react';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Minimal horizontal overlay scrollbar anchored quietly along the bottom edge
 * when the exploded canvas spans beyond a single viewport.
 */
export function ExplodeCanvasScrollbar({
  scrollX,
  maxScrollX,
  viewportWidth,
  canvasWidth,
  onScrollChange,
  disabled = false,
}) {
  const trackRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const safeMax = Math.max(1, maxScrollX);
  const safeScroll = clamp(scrollX, 0, maxScrollX);
  const thumbRatio = canvasWidth > 0 ? clamp(viewportWidth / canvasWidth, 0.16, 0.92) : 0.5;
  const thumbPct = thumbRatio * 100;
  const travelPct = Math.max(0, 100 - thumbPct);
  const thumbLeftPct = (safeScroll / safeMax) * travelPct;

  const scrollFromPointer = useCallback(
    (clientX, grabRatio = null) => {
      const track = trackRef.current;
      if (!track || maxScrollX <= 0) return;
      const rect = track.getBoundingClientRect();
      if (rect.width <= 0) return;
      const thumbPx = rect.width * thumbRatio;
      const travelPx = Math.max(1, rect.width - thumbPx);
      const offsetWithinTrack = clientX - rect.left;
      const anchorPx = grabRatio !== null ? thumbPx * grabRatio : thumbPx / 2;
      const ratio = clamp((offsetWithinTrack - anchorPx) / travelPx, 0, 1);
      onScrollChange(Math.round(ratio * maxScrollX));
    },
    [maxScrollX, thumbRatio, onScrollChange]
  );

  const handleTrackStart = useCallback(
    (clientX, button, isPointerTouch = false) => {
      if (disabled || (typeof button === 'number' && button !== 0) || maxScrollX <= 0) return;
      const track = trackRef.current;
      if (!track) return;

      const rect = track.getBoundingClientRect();
      const thumbPx = rect.width * thumbRatio;
      const thumbStart = rect.left + (safeScroll / safeMax) * Math.max(0, rect.width - thumbPx);
      const hitThumb = clientX >= thumbStart && clientX <= thumbStart + thumbPx;
      const grabRatio = hitThumb ? clamp((clientX - thumbStart) / Math.max(1, thumbPx), 0, 1) : 0.5;

      if (!hitThumb) {
        scrollFromPointer(clientX, 0.5);
      }
      setDragging(true);

      const moveEvent = isPointerTouch ? 'pointermove' : 'mousemove';
      const upEvent = isPointerTouch ? 'pointerup' : 'mouseup';

      const onMove = (moveEvt) => {
        scrollFromPointer(moveEvt.clientX, grabRatio);
      };
      const onUp = () => {
        setDragging(false);
        window.removeEventListener(moveEvent, onMove);
        window.removeEventListener(upEvent, onUp);
        if (isPointerTouch) window.removeEventListener('pointercancel', onUp);
      };

      window.addEventListener(moveEvent, onMove);
      window.addEventListener(upEvent, onUp);
      if (isPointerTouch) window.addEventListener('pointercancel', onUp);
    },
    [disabled, maxScrollX, thumbRatio, safeScroll, safeMax, scrollFromPointer]
  );

  const handleTrackMouseDown = useCallback(
    (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      handleTrackStart(e.clientX, e.button, false);
    },
    [handleTrackStart]
  );

  const handleTrackPointerDown = useCallback(
    (e) => {
      if (e.pointerType === 'mouse') return;
      e.preventDefault();
      e.stopPropagation();
      handleTrackStart(e.clientX, e.button, true);
    },
    [handleTrackStart]
  );

  useEffect(() => {
    if (disabled && dragging) setDragging(false);
  }, [disabled, dragging]);

  if (maxScrollX <= 0) return null;

  return (
    <div
      data-explode-hud="scrollbar"
      data-testid="explode-canvas-scrollbar-wrap"
      className="fixed bottom-2 left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[min(360px,calc(100vw-420px))]"
    >
      <div
        ref={trackRef}
        role="scrollbar"
        data-testid="explode-canvas-scrollbar"
        aria-label="Pan exploded canvas horizontally"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={maxScrollX}
        aria-valuenow={Math.round(safeScroll)}
        tabIndex={disabled ? -1 : 0}
        onMouseDown={handleTrackMouseDown}
        onPointerDown={handleTrackPointerDown}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            onScrollChange(clamp(safeScroll - 140, 0, maxScrollX));
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            onScrollChange(clamp(safeScroll + 140, 0, maxScrollX));
          } else if (e.key === 'Home') {
            e.preventDefault();
            onScrollChange(0);
          } else if (e.key === 'End') {
            e.preventDefault();
            onScrollChange(maxScrollX);
          }
        }}
        className={`group relative w-full h-4 flex items-center select-none touch-none focus:outline-none focus-visible:ring-1 focus-visible:ring-[#FF4D2A] rounded-full ${
          dragging ? 'cursor-grabbing' : 'cursor-pointer'
        }`}
      >
        <div
          className={`relative w-full rounded-full bg-[#F5F2EB]/[0.11] transition-[height,background-color] duration-150 overflow-hidden ${
            dragging ? 'h-[6px] bg-[#F5F2EB]/[0.16]' : 'h-[4px] group-hover:h-[6px] group-hover:bg-[#F5F2EB]/[0.15]'
          }`}
        >
          <div
            data-testid="explode-canvas-scroll-thumb"
            style={{
              width: `${thumbPct.toFixed(2)}%`,
              left: `${thumbLeftPct.toFixed(2)}%`,
              transition: dragging ? 'none' : 'left 120ms ease-out, background-color 150ms ease-out',
            }}
            className={`absolute top-0 bottom-0 rounded-full ${
              dragging
                ? 'bg-[#FF4D2A]'
                : 'bg-[#F5F2EB]/45 group-hover:bg-[#F5F2EB]/80'
            }`}
          />
        </div>
      </div>
    </div>
  );
}
