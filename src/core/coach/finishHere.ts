import { haversineM } from '@/core/geo';
import type { GeoFix, LatLng } from '@/core/types';

/**
 * A stop within this distance of the saved finish is the same pin.
 * Typical phone GPS is 5–20 m, so 40 m ignores wobble without hiding
 * a finish that is actually on the wrong corner.
 */
export const SAME_FINISH_M = 40;

/** Last saved fix, which is where the drive ended. */
export function stoppedFinish(fixes: readonly GeoFix[]): LatLng | null {
  const last = fixes[fixes.length - 1];
  if (!last) return null;
  if (!Number.isFinite(last.lat) || !Number.isFinite(last.lng)) return null;
  return { lat: last.lat, lng: last.lng };
}

export function finishAlreadySet(end: LatLng | null, stopped: LatLng): boolean {
  if (!end) return false;
  return haversineM(end, stopped) <= SAME_FINISH_M;
}
