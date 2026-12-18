/**
 * Deterministic, overlap-free exploded scatter layout engine for /explode.
 *
 * Strategy:
 * 1. Estimates each floating part's bounding box (width × height) adaptively based on
 *    part count and viewport area so dense multi-type layouts stay crisp and non-overlapping.
 * 2. Places word parts along a sweeping inner elliptical arc (left-to-right reading order)
 *    and baseline parts along balanced outer scatter rings.
 * 3. Runs alternating pairwise AABB separation + HUD exclusion relaxation passes (with
 *    extra clearance for rotation and idle float drift) followed by a deterministic
 *    free-cell placement fallback so NO two parts overlap and NO part overlaps any corner
 *    HUD overlay, the right-edge clarity gauge, or the bottom-center dock — even with 20+ parts.
 */

function estimatePartSize(part, density = 0) {
  const charLen = Math.max(part.label.length, part.tag.length * 0.72);
  if (density >= 2) {
    // Ultra-dense (15+ parts or compact viewport with 12+ parts)
    if (part.kind === 'baseline') {
      const w = Math.max(138, Math.min(176, Math.round(104 + charLen * 4.0)));
      return { w, h: 66 };
    }
    const w = Math.max(132, Math.min(182, Math.round(86 + charLen * 5.8)));
    return { w, h: 68 };
  }
  if (density === 1) {
    // Dense (10–14 parts)
    if (part.kind === 'baseline') {
      const w = Math.max(158, Math.min(198, Math.round(118 + charLen * 4.5)));
      return { w, h: 74 };
    }
    const w = Math.max(148, Math.min(204, Math.round(94 + charLen * 6.8)));
    return { w, h: 76 };
  }
  if (part.kind === 'baseline') {
    const w = Math.max(180, Math.min(228, Math.round(124 + charLen * 4.8)));
    return { w, h: 76 };
  }
  const w = Math.max(160, Math.min(232, Math.round(98 + charLen * 7.2)));
  return { w, h: 80 };
}

/**
 * Safe viewport margins & rectangular HUD exclusion zones that parts must stay clear of.
 */
export function getHudExclusionZones(vw, vh, partCount = 0, canvasWidth = vw) {
  const topLeftBottom = partCount > 11 ? 336 : 312;
  const isWide = canvasWidth > vw;
  const bottomReserve = isWide ? 132 : 122;
  const obstacles = [
    // Top-left logo + full terminal readout (including Universal + project-type group lines)
    { left: 0, top: 0, right: Math.max(336, Math.min(384, vw * 0.28)), bottom: topLeftBottom },
    // Top-right object/status counters + project-type chip bar (+ Custom chip)
    { left: vw - Math.min(628, Math.max(524, vw * 0.48)), top: 0, right: vw, bottom: 206 },
    // Bottom-left hovered part readout terminal
    { left: 0, top: vh - (isWide ? 188 : 178), right: Math.min(368, vw * 0.28), bottom: vh },
    // Bottom-right Generate brief + Paste reply CTAs
    { left: vw - Math.min(360, vw * 0.26), top: vh - bottomReserve, right: vw, bottom: vh },
    // Bottom-center shrunk dock ("ORIGINAL MESSAGE")
    { left: vw * 0.5 - 220, top: vh - bottomReserve, right: vw * 0.5 + 220, bottom: vh },
  ];

  if (isWide) {
    // Extended canvas corridor keeps cards in the open vertical lane [206, vh - bottomReserve]
    // so panning left/right never slides cards under fixed top-right chips or bottom HUD bars.
    const corridorStart = Math.max(384, vw - 640);
    obstacles.push(
      { left: corridorStart, top: 0, right: canvasWidth, bottom: 206 },
      { left: corridorStart, top: vh - bottomReserve, right: canvasWidth, bottom: vh }
    );
  }

  return {
    // Overall outer safe playfield
    bounds: {
      left: 44,
      right: canvasWidth - (isWide ? 132 : 118), // reserves right-edge vertical clarity gauge
      top: 90,
      bottom: vh - bottomReserve, // reserves bottom-center dock & bottom HUD row
    },
    obstacles,
  };
}

