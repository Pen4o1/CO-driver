import { CREST_LEAD_M } from './constants';
import { scanHills } from './hillScan';
import type { Centreline, DetectedCorner, HillFeature } from './types';

/**
 * Hills on the same 5 m centreline as corners.
 *
 * Assumptions:
 * 1. Elevation is interpolated onto centreline samples, then smoothed over
 *    30 m. The 100 m ascent window is too wide to keep a crest.
 * 2. A crest is a local high point that rises and falls at least 3 m in the
 *    40 m on each side. That is a blind top, not a gentle roller.
 * 3. A sustained descent stays at or steeper than −5% for at least 80 m,
 *    drops at least 5 m, and may include a 25 m flatter gap.
 * 4. A crest belongs to the corner that contains its high point, or to the
 *    next corner when the high point is in the 60 m before entry.
 * 5. A descent belongs to every corner whose apex lies inside it.
 * 6. No elevation, or a non-finite profile, attaches nothing.
 */

/** Crests and sustained descents. Empty when the centreline has no elevation. */
export function detectHills(line: Centreline): HillFeature[] {
  const raw = line.elevationM;
  if (raw === null || raw.length !== line.coords.length || raw.length < 3) {
    return [];
  }
  return scanHills(raw, line.cumulative);
}

function crestOwner(
  crest: HillFeature,
  corners: DetectedCorner[],
): DetectedCorner | null {
  let contained: DetectedCorner | null = null;
  let containedGap = Number.POSITIVE_INFINITY;
  let ahead: DetectedCorner | null = null;
  let aheadGap = CREST_LEAD_M;
  for (const corner of corners) {
    const at = crest.atDistance;
    if (at >= corner.entryDistance && at <= corner.exitDistance) {
      const gap = Math.abs(corner.apexDistance - at);
      if (gap < containedGap) {
        contained = corner;
        containedGap = gap;
      }
      continue;
    }
    const lead = corner.entryDistance - at;
    if (lead >= 0 && lead <= aheadGap) {
      ahead = corner;
      aheadGap = lead;
    }
  }
  return contained ?? ahead;
}

/** Copy corners with `overCrest` / `downhill` set from the centreline profile. */
export function attachHills(
  line: Centreline,
  corners: DetectedCorner[],
): DetectedCorner[] {
  const hills = detectHills(line);
  const owned = new Set<DetectedCorner>();
  const descents: HillFeature[] = [];
  for (const hill of hills) {
    if (hill.kind === 'crest') {
      const owner = crestOwner(hill, corners);
      if (owner) {
        owned.add(owner);
      }
    } else {
      descents.push(hill);
    }
  }
  return corners.map((corner) => ({
    ...corner,
    overCrest: owned.has(corner),
    downhill: descents.some(
      (descent) =>
        corner.apexDistance >= descent.entryDistance &&
        corner.apexDistance <= descent.exitDistance,
    ),
  }));
}
