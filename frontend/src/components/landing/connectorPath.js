/**
 * Builds vibrant #F07030 SVG connector paths between an underlined word inside the prompt tile
 * and its corresponding card in Trace or Questions.
 *
 * Geometry rules:
 * 1. Start at (x1, y1) — bottom-center of the word's underline.
 * 2. Drop straight DOWN vertically (zero sideways movement, zero wave) to dropY,
 *    using staggered parallel depths strictly below the quote text, underlines, and Next slide button.
 * 3. Curve softly along the horizontal lane past tileExitX (strictly outside the tile).
 * 4. Outside the tile only (x >= tileExitX -> x2, y2):
 *    - Vague words: smooth multi-oscillation S-curves (cubic Beziers) swooping into (x2, y2).
 *    - Clear words: calm, nearly straight S-curve into (x2, y2).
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
  const safeDropY = Math.max(y1 + 22, dropY);
  const cornerR = Math.min(10, Math.max(5, (safeDropY - y1) * 0.25));
  const safeExitX = Math.max(x1 + cornerR + 10, Math.min(tileExitX, x2 - 36));

  // 1. Straight vertical drop down -> 2. Smooth 90° turn -> horizontal exit below tile
  let d = `M ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  d += ` L ${x1.toFixed(1)} ${(safeDropY - cornerR).toFixed(1)}`;
  d += ` Q ${x1.toFixed(1)} ${safeDropY.toFixed(1)}, ${(x1 + cornerR).toFixed(1)} ${safeDropY.toFixed(1)}`;
  d += ` L ${safeExitX.toFixed(1)} ${safeDropY.toFixed(1)}`;

  // 3. Outside the tile: smooth S-curves / squiggles leading into the card left edge (x2, y2)
  const dx = x2 - safeExitX;
  const dy = y2 - safeDropY;

  if (dx <= 16) {
    d += ` L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    return d;
  }

  if (!isVague) {
    const c1x = safeExitX + dx * 0.45;
    const c2x = safeExitX + dx * 0.65;
    d += ` C ${c1x.toFixed(1)} ${safeDropY.toFixed(1)}, ${c2x.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    return d;
  }

  // Flowing multi-wave S-curves outside the tile (amplitude ~12–15px) into target card
  const segments = dx >= 100 ? 6 : 4;
  const stepX = dx / segments;
  const stepY = dy / segments;
  const ctrlAmp = 16.5 + (waveSeed % 3) * 1.4;
  const handleFrac = 0.34;

  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const sx = safeExitX + dx * t0;
    const sy = safeDropY + dy * t0;
    const ex = safeExitX + dx * t1;
    const ey = safeDropY + dy * t1;

    // Alternating crests & troughs with smooth C1 tangents
    const sign = i % 2 === 0 ? 1 : -1;
    const ampStart = i === 0 ? ctrlAmp * 0.65 : ctrlAmp;
    const ampEnd = i === segments - 1 ? ctrlAmp * 0.55 : ctrlAmp;

    const c1x = sx + stepX * handleFrac;
    const c1y = sy + stepY * handleFrac + sign * ampStart;
    const c2x = ex - stepX * handleFrac;
    const c2y = ey - stepY * handleFrac + sign * ampEnd;

    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  }

  return d;
}