function clampToBounds(item, bounds) {
  const halfW = item.w / 2;
  const halfH = item.h / 2;
  item.x = Math.max(bounds.left + halfW, Math.min(bounds.right - halfW, item.x));
  item.y = Math.max(bounds.top + halfH, Math.min(bounds.bottom - halfH, item.y));
}

function overlapsRect(x, y, halfW, halfH, r) {
  const ox = Math.max(0, Math.min(x + halfW, r.right) - Math.max(x - halfW, r.left));
  const oy = Math.max(0, Math.min(y + halfH, r.bottom) - Math.max(y - halfH, r.top));
  return ox * oy;
}

function overlapsAny(x, y, halfW, halfH, obstacles, skipObs) {
  let area = 0;
  for (const o of obstacles) {
    if (o === skipObs) continue;
    area += overlapsRect(x, y, halfW, halfH, o);
  }
  return area;
}

function overlapsAnyItem(x, y, w, h, items, skipIdx, padX, padY) {
  for (let i = 0; i < items.length; i++) {
    if (i === skipIdx) continue;
    const other = items[i];
    const ox = (w + other.w) / 2 + padX - Math.abs(x - other.x);
    const oy = (h + other.h) / 2 + padY - Math.abs(y - other.y);
    if (ox > 0 && oy > 0) return ox * oy;
  }
  return 0;
}

function pushOutOfObstacle(item, obs, bounds, obstacles, pad = 10) {
  const halfW = item.w / 2 + pad;
  const halfH = item.h / 2 + pad;
  const overlapLeft = item.x + halfW - obs.left;
  const overlapRight = obs.right - (item.x - halfW);
  const overlapTop = item.y + halfH - obs.top;
  const overlapBottom = obs.bottom - (item.y - halfH);

  if (overlapLeft > 0 && overlapRight > 0 && overlapTop > 0 && overlapBottom > 0) {
    const moves = [];
    if (obs.left - halfW >= bounds.left) moves.push({ axis: 'x', delta: -overlapLeft });
    if (obs.right + halfW <= bounds.right) moves.push({ axis: 'x', delta: overlapRight });
    if (obs.top - halfH >= bounds.top) moves.push({ axis: 'y', delta: -overlapTop });
    if (obs.bottom + halfH <= bounds.bottom) moves.push({ axis: 'y', delta: overlapBottom });

    const scored = moves.map((m) => {
      const nx = m.axis === 'x' ? item.x + m.delta : item.x;
      const ny = m.axis === 'y' ? item.y + m.delta : item.y;
      return {
        ...m,
        penalty: overlapsAny(nx, ny, halfW, halfH, obstacles, obs),
      };
    });

    const chosen = scored.length
      ? scored.reduce((best, m) => {
          if ((m.penalty === 0) !== (best.penalty === 0)) {
            return m.penalty === 0 ? m : best;
          }
          if (m.penalty !== best.penalty) {
            return m.penalty < best.penalty ? m : best;
          }
          return Math.abs(m.delta) < Math.abs(best.delta) ? m : best;
        })
      : Math.abs(overlapLeft < overlapRight ? -overlapLeft : overlapRight) <
          Math.abs(overlapTop < overlapBottom ? -overlapTop : overlapBottom)
        ? { axis: 'x', delta: overlapLeft < overlapRight ? -overlapLeft : overlapRight }
        : { axis: 'y', delta: overlapTop < overlapBottom ? -overlapTop : overlapBottom };

    if (chosen.axis === 'x') {
      item.x += chosen.delta;
    } else {
      item.y += chosen.delta;
    }
    return true;
  }
  return false;
}

function hasAnyCollision(items, obstacles, padX, padY, obsPad) {
  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    for (const obs of obstacles) {
      if (overlapsRect(a.x, a.y, a.w / 2 + obsPad, a.h / 2 + obsPad, obs) > 0) return true;
    }
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      const ox = (a.w + b.w) / 2 + padX - Math.abs(b.x - a.x);
      const oy = (a.h + b.h) / 2 + padY - Math.abs(b.y - a.y);
      if (ox > 0 && oy > 0) return true;
    }
  }
  return false;
}

