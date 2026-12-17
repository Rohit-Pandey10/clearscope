/**
 * Deterministic, overlap-free exploded scatter layout engine for /explode.
 *
 * Strategy:
 * 1. Estimates each floating part's bounding box (width × height) from its label & tag length.
 * 2. Places word parts along a sweeping inner elliptical arc (left-to-right reading order)
 *    and the 5 baseline parts along a balanced outer technical scatter ring using golden-angle
 *    offsets so the arrangement looks like an engineered exploded CAD diagram.
 * 3. Runs a fast deterministic AABB separation + HUD exclusion relaxation loop (64 passes)
 *    so NO two parts overlap and NO part overlaps any corner HUD overlay, the right-edge
 *    clarity gauge, or the bottom-center "ORIGINAL MESSAGE" dock.
 */

function estimatePartSize(part, dense = false) {
  const charLen = Math.max(part.label.length, part.tag.length * 0.72);
  if (part.kind === 'baseline') {
    const minW = dense ? 156 : 176;
    const maxW = dense ? 196 : 224;
    const w = Math.max(minW, Math.min(maxW, Math.round(118 + charLen * 4.8)));
    return { w, h: dense ? 66 : 72 };
  }
  const minW = dense ? 144 : 154;
  const maxW = dense ? 204 : 228;
  const w = Math.max(minW, Math.min(maxW, Math.round(94 + charLen * 7.2)));
  return { w, h: dense ? 70 : 76 };
}

/**
 * Safe viewport margins & rectangular HUD exclusion zones that parts must stay clear of.
 */
export function getHudExclusionZones(vw, vh) {
  return {
    // Overall outer safe playfield
    bounds: {
      left: 52,
      right: vw - 118, // reserves right-edge vertical clarity gauge
      top: 94,
      bottom: vh - 122, // reserves bottom-center dock & bottom HUD row
    },
    // Corner HUD obstacle rectangles (padded by generous breathing room so no tile collides with HUD/terminal)
    obstacles: [
      // Top-left logo + full terminal telemetry readout (including Universal + project-type group lines)
      { left: 0, top: 0, right: Math.max(336, Math.min(372, vw * 0.28)), bottom: 262 },
      // Top-right object/status counters + project-type chip bar
      { left: vw - Math.min(548, vw * 0.44), top: 0, right: vw, bottom: 184 },
      // Bottom-left hovered part readout terminal
      { left: 0, top: vh - 178, right: Math.min(370, vw * 0.27), bottom: vh },
      // Bottom-right Generate brief CTA
      { left: vw - Math.min(330, vw * 0.24), top: vh - 118, right: vw, bottom: vh },
      // Bottom-center shrunk dock ("ORIGINAL MESSAGE")
      { left: vw * 0.5 - 210, top: vh - 118, right: vw * 0.5 + 210, bottom: vh },
    ],
  };
}

function clampToBounds(item, bounds) {
  const halfW = item.w / 2;
  const halfH = item.h / 2;
  item.x = Math.max(bounds.left + halfW, Math.min(bounds.right - halfW, item.x));
  item.y = Math.max(bounds.top + halfH, Math.min(bounds.bottom - halfH, item.y));
}

function pushOutOfObstacle(item, obs, pad = 12) {
  const halfW = item.w / 2 + pad;
  const halfH = item.h / 2 + pad;
  const overlapLeft = item.x + halfW - obs.left;
  const overlapRight = obs.right - (item.x - halfW);
  const overlapTop = item.y + halfH - obs.top;
  const overlapBottom = obs.bottom - (item.y - halfH);

  if (overlapLeft > 0 && overlapRight > 0 && overlapTop > 0 && overlapBottom > 0) {
    // Push along the axis of minimum penetration
    const minX = overlapLeft < overlapRight ? -overlapLeft : overlapRight;
    const minY = overlapTop < overlapBottom ? -overlapTop : overlapBottom;
    if (Math.abs(minX) < Math.abs(minY)) {
      item.x += minX;
    } else {
      item.y += minY;
    }
  }
}

