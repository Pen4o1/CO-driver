import {
  CREST_MERGE_M,
  CREST_RELIEF_M,
  CREST_SIDE_M,
  DESCENT_DROP_M,
  DESCENT_GAP_M,
  DESCENT_MIN_M,
  DESCENT_SLOPE,
  HILL_SMOOTH_M,
} from './constants';
import type { HillFeature } from './types';

function smoothByArc(
  values: Float64Array,
  cumulative: Float64Array,
  windowM: number,
): Float64Array {
  const n = values.length;
  const out = new Float64Array(n);
  const half = windowM / 2;
  let left = 0;
  let right = 0;
  let sum = 0;
  for (let i = 0; i < n; i += 1) {
    const lo = cumulative[i] - half;
    const hi = cumulative[i] + half;
    while (left < right && cumulative[left] < lo) {
      sum -= values[left];
      left += 1;
    }
    while (right < n && cumulative[right] <= hi) {
      sum += values[right];
      right += 1;
    }
    const count = right - left;
    out[i] = count > 0 ? sum / count : values[i];
  }
  return out;
}

function retreat(
  cumulative: Float64Array,
  from: number,
  distanceM: number,
): number {
  const target = cumulative[from] - distanceM;
  let i = from;
  while (i > 0 && cumulative[i] > target) {
    i -= 1;
  }
  return i;
}

function advance(
  cumulative: Float64Array,
  from: number,
  distanceM: number,
): number {
  const target = cumulative[from] + distanceM;
  let i = from;
  const last = cumulative.length - 1;
  while (i < last && cumulative[i] < target) {
    i += 1;
  }
  return i;
}

function findCrests(
  heightM: Float64Array,
  cumulative: Float64Array,
): HillFeature[] {
  const peaks: HillFeature[] = [];
  const minShoulderM = CREST_SIDE_M * 0.8;
  for (let i = 1; i < heightM.length - 1; i += 1) {
    if (!(heightM[i] >= heightM[i - 1] && heightM[i] > heightM[i + 1])) {
      continue;
    }
    const back = retreat(cumulative, i, CREST_SIDE_M);
    const fwd = advance(cumulative, i, CREST_SIDE_M);
    const backM = cumulative[i] - cumulative[back];
    const fwdM = cumulative[fwd] - cumulative[i];
    if (backM < minShoulderM || fwdM < minShoulderM) {
      continue;
    }
    const riseM = heightM[i] - heightM[back];
    const dropM = heightM[i] - heightM[fwd];
    if (riseM < CREST_RELIEF_M || dropM < CREST_RELIEF_M) {
      continue;
    }
    peaks.push({
      kind: 'crest',
      entryDistance: cumulative[back],
      exitDistance: cumulative[fwd],
      atDistance: cumulative[i],
      reliefM: Math.min(riseM, dropM),
    });
  }
  const merged: HillFeature[] = [];
  for (const peak of peaks) {
    const prev = merged[merged.length - 1];
    if (prev && peak.atDistance - prev.atDistance < CREST_MERGE_M) {
      if (peak.reliefM > prev.reliefM) {
        merged[merged.length - 1] = peak;
      }
      continue;
    }
    merged.push(peak);
  }
  return merged;
}

function findDescents(
  heightM: Float64Array,
  cumulative: Float64Array,
): HillFeature[] {
  const grade = new Float64Array(heightM.length);
  for (let i = 0; i < heightM.length; i += 1) {
    const lo = Math.max(0, i - 1);
    const hi = Math.min(heightM.length - 1, i + 1);
    const ds = cumulative[hi] - cumulative[lo];
    grade[i] = ds > 1e-3 ? (heightM[hi] - heightM[lo]) / ds : 0;
  }

  const out: HillFeature[] = [];
  let start = -1;
  let gapAt = -1;

  const close = (end: number) => {
    if (start < 0 || end <= start) {
      start = -1;
      gapAt = -1;
      return;
    }
    const lengthM = cumulative[end] - cumulative[start];
    const dropM = heightM[start] - heightM[end];
    if (lengthM >= DESCENT_MIN_M && dropM >= DESCENT_DROP_M) {
      out.push({
        kind: 'descent',
        entryDistance: cumulative[start],
        exitDistance: cumulative[end],
        atDistance: (cumulative[start] + cumulative[end]) / 2,
        reliefM: dropM,
      });
    }
    start = -1;
    gapAt = -1;
  };

  for (let i = 0; i < grade.length; i += 1) {
    if (grade[i] <= DESCENT_SLOPE) {
      if (start < 0) {
        start = i;
      }
      gapAt = -1;
      continue;
    }
    if (start < 0) {
      continue;
    }
    if (gapAt < 0) {
      gapAt = i;
    }
    if (cumulative[i] - cumulative[gapAt] > DESCENT_GAP_M) {
      close(gapAt);
    }
  }
  if (start >= 0) {
    close(gapAt >= 0 ? gapAt : grade.length - 1);
  }
  return out;
}

/** Smoothed crests and sustained descents along one centreline. */
export function scanHills(
  elevationM: Float64Array,
  cumulative: Float64Array,
): HillFeature[] {
  const heightM = smoothByArc(elevationM, cumulative, HILL_SMOOTH_M);
  return [
    ...findCrests(heightM, cumulative),
    ...findDescents(heightM, cumulative),
  ];
}