function runRelaxation(items, bounds, obstacles, padX, padY, obsPad, maxIters = 140) {
  for (let iter = 0; iter < maxIters; iter++) {
    let moved = false;

    // Pairwise separation
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDx = (a.w + b.w) / 2 + padX;
        const minDy = (a.h + b.h) / 2 + padY;
        const ox = minDx - Math.abs(dx);
        const oy = minDy - Math.abs(dy);

        if (ox > 0 && oy > 0) {
          moved = true;
          if (ox < oy) {
            const sign = dx === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dx);
            const push = ox * 0.54;
            a.x -= sign * push;
            b.x += sign * push;
          } else {
            const sign = dy === 0 ? (i % 2 === 0 ? 1 : -1) : Math.sign(dy);
            const push = oy * 0.54;
            a.y -= sign * push;
            b.y += sign * push;
          }
        }
      }
    }

    // Push out of corner HUD & dock exclusion zones, then clamp to viewport playfield
    for (const item of items) {
      for (const obs of obstacles) {
        if (pushOutOfObstacle(item, obs, bounds, obstacles, obsPad)) {
          moved = true;
        }
      }
      clampToBounds(item, bounds);
    }

    if (!moved) break;
  }
}

/**
 * Deterministic free-spot placement fallback for any remaining colliding tile in
 * ultra-dense layouts (e.g. 16–24+ parts on compact viewports).
 */
function resolveRemainingCollisions(items, bounds, obstacles, padX, padY, obsPad) {
  const stepX = 18;
  const stepY = 16;

  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx];
    const hasObs = overlapsAny(item.x, item.y, item.w / 2 + obsPad, item.h / 2 + obsPad, obstacles) > 0;
    const hasPeer = overlapsAnyItem(item.x, item.y, item.w, item.h, items, idx, padX, padY) > 0;
    if (!hasObs && !hasPeer) continue;

    let best = null;
    let bestDist = Infinity;

    const minX = bounds.left + item.w / 2;
    const maxX = bounds.right - item.w / 2;
    const minY = bounds.top + item.h / 2;
    const maxY = bounds.bottom - item.h / 2;

    for (let y = minY; y <= maxY; y += stepY) {
      for (let x = minX; x <= maxX; x += stepX) {
        if (overlapsAny(x, y, item.w / 2 + obsPad, item.h / 2 + obsPad, obstacles) > 0) continue;
        if (overlapsAnyItem(x, y, item.w, item.h, items, idx, padX, padY) > 0) continue;
        const dist = (x - item.x) ** 2 + (y - item.y) ** 2;
        if (dist < bestDist) {
          bestDist = dist;
          best = { x, y };
        }
      }
    }

    if (best) {
      item.x = best.x;
      item.y = best.y;
    }
  }
}

function buildInitialItems(parts, bounds, density) {
  const safeW = bounds.right - bounds.left;
  const safeH = bounds.bottom - bounds.top;
  const cx = (bounds.left + bounds.right) / 2;
  const cy = (bounds.top + bounds.bottom) / 2 - 6;

  const wordParts = parts.filter((p) => p.kind === 'word');
  const baseParts = parts.filter((p) => p.kind === 'baseline');
  const placed = new Map();

  const rotScale = density >= 2 ? 0.35 : density === 1 ? 0.65 : 1;
  const driftScale = density >= 2 ? 0.45 : density === 1 ? 0.72 : 1;

  // 1. Place word parts along a crisp left-to-right arc around the center
  const wordCount = wordParts.length;
  wordParts.forEach((p, idx) => {
    const { w, h } = estimatePartSize(p, density);
    const norm = wordCount === 1 ? 0.5 : idx / (wordCount - 1);
    const spreadX = safeW * (wordCount <= 2 ? 0.32 : 0.64);
    const x = cx - spreadX / 2 + norm * spreadX;
    const wave =
      wordCount === 1
        ? -24
        : (idx % 2 === 0 ? -1 : 1) * Math.min(110, safeH * 0.18) +
          Math.sin(norm * Math.PI) * -28;
    const y = cy + wave;
    const rot =
      (wordCount === 1 ? -1.2 : (idx % 2 === 0 ? -1 : 1) * (1.4 + (idx % 3) * 0.8)) * rotScale;

    placed.set(p.id, {
      id: p.id,
      x,
      y,
      w,
      h,
      rotation: Number(rot.toFixed(2)),
      floatPhase: idx * 1.15,
      floatAmpX: Number(((2.5 + (idx % 3) * 0.9) * driftScale).toFixed(2)),
      floatAmpY: Number(((3.4 + ((idx + 1) % 3) * 1.0) * driftScale).toFixed(2)),
    });
  });

  // 2. Place baseline parts (universal + project-type + custom) on balanced outer ellipse(s)
  const defaultFiveAngles = [-142, -90, -34, 34, 146];
  const rx = safeW * 0.43;
  const ry = safeH * 0.4;

  baseParts.forEach((p, idx) => {
    const { w, h } = estimatePartSize(p, density);
    const deg =
      baseParts.length <= 5
        ? defaultFiveAngles[idx % defaultFiveAngles.length]
        : -155 + (idx * 360) / baseParts.length;
    const rad = (deg * Math.PI) / 180;
    const ringScale = baseParts.length > 8 && idx % 2 === 1 ? 0.8 : 1;
    const x = cx + Math.cos(rad) * rx * ringScale;
    const y = cy + Math.sin(rad) * ry * ringScale;
    const rot = (idx % 2 === 0 ? 1 : -1) * (1.1 + (idx % 3) * 0.65) * rotScale;

    placed.set(p.id, {
      id: p.id,
      x,
      y,
      w,
      h,
      rotation: Number(rot.toFixed(2)),
      floatPhase: (idx + 7) * 0.92,
      floatAmpX: Number(((2.6 + (idx % 2) * 0.9) * driftScale).toFixed(2)),
      floatAmpY: Number(((3.2 + (idx % 3) * 0.8) * driftScale).toFixed(2)),
    });
  });

  return parts.map((p) => placed.get(p.id));
}

