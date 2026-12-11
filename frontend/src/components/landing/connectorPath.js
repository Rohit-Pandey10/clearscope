/**
 * Builds vibrant #F07030 SVG connector paths between an underlined word inside the prompt tile
 * and its corresponding card in Trace or Questions.
 *
 * Geometry rules:
 * 1. Start at (x1, y1) — bottom-center of the word's underline in SVG coordinates.
 * 2. Drop straight DOWN vertically first (zero sideways shift or squiggle) to dropY,
 *    using staggered depths per word so lines never cross near their starts or overlap
 *    quote text, underlines, or the Next slide button.
 * 3. Turn cleanly right with a rounded corner and exit horizontally past tileExitX
 *    (strictly outside the tile).
 * 4. Strictly outside the tile (x >= tileExitX -> x2, y2):
 *    - Vague words: C1-smooth multi-wave S-curve / squiggle with horizontal entry & exit tangents.
 *    - Clear words: C1-smooth gentle S-curve into (x2, y2).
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
  cornerRadius = 10,
}) {
  const safeDropY = Math.max(y1 + 2, dropY);
  const verticalSpan = safeDropY - y1;
  const cornerR = Math.min(cornerRadius, Math.max(1.5, verticalSpan * 0.45));
  const safeExitX = Math.max(x1 + cornerR + 8, Math.min(tileExitX, x2 - 24));

  // 1. Straight vertical drop -> 2. Smooth 90° turn -> straight horizontal exit past tile edge
  let d = `M ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  d += ` L ${x1.toFixed(1)} ${(safeDropY - cornerR).toFixed(1)}`;
  d += ` Q ${x1.toFixed(1)} ${safeDropY.toFixed(1)}, ${(x1 + cornerR).toFixed(1)} ${safeDropY.toFixed(1)}`;
  d += ` L ${safeExitX.toFixed(1)} ${safeDropY.toFixed(1)}`;

  // 3. Outside the tile only: smooth S-curve / squiggle into left edge of target card (x2, y2)
  const dx = x2 - safeExitX;
  const dy = y2 - safeDropY;

  if (dx <= 16) {
    d += ` L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    return d;
  }

  if (!isVague) {
    const c1x = safeExitX + dx * 0.48;
    const c2x = safeExitX + dx * 0.52;
    d += ` C ${c1x.toFixed(1)} ${safeDropY.toFixed(1)}, ${c2x.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    return d;
  }

  // Smooth C1-continuous Hermite-to-Bezier squiggle:
  // y(t) = dropY + dy * smoothstep(t) + amp * sin(k * pi * t) * sin(pi * t)
  // Both y'(0) = 0 and y'(1) = 0, so transitions from the horizontal lane and into the card are kink-free.
  const k = dx >= 110 ? 5 : 3;
  const phaseSign = waveSeed % 2 === 0 ? 1 : -1;
  const amp = phaseSign * (14.5 + (waveSeed % 3) * 1.8);
  const steps = k * 2;
  const dt = 1 / steps;

  const evalY = (t) => {
    const smooth = t * t * (3 - 2 * t);
    const wave = amp * Math.sin(k * Math.PI * t) * Math.sin(Math.PI * t);
    return safeDropY + dy * smooth + wave;
  };

  const evalDY = (t) => {
    const dSmooth = 6 * t * (1 - t);
    const kPi = k * Math.PI;
    const pi = Math.PI;
    const dWave =
      amp *
      (kPi * Math.cos(kPi * t) * Math.sin(pi * t) +
        pi * Math.sin(kPi * t) * Math.cos(pi * t));
    return dy * dSmooth + dWave;
  };

  for (let i = 0; i < steps; i++) {
    const t0 = i * dt;
    const t1 = (i + 1) * dt;
    const sx = safeExitX + dx * t0;
    const sy = evalY(t0);
    const ex = safeExitX + dx * t1;
    const ey = evalY(t1);

    const vy0 = evalDY(t0);
    const vy1 = evalDY(t1);

    const c1x = sx + (dx * dt) / 3;
    const c1y = sy + (vy0 * dt) / 3;
    const c2x = ex - (dx * dt) / 3;
    const c2y = ey - (vy1 * dt) / 3;

    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  }

  return d;
}
