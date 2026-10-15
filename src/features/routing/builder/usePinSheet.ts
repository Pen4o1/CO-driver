import { useCallback, useMemo, useRef, useState } from 'react';
import { Keyboard } from 'react-native';

import type { LatLng } from '@/core/types';
import type { PhotonHit } from '@/features/geocoding/photonSchema';
import { type MapFocus, type MapSearchHit } from '@/features/maps/searchFrame';

function hitKey(hit: { lat: number; lng: number; label: string }): string {
  return `${hit.lat.toFixed(5)}:${hit.lng.toFixed(5)}:${hit.label}`;
}

export function usePinSheet() {
  const [collapsed, setCollapsed] = useState(false);
  const [hits, setHits] = useState<PhotonHit[]>([]);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const pinLocked = useRef(false);

  const markers = useMemo<MapSearchHit[]>(
    () =>
      hits.map((hit, index) => ({
        id: `search-${index}-${hit.lat.toFixed(5)}-${hit.lng.toFixed(5)}`,
        point: { lat: hit.lat, lng: hit.lng },
        label: hit.title,
        index: index + 1,
      })),
    [hits],
  );

  const onSearchHits = useCallback((next: PhotonHit[]) => {
    if (pinLocked.current) return;
    if (next.length > 0) setFocus(null);
    setHits((current) => {
      const nextKey = next.map(hitKey).join('|');
      const prevKey = current.map(hitKey).join('|');
      if (nextKey === prevKey) return current;
      return next;
    });
  }, []);

  const onPlaced = useCallback((point: LatLng) => {
    pinLocked.current = true;
    Keyboard.dismiss();
    setHits([]);
    setFocus((current) => ({ nonce: (current?.nonce ?? 0) + 1, point }));
    setCollapsed(true);
  }, []);

  const onCollapsedChange = useCallback((next: boolean) => {
    if (!next) pinLocked.current = false;
    setCollapsed(next);
    if (next) Keyboard.dismiss();
  }, []);

  const leave = useCallback(() => {
    pinLocked.current = false;
    setCollapsed(false);
    setHits([]);
    setFocus(null);
  }, []);

  return {
    collapsed,
    markers,
    focus,
    onSearchHits,
    onPlaced,
    onCollapsedChange,
    leave,
  };
}
