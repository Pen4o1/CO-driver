import { useEffect, type RefObject } from 'react';
import type { CameraRef } from '@maplibre/maplibre-react-native';

import type { LatLng } from '@/core/types';

import { toLngLat } from './coords';
import {
  frameSearchHits,
  SEARCH_PLACE_ZOOM,
  searchCameraPadding,
  type MapFocus,
  type MapSearchHit,
} from './searchFrame';

type Args = {
  cameraRef: RefObject<CameraRef | null>;
  mapReady: boolean;
  hits: MapSearchHit[];
  focus: MapFocus | null;
  bottomInset?: number;
  mapHeight: number;
};

export function useMapSearchFrame({
  cameraRef,
  mapReady,
  hits,
  focus,
  bottomInset,
  mapHeight,
}: Args): void {
  const focusNonce = focus?.nonce ?? 0;
  const focusLat = focus?.point.lat;
  const focusLng = focus?.point.lng;

  useEffect(() => {
    if (!mapReady || mapHeight <= 0) return;
    const camera = cameraRef.current;
    if (!camera) return;
    const padding = searchCameraPadding(bottomInset, mapHeight);
    const chosen: LatLng | null =
      focusNonce > 0 && focusLat != null && focusLng != null
        ? { lat: focusLat, lng: focusLng }
        : null;
    try {
      if (chosen) {
        camera.easeTo({
          center: toLngLat(chosen),
          zoom: SEARCH_PLACE_ZOOM,
          duration: 650,
          easing: 'ease',
          padding,
        });
        return;
      }
      const frame = frameSearchHits(hits.map((hit) => hit.point));
      if (!frame) return;
      if (frame.kind === 'point') {
        camera.easeTo({
          center: toLngLat(frame.point),
          zoom: frame.zoom,
          duration: 650,
          easing: 'ease',
          padding,
        });
        return;
      }
      camera.fitBounds(frame.bbox, {
        padding,
        duration: 650,
        easing: 'ease',
      });
    } catch {
      // The style can drop the camera between ready and this call.
    }
  }, [
    bottomInset,
    cameraRef,
    focusLat,
    focusLng,
    focusNonce,
    hits,
    mapHeight,
    mapReady,
  ]);
}
