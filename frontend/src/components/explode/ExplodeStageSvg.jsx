import { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { LINE_DRAW_TIME } from './explodeConfig.js';

/**
 * Single SVG overlay inside the /explode stage container.
 * Draws:
 *  - Faint dashed tether lines from every floating part back to the bottom-center dock
 *  - Thin dashed arcs connecting word parts in their original reading order (with stroke-dashoffset draw-in)
 *  - Dynamic hover leader line + small floating technical readout card on the clear side of the hovered part
 */
export function ExplodeStageSvg({
  parts,
  layoutMap,
  vw,
  vh,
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

  // Hover leader line + smart-placed readout card geometry
  const hoverCallout = useMemo(() => {
    if (!hoveredPartId || !visible) return null;
    const part = parts.find((p) => p.id === hoveredPartId);
    const pos = layoutMap.get(hoveredPartId);
    if (!part || !pos) return null;

    const cardW = 248;
    const cardH = 84;
    const placeRight = pos.x < vw * 0.56;
    const placeBelow = pos.y < vh * 0.36;

    const anchorX = placeRight ? pos.x + pos.w / 2 + 8 : pos.x - pos.w / 2 - 8;
    const anchorY = pos.y - 6;

    const elbowX = placeRight ? anchorX + 26 : anchorX - 26;
    const elbowY = placeBelow ? anchorY + 22 : anchorY - 22;

    const rawCardX = placeRight ? elbowX + 12 : elbowX - 12 - cardW;
    const cardX = Math.max(48, Math.min(vw - 128 - cardW, rawCardX));
    const cardY = Math.max(92, Math.min(vh - 134 - cardH, elbowY - cardH * 0.42));

    const connectX = placeRight ? cardX : cardX + cardW;
    const connectY = cardY + 24;

    return {
      part,
      anchorX,
      anchorY,
      elbowX,
      elbowY,
      connectX,
      connectY,
      cardX,
      cardY,
      cardW,
      cardH,
      accent:
        part.status === 'VAGUE'
          ? '#F07030'
          : part.status === 'CLEAR'
            ? '#86EFAC'
            : '#A1A1AA',
    };
  }, [hoveredPartId, visible, parts, layoutMap, vw, vh]);

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      width={vw}
      height={vh}
      viewBox={`0 0 ${vw} ${vh}`}
      className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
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
              ? '#F07030'
              : '#F5F5F5'
            : line.status === 'VAGUE'
              ? 'rgba(240, 112, 48, 0.24)'
              : 'rgba(255, 255, 255, 0.13)';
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
                  ? '#F07030'
                  : arc.isOrange
                    ? 'rgba(240, 112, 48, 0.48)'
                    : 'rgba(255, 255, 255, 0.28)'
              }
              strokeWidth={touchesHover ? 1.8 : 1.25}
              strokeDasharray="6 5"
              opacity={dimmed ? 0.18 : 0.92}
            />
          );
        })}
      </g>

      {/* Hover leader line & floating mini readout card */}
      {hoverCallout && (
        <g data-testid="explode-hover-leader">
          <circle
            cx={hoverCallout.anchorX}
            cy={hoverCallout.anchorY}
            r="3.2"
            fill={hoverCallout.accent}
          />
          <polyline
            points={`${hoverCallout.anchorX},${hoverCallout.anchorY} ${hoverCallout.elbowX},${hoverCallout.elbowY} ${hoverCallout.connectX},${hoverCallout.connectY}`}
            fill="none"
            stroke={hoverCallout.accent}
            strokeWidth="1.4"
          />
          <circle
            cx={hoverCallout.connectX}
            cy={hoverCallout.connectY}
            r="2.4"
            fill={hoverCallout.accent}
          />

          <foreignObject
            x={hoverCallout.cardX}
            y={hoverCallout.cardY}
            width={hoverCallout.cardW}
            height={hoverCallout.cardH + 14}
          >
            <div
              xmlns="http://www.w3.org/1999/xhtml"
              className="explode-glass rounded-md px-3 py-2.5 border text-left"
              style={{ borderColor: `${hoverCallout.accent}88` }}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-mono-stitch text-[10px] tracking-wider text-on-surface uppercase truncate">
                  {hoverCallout.part.kind === 'word'
                    ? `“${hoverCallout.part.label}”`
                    : hoverCallout.part.label}
                </span>
                <span
                  className="font-mono-stitch text-[10px] tracking-wider shrink-0"
                  style={{ color: hoverCallout.accent }}
                >
                  {hoverCallout.part.status} · {hoverCallout.part.category}
                </span>
              </div>
              <p className="text-[11px] leading-[15px] text-on-surface-variant line-clamp-2">
                {hoverCallout.part.reason}
              </p>
            </div>
          </foreignObject>
        </g>
      )}
    </svg>
  );
}

