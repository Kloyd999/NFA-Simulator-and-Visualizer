/**
 * Pure geometry helpers for transition edge routing:
 * - Automatic quadratic Bézier obstacle avoidance around intermediate states
 * - Manual chord-frame control-point bending (stays anchored as nodes move)
 */

const SAMPLE_STEPS = 16;
const DEFAULT_CLEARANCE_PADDING = 18;
const MAX_AUTO_OFFSET = 520;
const AUTO_OFFSET_STEP = 20;

export function getQuadPoint(x0, y0, cx, cy, x1, y1, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
    y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
  };
}

function minClearanceForCurve(sx, sy, mx, my, tx, ty, obstacles, padding) {
  if (!obstacles || obstacles.length === 0) return Infinity;
  let minMargin = Infinity;
  for (let i = 1; i < SAMPLE_STEPS; i++) {
    const t = i / SAMPLE_STEPS;
    const pt = getQuadPoint(sx, sy, mx, my, tx, ty, t);
    for (const obs of obstacles) {
      const dist = Math.hypot(pt.x - obs.x, pt.y - obs.y);
      const margin = dist - (obs.radius + padding);
      if (margin < minMargin) {
        minMargin = margin;
      }
    }
  }
  return minMargin;
}

/**
 * Computes a signed perpendicular offset for the quadratic control point so that
 * the curve avoids any intermediate state circles.
 */
export function computeAutoCurveOffset({
  sx,
  sy,
  tx,
  ty,
  sourceId,
  targetId,
  obstacles = [],
  hasBidirectional = false,
  padding = DEFAULT_CLEARANCE_PADDING,
}) {
  const dx = tx - sx;
  const dy = ty - sy;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;

  const baseOffset = hasBidirectional ? 32 : 0;
  const relevant = obstacles.filter(
    (obs) => obs.id !== sourceId && obs.id !== targetId
  );

  if (relevant.length === 0) {
    return baseOffset;
  }

  const baseMx = (sx + tx) / 2 + nx * baseOffset;
  const baseMy = (sy + ty) / 2 + ny * baseOffset;
  const baseMargin = minClearanceForCurve(
    sx,
    sy,
    baseMx,
    baseMy,
    tx,
    ty,
    relevant,
    padding
  );

  if (baseMargin >= 0) {
    return baseOffset;
  }

  // For horizontal left-to-right arrows, (nx, ny) = (0, 1) points down.
  // Prefer curving above the obstacle first; for bidirectional edges keep baseOffset's side.
  const primarySign = hasBidirectional
    ? baseOffset >= 0
      ? 1
      : -1
    : ny > 0.01
    ? -1
    : 1;
  const secondarySign = -primarySign;

  let bestOffset = baseOffset;
  let bestMargin = baseMargin;

  for (let mag = 80; mag <= MAX_AUTO_OFFSET; mag += AUTO_OFFSET_STEP) {
    for (const sign of [primarySign, secondarySign]) {
      const candidate = sign * mag;
      const mx = (sx + tx) / 2 + nx * candidate;
      const my = (sy + ty) / 2 + ny * candidate;
      const margin = minClearanceForCurve(
        sx,
        sy,
        mx,
        my,
        tx,
        ty,
        relevant,
        padding
      );
      if (margin >= 0) {
        return candidate;
      }
      if (margin > bestMargin) {
        bestMargin = margin;
        bestOffset = candidate;
      }
    }
  }

  return bestOffset;
}

/**
 * Computes the quadratic Bézier SVG path and midpoint coordinates for a non-self-loop edge.
 * If `customBend` ({ u, v }) is provided, it positions the control point in the chord frame
 * (u along source->target, v along the unit normal) so the bend moves naturally with nodes.
 */
export function computeEdgeGeometry({
  sx,
  sy,
  tx,
  ty,
  sourceRadius,
  targetRadius,
  autoOffset = 0,
  customBend = null,
}) {
  const dx = tx - sx;
  const dy = ty - sy;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const nx = -dy / dist;
  const ny = dx / dist;

  const chordMidX = (sx + tx) / 2;
  const chordMidY = (sy + ty) / 2;

  const mx = customBend
    ? chordMidX + ux * customBend.u + nx * customBend.v
    : chordMidX + nx * autoOffset;
  const my = customBend
    ? chordMidY + uy * customBend.u + ny * customBend.v
    : chordMidY + ny * autoOffset;

  const sDx = mx - sx;
  const sDy = my - sy;
  const sLen = Math.hypot(sDx, sDy) || 1;
  const startX = sx + (sDx / sLen) * sourceRadius;
  const startY = sy + (sDy / sLen) * sourceRadius;

  const tDx = tx - mx;
  const tDy = ty - my;
  const tLen = Math.hypot(tDx, tDy) || 1;
  const endX = tx - (tDx / tLen) * targetRadius;
  const endY = ty - (tDy / tLen) * targetRadius;

  const edgePath = `M ${startX} ${startY} Q ${mx} ${my} ${endX} ${endY}`;
  const midCurveX = 0.25 * startX + 0.5 * mx + 0.25 * endX;
  const midCurveY = 0.25 * startY + 0.5 * my + 0.25 * endY;

  return {
    startX,
    startY,
    mx,
    my,
    endX,
    endY,
    midCurveX,
    midCurveY,
    edgePath,
  };
}

/**
 * Converts a dragged curve-midpoint position (px, py) into a chord-frame control-point offset { u, v }.
 * Uses B(0.5) = 0.5 * chordMid + 0.5 * control => control = 2 * P - chordMid.
 */
export function screenPointToChordBend({ sx, sy, tx, ty, px, py }) {
  const dx = tx - sx;
  const dy = ty - sy;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const nx = -dy / dist;
  const ny = dx / dist;

  const chordMidX = (sx + tx) / 2;
  const chordMidY = (sy + ty) / 2;

  const relX = 2 * (px - chordMidX);
  const relY = 2 * (py - chordMidY);

  return {
    u: relX * ux + relY * uy,
    v: relX * nx + relY * ny,
  };
}