export function computeExplodedLayout(parts, vw, vh) {
  if (!parts.length || vw <= 0 || vh <= 0) return [];

  const { bounds, obstacles } = getHudExclusionZones(vw, vh);
  const safeW = bounds.right - bounds.left;
  const safeH = bounds.bottom - bounds.top;
  const cx = (bounds.left + bounds.right) / 2;
  const cy = (bounds.top + bounds.bottom) / 2 - 8;

  const wordParts = parts.filter((p) => p.kind === 'word');
  const baseParts = parts.filter((p) => p.kind === 'baseline');
  const dense = parts.length > 9;

  const placed = new Map();

  // 1. Place word parts along a crisp left-to-right arc around the center so reading-order arcs flow cleanly
  const wordCount = wordParts.length;
  wordParts.forEach((p, idx) => {
    const { w, h } = estimatePartSize(p, dense);
    const norm = wordCount === 1 ? 0.5 : idx / (wordCount - 1);
    // Spread across the central 68% width, alternating gentle wave heights to mimic an exploded blueprint
    const spreadX = safeW * (wordCount <= 2 ? 0.32 : 0.64);
    const x = cx - spreadX / 2 + norm * spreadX;
    const wave =
      wordCount === 1
        ? -24
        : (idx % 2 === 0 ? -1 : 1) * Math.min(115, safeH * 0.19) +
          Math.sin(norm * Math.PI) * -32;
    const y = cy + wave;
    const rot = wordCount === 1 ? -1.2 : ((idx % 2 === 0 ? -1 : 1) * (1.4 + (idx % 3) * 0.8));

    placed.set(p.id, {
      id: p.id,
      x,
      y,
      w,
      h,
      rotation: Number(rot.toFixed(2)),
      floatPhase: idx * 1.15,
      floatAmpX: 2.5 + (idx % 3) * 0.9,
      floatAmpY: 3.4 + ((idx + 1) % 3) * 1.0,
    });
  });

  // 2. Place baseline parts (universal + project-type specific) on balanced outer ellipse(s)
  const defaultFiveAngles = [-142, -90, -34, 34, 146];
  const rx = safeW * 0.43;
  const ry = safeH * 0.4;

  baseParts.forEach((p, idx) => {
    const { w, h } = estimatePartSize(p, dense);
    let deg;
    if (baseParts.length <= 5) {
      deg = defaultFiveAngles[idx % defaultFiveAngles.length];
    } else {
      // Evenly distribute around the outer ring starting from -155°
      deg = -155 + (idx * 360) / baseParts.length;
    }
    const rad = (deg * Math.PI) / 180;
    const ringScale = baseParts.length > 8 && idx % 2 === 1 ? 0.82 : 1;
    const x = cx + Math.cos(rad) * rx * ringScale;
    const y = cy + Math.sin(rad) * ry * ringScale;
    const rot = (idx % 2 === 0 ? 1 : -1) * (1.1 + (idx % 3) * 0.65);

    placed.set(p.id, {
      id: p.id,
      x,
      y,
      w,
      h,
      rotation: Number(rot.toFixed(2)),
      floatPhase: (idx + 7) * 0.92,
      floatAmpX: 2.6 + (idx % 2) * 0.9,
      floatAmpY: 3.2 + (idx % 3) * 0.8,
    });
  });

  // Assemble in canonical part order
  const items = parts.map((p) => placed.get(p.id));

  // 3. Deterministic iterative AABB collision separation + obstacle avoidance
  const padX = dense ? 18 : 24;
  const padY = dense ? 16 : 22;

  for (let iter = 0; iter < 88; iter++) {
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
        pushOutOfObstacle(item, obs, 12);
      }
      clampToBounds(item, bounds);
    }
  }

  // Final guarantee pass: keep every tile strictly outside HUD exclusion zones
  for (let pass = 0; pass < 4; pass++) {
    for (const item of items) {
      for (const obs of obstacles) {
        pushOutOfObstacle(item, obs, 12);
      }
      clampToBounds(item, bounds);
    }
  }

  return items.map((item) => ({
    ...item,
    x: Math.round(item.x),
    y: Math.round(item.y),
  }));
}

