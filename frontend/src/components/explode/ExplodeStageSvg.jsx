import { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { LINE_DRAW_TIME } from './explodeConfig.js';

/**
 * Single SVG overlay inside the /explode stage container.
 * Draws:
 *  - Faint dashed tether lines from every floating part back to the bottom-center dock
 *  - Thin dashed arcs connecting word parts in their original reading order (with stroke-dashoffset draw-in)
 * Note: The hover tooltip & leader callout render in ExplodeTooltipPortal attached to document.body
 * (z-index: 9999) so they are never trapped behind HUD overlays or clipped by stage stacking contexts.
 */
export function ExplodeStageSvg({
  parts,
  layoutMap,
  vw,
  vh,
  canvasW = vw,
  hoveredPartId,
  visible,
  drawTrigger,
  reducedMotion,
}) {
  const svgRef = useRef(null);

  const dockPoint = useMemo(() => ({ x: vw / 2, y: vh - 56 }), [vw, vh]);

  // Reading-order curved dashed arcs connecting word parts 0 -> 1 -> 2 ...
  const readingArcs = useMemo(() => {
    const words = parts
      .filter((p) => p.kind === 'word' && layoutMap.has(p.id))
      .sort((a, b) => a.readingIndex - b.readingIndex);

    const arcs = [];
    for (let i = 0; i < words.length - 1; i++) {
      const a = layoutMap.get(words[i].id);
      const b = layoutMap.get(words[i + 1].id);
      if (!a || !b) continue;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      // Gentle perpendicular arch curve
      const curveLift = Math.min(46, dist * 0.18) * (i % 2 === 0 ? -1 : 1);
      const cx = mx - (dy / dist) * curveLift;
      const cy = my + (dx / dist) * curveLift;
      arcs.push({
        id: `arc-${words[i].id}-${words[i + 1].id}`,
        fromId: words[i].id,
        toId: words[i + 1].id,
        isOrange: words[i].status === 'VAGUE' || words[i + 1].status === 'VAGUE',
        d: `M ${a.x} ${a.y} Q ${cx.toFixed(1)} ${cy.toFixed(1)}, ${b.x} ${b.y}`,
      });
    }
    return arcs;
  }, [parts, layoutMap]);

  // Faint dashed tether lines from each part back to the bottom-center dock
  const dockLines = useMemo(() => {
    return parts
      .filter((p) => layoutMap.has(p.id))
      .map((p) => {
        const pos = layoutMap.get(p.id);
        const cx = (pos.x + dockPoint.x) / 2;
        const cy = Math.max(pos.y, dockPoint.y) - Math.abs(dockPoint.y - pos.y) * 0.25;
        return {
          id: `tether-${p.id}`,
          partId: p.id,
          status: p.status,
          d: `M ${pos.x} ${pos.y + pos.h / 2} Q ${cx.toFixed(1)} ${cy.toFixed(1)}, ${dockPoint.x} ${dockPoint.y}`,
        };
      });
  }, [parts, layoutMap, dockPoint]);

  // Stroke-dashoffset draw-in animation whenever explode triggers
  useEffect(() => {
    if (!visible || !svgRef.current) return;
    const paths = Array.from(svgRef.current.querySelectorAll('path[data-explode-line]'));
    paths.forEach((path, idx) => {
      const len = path.getTotalLength ? path.getTotalLength() : 260;
      if (reducedMotion) {
        path.style.strokeDashoffset = '0';
        return;
      }
      gsap.fromTo(
        path,
        { strokeDashoffset: len },
        {
          strokeDashoffset: 0,
          duration: LINE_DRAW_TIME,
          delay: 0.22 + idx * 0.028,
          ease: 'power2.out',
          overwrite: 'auto',
        }
      );
    });
  }, [visible, drawTrigger, reducedMotion]);

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      width={canvasW}
      height={vh}
      viewBox={`0 0 ${canvasW} ${vh}`}
      className="absolute top-0 left-0 pointer-events-none overflow-visible"
      style={{
        opacity: visible ? 1 : 0,
        transition: 'opacity 260ms ease-out',
      }}
    >
      {/* Faint dashed tether lines back to bottom-center dock */}
      <g>
        {dockLines.map((line) => {
          const isHovered = hoveredPartId === line.partId;
          const dimmed = hoveredPartId && !isHovered;
          const strokeColor = isHovered
            ? line.status === 'VAGUE'
              ? '#FF4D2A'
              : line.status === 'CLEAR'
                ? '#22C55E'
                : '#F5F2EB'
            : line.status === 'VAGUE'
              ? 'rgba(255, 77, 42, 0.26)'
              : line.status === 'CLEAR'
                ? 'rgba(34, 197, 94, 0.30)'
                : 'rgba(245, 242, 235, 0.14)';
          return (
            <path
              key={line.id}
              data-explode-line
              d={line.d}
              fill="none"
              stroke={strokeColor}
              strokeWidth={isHovered ? 1.4 : 1}
              strokeDasharray="3 6"
              opacity={dimmed ? 0.22 : isHovered ? 0.92 : 0.78}
            />
          );
        })}
      </g>

      {/* Thin dashed arcs connecting word parts in reading order */}
      <g>
        {readingArcs.map((arc) => {
          const touchesHover =
            hoveredPartId === arc.fromId || hoveredPartId === arc.toId;
          const dimmed = hoveredPartId && !touchesHover;
          return (
            <path
              key={arc.id}
              data-explode-line
              d={arc.d}
              fill="none"
              stroke={
                touchesHover
                  ? '#FF4D2A'
                  : arc.isOrange
                    ? 'rgba(255, 77, 42, 0.50)'
                    : 'rgba(245, 242, 235, 0.28)'
              }
              strokeWidth={touchesHover ? 1.8 : 1.25}
              strokeDasharray="6 5"
              opacity={dimmed ? 0.18 : 0.92}
            />
          );
        })}
      </g>
    </svg>
  );
}