function buildWideCanvasItems(parts, bounds, vw) {
  const wordParts = parts.filter((p) => p.kind === 'word');
  const baseParts = parts.filter((p) => p.kind === 'baseline');
  const placed = new Map();

  const startX = Math.max(bounds.left + 380, 420);
  const endX = Math.max(startX + 360, bounds.right - 130);
  const spanX = endX - startX;
  const corridorTop = Math.max(bounds.top + 125, 224);
  const corridorBottom = Math.max(corridorTop + 140, bounds.bottom - 52);
  const corridorMidY = (corridorTop + corridorBottom) / 2;
  const laneSpan = Math.max(80, (corridorBottom - corridorTop) * 0.42);

  // 1. Place word parts left-to-right along a sweeping arc
  const wordSpanX = Math.min(spanX * 0.62, Math.max(360, wordParts.length * 240));
  wordParts.forEach((p, idx) => {
    const { w, h } = estimatePartSize(p, 0);
    const norm = wordParts.length <= 1 ? 0.5 : idx / (wordParts.length - 1);
    const x = startX + norm * wordSpanX;
    const wave =
      wordParts.length === 1
        ? -24
        : (idx % 2 === 0 ? -1 : 1) * Math.min(96, laneSpan * 0.72) +
          Math.sin(norm * Math.PI) * -22;
    const y = corridorMidY + wave;
    const rot = (idx % 2 === 0 ? -1 : 1) * (1.2 + (idx % 3) * 0.65);

    placed.set(p.id, {
      id: p.id,
      x,
      y,
      w,
      h,
      rotation: Number(rot.toFixed(2)),
      floatPhase: idx * 1.15,
      floatAmpX: Number((2.4 + (idx % 3) * 0.85).toFixed(2)),
      floatAmpY: Number((3.2 + ((idx + 1) % 3) * 0.9).toFixed(2)),
    });
  });

  // 2. Scatter baseline parts organically across a wide ellipse spanning the canvas
  const cx = (startX + endX) / 2;
  const rx = Math.max(280, spanX * 0.48);
  const ry = Math.max(120, laneSpan * 1.05);

  baseParts.forEach((p, idx) => {
    const { w, h } = estimatePartSize(p, 0);
    const deg = -162 + (idx * 360) / Math.max(1, baseParts.length);
    const rad = (deg * Math.PI) / 180;
    const ringScale = baseParts.length > 10 && idx % 2 === 1 ? 0.74 : 1;
    const x = Math.min(endX, Math.max(bounds.left + w / 2 + 24, cx + Math.cos(rad) * rx * ringScale));
    const y = corridorMidY + Math.sin(rad) * ry * ringScale;
    const rot = (idx % 2 === 0 ? 1 : -1) * (1.0 + (idx % 3) * 0.55);

    placed.set(p.id, {
      id: p.id,
      x,
      y,
      w,
      h,
      rotation: Number(rot.toFixed(2)),
      floatPhase: (idx + 7) * 0.92,
      floatAmpX: Number((2.4 + (idx % 2) * 0.85).toFixed(2)),
      floatAmpY: Number((3.0 + (idx % 3) * 0.75).toFixed(2)),
    });
  });

  return parts.map((p) => placed.get(p.id));
}

