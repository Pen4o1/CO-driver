import { boundingBox } from '@/core/geo';
import type { LatLng } from '@/core/types';

/** Street-level zoom so a chosen place can be checked against the map. */
export const SEARCH_PLACE_ZOOM = 15;

/**
 * Hits closer than this are one place. 0.0008° is about 90 m north–south,
 * which keeps a zero-area bounds fit from zooming all the way in.
 */
const SAME_PLACE_DEG = 0.0008;

const PAD_TOP = 96;
const PAD_SIDE = 28;
/** Map band that stays visible above the sheet. */
const VIEW_MIN = 120;

export type MapSearchHit = {
  id: string;
  point: LatLng;
  label: string;
  index: number;
};

export const EMPTY_SEARCH_HITS: MapSearchHit[] = [];

export type MapFocus = {
  nonce: number;
  point: LatLng;
};

export type SearchFrame =
  | { kind: 'point'; point: LatLng; zoom: number }
  | { kind: 'bounds'; bbox: [number, number, number, number] };

export function frameSearchHits(points: LatLng[]): SearchFrame | null {
  if (points.length === 0) return null;
  const bbox = boundingBox(points);
  const spanLng = bbox[2] - bbox[0];
  const spanLat = bbox[3] - bbox[1];
  if (
    points.length === 1 ||
    (spanLng < SAME_PLACE_DEG && spanLat < SAME_PLACE_DEG)
  ) {
    return { kind: 'point', point: points[0], zoom: SEARCH_PLACE_ZOOM };
  }
  return { kind: 'bounds', bbox };
}

export function searchCameraPadding(
  bottomInset: number | undefined,
  mapHeight: number,
): { top: number; right: number; bottom: number; left: number } {
  const wanted = (bottomInset ?? 160) + 16;
  const room =
    mapHeight > PAD_TOP + VIEW_MIN ? mapHeight - PAD_TOP - VIEW_MIN : wanted;
  return {
    top: PAD_TOP,
    right: PAD_SIDE,
    bottom: Math.min(wanted, Math.max(0, room)),
    left: PAD_SIDE,
  };
}
