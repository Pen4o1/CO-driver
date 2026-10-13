import { projectOnPolyline } from '@/core/geo';
import type { GeoFix, RouteGeometry } from '@/core/types';

import { FINISH_WINDOW_M, RESUME_SNAP_M } from './constants';

/** Geometry edits shift length by more than a GPS wobble. */
const LENGTH_DRIFT_M = 50;

export type ResumeBlockReason =
  'no-route' | 'finished' | 'route-changed' | 'not-started';

/**
 * A stopped drive can continue when the same road is still there,
 * the car has not reached the finish, and some of the drive was saved.
 */
export function resumeBlockReason(input: {
  distanceM: number;
  durationS: number;
  /** Length of the route as stored now. Null when the route is gone. */
  routeLengthM: number | null;
  /** Length saved with the drive. Missing on older rows. */
  recordedLengthM?: number | null;
}): ResumeBlockReason | null {
  const length = input.routeLengthM;
  if (length == null || !Number.isFinite(length) || length <= 0) {
    return 'no-route';
  }
  const recorded = input.recordedLengthM;
  if (
    recorded != null &&
    Number.isFinite(recorded) &&
    recorded > 0 &&
    Math.abs(recorded - length) > LENGTH_DRIFT_M
  ) {
    return 'route-changed';
  }
  if (input.distanceM >= length - FINISH_WINDOW_M) return 'finished';
  if (input.distanceM < 1 && input.durationS < 1) return 'not-started';
  return null;
}

export function resumeUnavailableCopy(
  reason: ResumeBlockReason,
): string | null {
  if (reason === 'route-changed') {
    return 'This route was edited after you stopped, so the drive cannot be continued.';
  }
  if (reason === 'no-route') {
    return 'The route was deleted, so this drive cannot be continued.';
  }
  return null;
}

/** Furthest on-route point in the trace, never behind the saved distance. */
export function resumeDistanceM(
  savedDistanceM: number,
  fixes: readonly GeoFix[],
  geometry: RouteGeometry,
): number {
  let furthest = Math.max(0, savedDistanceM);
  if (geometry.coords.length < 2) {
    return Math.min(geometry.lengthM, furthest);
  }
  for (const fix of fixes) {
    const hit = projectOnPolyline(fix, geometry.coords);
    if (hit.crossTrackM > RESUME_SNAP_M) continue;
    furthest = Math.max(furthest, hit.distanceAlongM);
  }
  return Math.min(geometry.lengthM, furthest);
}