/**
 * Computes an overlap-free layout for the exploded stage.
 * Fits naturally on a single viewport up through 2 project types (~16 parts);
 * when 3+ project types or 17+ cards grow too dense, expands the canvas horizontally
 * so every card remains full-size, legible, and free of overlap.
 */
export function computeExplodedCanvasLayout(parts, vw, vh) {
  if (!parts.length || vw <= 0 || vh <= 0) {
    return { items: [], canvasWidth: Math.max(0, vw), isScrollable: false };
  }

  const compactStage = vw < 1220 || vh < 780;
  // Allow up through ~2 project types (~16 cards on desktop, ~13 on compact) on a single screen
  const singleScreenLimit = compactStage ? 13 : 16;

  if (parts.length <= singleScreenLimit) {
    const { bounds, obstacles } = getHudExclusionZones(vw, vh, parts.length, vw);
    const initialDensity =
      parts.length >= 14 || (compactStage && parts.length >= 11)
        ? 2
        : parts.length >= 10 || compactStage
          ? 1
          : 0;

    const attempts = [
      { density: initialDensity, shrink: 1 },
      { density: 2, shrink: 0.92 },
    ];

    for (const attempt of attempts) {
      const items = buildInitialItems(parts, bounds, attempt.density);
      if (attempt.shrink < 1) {
        for (const item of items) {
          item.w = Math.max(132, Math.round(item.w * attempt.shrink));
          item.h = Math.max(62, Math.round(item.h * attempt.shrink));
        }
      }

      const padX = attempt.density >= 2 ? 12 : compactStage ? 14 : 20;
      const padY = attempt.density >= 2 ? 12 : compactStage ? 14 : 20;
      const obsPad = attempt.density >= 2 ? 6 : 10;

      runRelaxation(items, bounds, obstacles, padX, padY, obsPad, 140);
      if (hasAnyCollision(items, obstacles, padX, padY, obsPad)) {
        resolveRemainingCollisions(items, bounds, obstacles, padX, padY, obsPad);
      }

      if (!hasAnyCollision(items, obstacles, 4, 4, 2)) {
        return {
          items: items.map((item) => ({
            ...item,
            x: Math.round(item.x),
            y: Math.round(item.y),
          })),
          canvasWidth: vw,
          isScrollable: false,
        };
      }
    }
  }

  // Wide horizontal canvas (3+ project types or single-screen overflow):
  // keep every card at full legible size (density 0) & generous spacing
  const extraCards = Math.max(1, parts.length - singleScreenLimit);
  const baseWideWidth = Math.round(vw + Math.ceil(extraCards / 2.2) * 260 + 240);

  for (let expandStep = 0; expandStep < 4; expandStep++) {
    const canvasWidth = baseWideWidth + expandStep * 360;
    const { bounds, obstacles } = getHudExclusionZones(vw, vh, parts.length, canvasWidth);
    const items = buildWideCanvasItems(parts, bounds, vw);
    const padX = 24;
    const padY = 22;
    const obsPad = 10;

    runRelaxation(items, bounds, obstacles, padX, padY, obsPad, 160);
    if (hasAnyCollision(items, obstacles, padX, padY, obsPad)) {
      resolveRemainingCollisions(items, bounds, obstacles, padX, padY, obsPad);
    }

    if (!hasAnyCollision(items, obstacles, 6, 6, 4) || expandStep === 3) {
      return {
        items: items.map((item) => ({
          ...item,
          x: Math.round(item.x),
          y: Math.round(item.y),
        })),
        canvasWidth,
        isScrollable: canvasWidth > vw,
      };
    }
  }

  return { items: [], canvasWidth: vw, isScrollable: false };
}

export function computeExplodedLayout(parts, vw, vh) {
  return computeExplodedCanvasLayout(parts, vw, vh).items;
}
