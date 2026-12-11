/**
 * Builds SVG connector paths between an underlined word inside the prompt tile
 * and its corresponding card in Trace or Questions.
 *
 * Geometry rules:
 * 1. Start at (x1, y1) — bottom-center of the word's underline.
 * 2. Drop straight DOWN vertically (zero wave, zero sideways motion) to dropY,
 *    clearing all quote lines, underlines, and Next slide button.
 * 3. Curve smoothly into a horizontal lane at dropY until past tileExitX (outside the tile).
 * 4. Only outside the tile (x >= tileExitX -> x2, y2):
 *    - Vague words: multi-wave cubic Bezier S-curves (2–3 oscillations, ~12–14px amplitude).
 *    - Clear words: calm, nearly straight line with a gentle curve.
 */
export function buildConnectorPath({
  x1,
  y1,
  x2,
  y2,
  dropY,
  tileExitX,
  isVague,
  waveSeed = 0,
}) {
  const cornerR = Math.min(8, Math.max(4, Math.abs(dropY - y1) * 0.35, Math.abs(tileExitX - x1) * 0.15));
  const safeExitX = Math.max(x1 + cornerR + 8, Math.min(tileExitX, x2 - 24));

  // 1. Vertical drop + 2. Rounded turn + horizontal exit past tile edge
  let d = `M ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  d += ` L ${x1.toFixed(1)} ${(dropY - cornerR).toFixed(1)}`;
  d += ` Q ${x1.toFixed(1)} ${dropY.toFixed(1)}, ${(x1 + cornerR).toFixed(1)} ${dropY.toFixed(1)}`;
  d += ` L ${safeExitX.toFixed(1)} ${dropY.toFixed(1)}`;

  // 3. Outside the tile: connector between safeExitX and card left edge (x2, y2)
  const dx = x2 - safeExitX;
  const dy = y2 - dropY;

  if (dx <= 16) {
    d += ` L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    return d;
  }

  if (!isVague) {
    const c1x = safeExitX + dx * 0.42;
    const c2x = safeExitX + dx * 0.68;
    d += ` C ${c1x.toFixed(1)} ${dropY.toFixed(1)}, ${c2x.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    return d;
  }

  // 4 C1-continuous half-waves = 2 full smooth S-curve oscillations (~11–14px amplitude) strictly outside the tile
  const segments = dx >= 110 ? 6 : 4; // 3 oscillations when wide, 2 smooth oscillations when tighter
  const stepX = dx / segments;
  const stepY = dy / segments;
  const ctrlAmp = 15.5 + (waveSeed % 3) * 1.4; // Peak amplitude ~11.6px - 13.7px
  const handleFrac = 0.32;

  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const sx = safeExitX + dx * t0;
    const sy = dropY + dy * t0;
    const ex = safeExitX + dx * t1;
    const ey = dropY + dy * t1;

    const sign = i % 2 === 0 ? -1 : 1;
    const ampStart = i === 0 ? ctrlAmp * 0.75 : ctrlAmp;
    const ampEnd = i === segments - 1 ? ctrlAmp * 0.65 : ctrlAmp;

    const c1x = sx + stepX * handleFrac;
    const c1y = sy + stepY * handleFrac + sign * ampStart;
    const c2x = ex - stepX * handleFrac;
    const c2y = ey - stepY * handleFrac + sign * ampEnd;

    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  }

  return d;
}
