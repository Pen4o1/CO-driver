import {
  Camera,
  Map,
  RasterDEMSource,
  type CameraRef,
  type MapRef,
  type PressEvent,
} from '@maplibre/maplibre-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  InteractionManager,
  StyleSheet,
  View,
  type NativeSyntheticEvent,
} from 'react-native';

import {
  DEFAULT_MAP_CENTER,
  OPENFREEMAP_STYLE_URL,
  TERRARIUM_TILE_URL,
} from '@/core/config';
import type { SpeedSegment } from '@/core/coach';
import { boundingBox } from '@/core/geo';
import { gradeHeatSegments, type GradeSegment } from '@/core/scoring';
import type { LatLng, RouteGeometry } from '@/core/types';

import { fromLngLat, toLngLat } from './coords';
import { DraggablePin } from './DraggablePin';
import { GradeHeatLine } from './GradeHeatLine';
import { RouteLine } from './RouteLine';
import { SearchHits } from './SearchHits';
import { SpeedHeatLine, SpeedMarkers, type SpeedMapMarker } from './SpeedTrace';
import {
  EMPTY_SEARCH_HITS,
  type MapFocus,
  type MapSearchHit,
} from './searchFrame';
import { useMapSearchFrame } from './useMapSearchFrame';

export type SpeedTraceOverlay = {
  segments: SpeedSegment[];
  markers: SpeedMapMarker[];
};

type Props = {
  start: LatLng | null;
  end: LatLng | null;
  geometry: RouteGeometry | null;
  heat?: boolean;
  /** Driven GPS trace, coloured by speed, for a completed drive. */
  speedTrace?: SpeedTraceOverlay | null;
  interactivePins?: boolean;
  /** Height of a bottom overlay. Keeps the route and map credits above it. */
  bottomInset?: number;
  /**
   * TextureView composites inside scroll views and overlays. SurfaceView does
   * not, and the first open of those screens stays blank.
   */
  androidView?: 'surface' | 'texture';
  onStartChange?: (next: LatLng) => void;
  onEndChange?: (next: LatLng) => void;
  onMapPress?: (point: LatLng) => void;
  searchHits?: MapSearchHit[];
  focus?: MapFocus | null;
};

export function RouteMap({
  start,
  end,
  geometry,
  heat = false,
  speedTrace = null,
  interactivePins = true,
  bottomInset,
  androidView = 'surface',
  onStartChange,
  onEndChange,
  onMapPress,
  searchHits = EMPTY_SEARCH_HITS,
  focus = null,
}: Props) {
  const cameraRef = useRef<CameraRef>(null);
  const mapRef = useRef<MapRef>(null);
  const styleLoaded = useRef(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapHeight, setMapHeight] = useState(0);
  const framed = useRef(false);
  const retryFrame = useRef(0);
  const showSpeed = (speedTrace?.segments.length ?? 0) > 0;
  const [heatFor, setHeatFor] = useState<{
    geometry: RouteGeometry;
    segments: GradeSegment[];
  } | null>(null);
  const segments =
    heat && !showSpeed && geometry && heatFor?.geometry === geometry
      ? heatFor.segments
      : [];

  useEffect(() => {
    if (!heat || showSpeed || !geometry) return;
    let cancelled = false;
    const task = InteractionManager.runAfterInteractions(() => {
      if (cancelled) return;
      setHeatFor({ geometry, segments: gradeHeatSegments(geometry) });
    });
    return () => {
      cancelled = true;
      task.cancel();
    };
  }, [heat, showSpeed, geometry]);

  const fitRoute = useCallback(() => {
    const camera = cameraRef.current;
    if (!camera) return false;
    const traceCoords =
      speedTrace?.segments.flatMap((segment) => segment.coords) ?? [];
    const bbox =
      traceCoords.length >= 2 ? boundingBox(traceCoords) : geometry?.bbox;
    if (!bbox) return true;
    const bottom = bottomInset == null ? 300 : bottomInset + 16;
    const top = showSpeed ? 72 : 88;
    try {
      camera.fitBounds(bbox, {
        padding: { top, right: 40, bottom, left: 40 },
        duration: framed.current ? 600 : 0,
        easing: 'ease',
      });
      framed.current = true;
      return true;
    } catch {
      return false;
    }
  }, [bottomInset, geometry, showSpeed, speedTrace]);

  // fitBounds before the style loads is ignored. A mount-time effect therefore
  // leaves the first open on the default zoom; the next open works only
  // because the style is already cached and a later update lands in time.
  const onMapReady = useCallback(() => {
    styleLoaded.current = true;
    setMapReady(true);
    if (fitRoute()) return;
    let attempts = 0;
    const retry = () => {
      if (fitRoute()) return;
      attempts += 1;
      if (attempts < 8) retryFrame.current = requestAnimationFrame(retry);
    };
    retryFrame.current = requestAnimationFrame(retry);
  }, [fitRoute]);

  useEffect(() => {
    if (!styleLoaded.current) return;
    fitRoute();
  }, [fitRoute]);

  useEffect(() => {
    return () => cancelAnimationFrame(retryFrame.current);
  }, []);

  useMapSearchFrame({
    cameraRef,
    mapReady,
    hits: searchHits,
    focus,
    bottomInset,
    mapHeight,
  });

  const handlePress = (event: NativeSyntheticEvent<PressEvent>) => {
    if (onMapPress) onMapPress(fromLngLat(event.nativeEvent.lngLat));
  };

  return (
    <View
      style={styles.fill}
      onLayout={(event) => {
        const next = Math.round(event.nativeEvent.layout.height);
        setMapHeight((prev) => (prev === next ? prev : next));
      }}
    >
      <Map
        ref={mapRef}
        androidView={androidView}
        mapStyle={OPENFREEMAP_STYLE_URL}
        style={StyleSheet.absoluteFill}
        onDidFinishLoadingMap={onMapReady}
        compass
        compassPosition={{ top: 48, right: 8 }}
        attributionPosition={
          bottomInset == null
            ? { bottom: 8, right: 8 }
            : { bottom: bottomInset + 8, right: 8 }
        }
        logoPosition={
          bottomInset == null ? undefined : { bottom: bottomInset + 8, left: 8 }
        }
        onPress={handlePress}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{
            center: toLngLat(start ?? DEFAULT_MAP_CENTER),
            zoom: 12,
          }}
        />
        <RasterDEMSource
          id="aws-terrarium"
          tiles={[TERRARIUM_TILE_URL]}
          tileSize={256}
          maxzoom={15}
          encoding="terrarium"
        />
        {showSpeed && speedTrace ? (
          <SpeedHeatLine segments={speedTrace.segments} />
        ) : segments.length > 0 ? (
          <GradeHeatLine segments={segments} />
        ) : geometry ? (
          <RouteLine coords={geometry.coords} />
        ) : null}
        {speedTrace && speedTrace.markers.length > 0 ? (
          <SpeedMarkers markers={speedTrace.markers} />
        ) : null}
        <SearchHits hits={searchHits} />
        {start ? (
          <DraggablePin
            id="start-pin"
            kind="start"
            coordinate={start}
            draggable={interactivePins}
            onChange={onStartChange ?? (() => undefined)}
          />
        ) : null}
        {end ? (
          <DraggablePin
            id="end-pin"
            kind="end"
            coordinate={end}
            draggable={interactivePins}
            onChange={onEndChange ?? (() => undefined)}
          />
        ) : null}
      </Map>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
