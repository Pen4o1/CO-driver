import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  isBlankDriveStats,
  resumeBlockReason,
  resumeDistanceM,
  resumeUnavailableCopy,
  statsFromTrace,
  type DriveStats,
} from '@/core/coach';
import { formatDistanceKm } from '@/core/units';
import { derivePaceNotes } from '@/core/pacenotes';
import type { GeoFix, LatLng, RouteGeometry, RouteStyle } from '@/core/types';
import { DriveMapView } from '@/features/coach/DriveMapView';
import { DriveSummaryCard } from '@/features/coach/DriveSummaryCard';
import { SetFinishHere } from '@/features/coach/SetFinishHere';
import {
  finishDrive,
  getDrive,
  getRoute,
  listDriveFixes,
} from '@/features/storage';
import { useSettings } from '@/state/settings';
import { Button } from '@/ui/Button';
import { NavRow } from '@/ui/navigation';
import { colors, space, type } from '@/ui/theme';

const EMPTY: DriveStats = {
  distanceM: 0,
  durationS: 0,
  movingTimeS: 0,
  cornersByGrade: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
  hairpinsHit: 0,
  avgSpeedMps: 0,
};

export default function DriveSummaryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const units = useSettings((s) => s.unitSystem);
  const { id, driveId } = useLocalSearchParams<{
    id: string;
    driveId?: string;
  }>();
  const [geometry, setGeometry] = useState<RouteGeometry | null>(null);
  const [stats, setStats] = useState<DriveStats>(EMPTY);
  const [fixes, setFixes] = useState<GeoFix[]>([]);
  const [saved, setSaved] = useState<{
    distanceM: number;
    durationS: number;
    recordedLengthM: number | null;
  } | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [pins, setPins] = useState<{
    profileId: RouteStyle;
    start: LatLng;
    end: LatLng;
  } | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    void (async () => {
      const route = await getRoute(id);
      if (!cancelled && route) {
        const coords = route.candidate.geometry.coords;
        const start = coords[0];
        const end = coords[coords.length - 1];
        setGeometry(route.candidate.geometry);
        if (start && end) {
          setPins({
            profileId: route.candidate.profileId,
            start,
            end,
          });
        }
      }
      if (driveId) {
        const [drive, trace] = await Promise.all([
          getDrive(driveId),
          listDriveFixes(driveId),
        ]);
        if (cancelled) return;
        let stats = drive?.stats ?? null;
        if (isBlankDriveStats(stats) && trace.length >= 2) {
          const notes = route
            ? derivePaceNotes(route.candidate.geometry, route.candidate.steps)
            : [];
          const repaired = statsFromTrace(trace, {
            geometry: route?.candidate.geometry ?? null,
            notes,
            routeLengthM: route?.candidate.geometry.lengthM ?? null,
          });
          if (repaired) {
            stats = repaired;
            await finishDrive({
              id: driveId,
              endedAt: trace[trace.length - 1]?.timestampMs ?? Date.now(),
              stats: repaired,
            });
          }
        }
        if (cancelled) return;
        if (stats) setStats(stats);
        if (drive) {
          setSaved({
            distanceM: stats?.distanceM ?? drive.distanceM,
            durationS: stats?.durationS ?? drive.durationS,
            recordedLengthM:
              stats?.routeLengthM ?? drive.stats?.routeLengthM ?? null,
          });
        }
        setFixes(trace);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, driveId]);

  const routeId = typeof id === 'string' ? id : '';
  const savedDriveId = typeof driveId === 'string' ? driveId : '';
  const routeLengthM = geometry?.lengthM ?? null;
  const distanceM =
    saved && geometry
      ? resumeDistanceM(saved.distanceM, fixes, geometry)
      : (saved?.distanceM ?? 0);
  const block = saved
    ? resumeBlockReason({
        distanceM,
        durationS: saved.durationS,
        routeLengthM,
        recordedLengthM: saved.recordedLengthM,
      })
    : null;
  const canResume = saved != null && block == null && savedDriveId.length > 0;
  const unavailable = block ? resumeUnavailableCopy(block) : null;
  const leftM =
    routeLengthM == null ? 0 : Math.max(0, routeLengthM - distanceM);

  return (
    <View style={styles.screen}>
      <View
        style={[
          styles.container,
          { paddingBottom: Math.max(insets.bottom, space.lg) },
        ]}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          removeClippedSubviews={false}
        >
          <Text style={styles.kicker}>
            {canResume ? 'Drive stopped' : 'Drive summary'}
          </Text>
          <DriveSummaryCard
            geometry={geometry}
            stats={stats}
            units={units}
            fixes={fixes}
            showMap={!mapOpen}
            onOpenMap={() => setMapOpen(true)}
          />
        </ScrollView>
        {pins ? (
          <SetFinishHere
            routeId={routeId}
            profileId={pins.profileId}
            start={pins.start}
            end={pins.end}
            fixes={fixes}
            onUpdated={(next) => {
              setGeometry(next);
              const end = next.coords[next.coords.length - 1];
              if (!end) return;
              setPins((prev) => (prev ? { ...prev, end } : prev));
            }}
          />
        ) : null}
        {canResume ? (
          <View style={styles.resume}>
            <Text style={styles.hint}>
              {formatDistanceKm(leftM, units)} left. Pick up where you stopped.
            </Text>
            <Button
              label="Resume drive"
              onPress={() =>
                router.replace(`/drive/${routeId}?resume=${savedDriveId}`)
              }
            />
          </View>
        ) : null}
        {unavailable ? <Text style={styles.note}>{unavailable}</Text> : null}
        <NavRow
          onBack={() => router.replace(routeId ? `/route/${routeId}` : '/')}
          backLabel="Route"
          onForward={() => router.replace('/')}
          forwardLabel="Home"
        />
      </View>
      {mapOpen ? (
        <View style={StyleSheet.absoluteFill}>
          <DriveMapView
            geometry={geometry}
            stats={stats}
            units={units}
            fixes={fixes}
            onClose={() => setMapOpen(false)}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    gap: space.md,
  },
  scroll: { flex: 1 },
  content: { gap: space.md, paddingBottom: space.md },
  kicker: { color: colors.muted, fontSize: type.caption, fontWeight: '700' },
  resume: { gap: space.sm },
  hint: { color: colors.text, fontSize: type.body, fontWeight: '700' },
  note: { color: colors.muted, fontSize: type.caption },
});
