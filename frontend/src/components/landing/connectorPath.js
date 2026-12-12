/**
 * Builds clean, non-weaving SVG connector paths between an underlined word inside the
 * prompt tile and its corresponding card in Trace or Questions.
 *
 * Geometry rules:
 * 1. Start at (x1, y1) — bottom-center of the word's underline in SVG coordinates.
 * 2. Drop straight DOWN vertically to dropY (staggered lanes so vertical drops never cross).
 * 3. Turn cleanly right with a rounded corner and exit horizontally past tileExitX.
 * 4. Strictly outside the tile (x >= tileExitX -> x2, y2):
 *    Use a single calm C1-smooth cubic Bezier S-curve with staggered horizontal bend points
 *    so lines never oscillate or weave into each other.
 */
export function buildConnectorPath({
  x1,
  y1,
  x2,
  y2,
  dropY,
  tileExitX,
  bendRatio = 0.5,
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

  // 3. Outside the tile: calm, non-weaving S-curve into the left edge of the target card
  const dx = x2 - safeExitX;
  if (dx <= 16) {
    d += ` L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    return d;
  }

  const clampedBend = Math.max(0.22, Math.min(0.78, bendRatio));
  const c1x = safeExitX + dx * clampedBend;
  const c2x = safeExitX + dx * clampedBend;
  d += ` C ${c1x.toFixed(1)} ${safeDropY.toFixed(1)}, ${c2x.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  return d;
}
