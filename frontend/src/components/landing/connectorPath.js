/**
 * Builds SVG connector paths between an underlined word inside the prompt tile
 * and its corresponding card in Trace or Questions.
 *
 * Vague words produce a visibly squiggly multi-wave cubic Bezier path (3 S-curves, ~12–14px amplitude).
 * Clear words produce a calm, nearly straight path with a subtle dip.
 */
export function buildConnectorPath(x1, y1, x2, y2, isVague, waveSeed = 0) {
  const dx = x2 - x1;
  const dy = y2 - y1;

  if (!isVague) {
    const dip = Math.min(8, Math.max(4, Math.abs(dx) * 0.025));
    const c1x = x1 + dx * 0.35;
    const c2x = x1 + dx * 0.68;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${c1x.toFixed(1)} ${(y1 + dip).toFixed(1)}, ${c2x.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }

  // 6 C1-continuous half-wave cubic Beziers = 3 smooth S-curve oscillations
  // With endpoints on the chord and symmetric control offsets +/-A, curve peak is 0.75 * A (~12-14.5px)
  const segments = 6;
  const stepX = dx / segments;
  const stepY = dy / segments;
  const ctrlAmp = 16.5 + (waveSeed % 3) * 1.4; // Peak amplitude ~12.4px - 14.5px
  const handleFrac = 0.32;

  let d = `M ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const sx = x1 + dx * t0;
    const sy = y1 + dy * t0;
    const ex = x1 + dx * t1;
    const ey = y1 + dy * t1;

    // First half-wave dips down (+1) out of the bottom of the word underline
    const sign = i % 2 === 0 ? 1 : -1;
    const ampStart = i === 0 ? ctrlAmp * 0.85 : ctrlAmp;
    const ampEnd = i === segments - 1 ? ctrlAmp * 0.7 : ctrlAmp;

    const c1x = sx + stepX * handleFrac;
    const c1y = sy + stepY * handleFrac + sign * ampStart;
    const c2x = ex - stepX * handleFrac;
    const c2y = ey - stepY * handleFrac + sign * ampEnd;

    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  }

  return d;
}

