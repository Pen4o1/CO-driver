import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  isBlankDriveStats,
  resumeBlockReason,
  resumeDistanceM,
  resumeUnavailableCopy,
  statsFromTrace,
  twistinessSoFar,
} from '@/core/coach';
import { formatDistanceKm, formatSpeed } from '@/core/units';
import { DriveLockControls } from '@/features/coach/DriveLockControls';
import { ResumeDriveGate } from '@/features/coach/ResumeDriveGate';
import { HudNextCard } from '@/features/coach/HudNextCard';
import { HudUpcoming } from '@/features/coach/HudUpcoming';
import {
  filterFromSettings,
  loadDriveBundle,
  timingFromSettings,
} from '@/features/coach/loadDriveBundle';
import { useCoDriver } from '@/features/coach/useCoDriver';
import { getDrive, listDriveFixes } from '@/features/storage';
import { useSettings } from '@/state/settings';
import { colors, space, type } from '@/ui/theme';

type ResumePlan = {
  driveId: string;
  distanceAlongM: number;
  durationS: number;
  movingTimeS: number;
  maxSpeedMps: number;
  block: ReturnType<typeof resumeBlockReason>;
};

export default function DriveHudScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const { id, resume } = useLocalSearchParams<{
    id: string;
    resume?: string;
  }>();
  const resumeId =
    typeof resume === 'string' && resume.length > 0 ? resume : null;
  const voiceId = useSettings((s) => s.voiceId);
  const volume = useSettings((s) => s.voiceVolume);
  const providerId = useSettings((s) => s.providerId);
  const units = useSettings((s) => s.unitSystem);
  const [ready, setReady] = useState(false);
  const [bundleError, setBundleError] = useState<string | null>(null);
  const [bundle, setBundle] =
    useState<Awaited<ReturnType<typeof loadDriveBundle>>>(null);
  const [plan, setPlan] = useState<ResumePlan | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [loadedResumeId, setLoadedResumeId] = useState<string | null>(null);
  const openedSummary = useRef(false);
  const armed = useRef(false);
  const [armedUi, setArmedUi] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    loadDriveBundle(id)
      .then((row) => {
        if (!cancelled) {
          if (!row) setBundleError('Route not found');
          setBundle(row);
          setReady(true);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setBundleError(
            caught instanceof Error ? caught.message : 'Load failed',
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const dest = bundle?.candidate.geometry.coords[
    bundle.candidate.geometry.coords.length - 1
  ] ?? {
    lat: 0,
    lng: 0,
  };
  const coach = useCoDriver({
    routeId: id ?? '',
    geometry: bundle?.candidate.geometry ?? {
      coords: [],
      cumulative: new Float64Array(),
      lengthM: 0,
      bbox: [0, 0, 0, 0],
      elevationM: null,
    },
    notes: bundle?.notes ?? [],
    filter: bundle?.filter ?? filterFromSettings(),
    timing: bundle?.timing ?? timingFromSettings(),
    clips: bundle?.clips ?? new Map(),
    voiceId,
    volume,
    providerId,
    destination: dest,
    waypoints: bundle?.candidate.waypointsUsed ?? [],
  });

  useEffect(() => {
    if (!resumeId || !bundle || !id) return;
    let cancelled = false;
    const mark = (next: ResumePlan | null, error: string | null) => {
      if (cancelled) return;
      setPlan(next);
      setPlanError(error);
      setLoadedResumeId(resumeId);
    };
    void (async () => {
      const [drive, fixes] = await Promise.all([
        getDrive(resumeId),
        listDriveFixes(resumeId),
      ]);
      if (!drive || drive.routeId !== id) {
        mark(null, 'This drive cannot be continued.');
        return;
      }
      const geometry = bundle.candidate.geometry;
      let distanceM = drive.distanceM;
      let durationS = drive.durationS;
      let movingTimeS = drive.stats?.movingTimeS ?? 0;
      let maxSpeedMps = drive.stats?.maxSpeedMps ?? 0;
      if (isBlankDriveStats(drive.stats) && fixes.length >= 2) {
        const repaired = statsFromTrace(fixes, {
          geometry,
          notes: bundle.notes,
          routeLengthM: geometry.lengthM,
        });
        if (repaired) {
          distanceM = repaired.distanceM;
          durationS = repaired.durationS;
          movingTimeS = repaired.movingTimeS;
          maxSpeedMps = repaired.maxSpeedMps ?? 0;
        }
      }
      const distanceAlongM = resumeDistanceM(distanceM, fixes, geometry);
      mark(
        {
          driveId: drive.id,
          distanceAlongM,
          durationS,
          movingTimeS,
          maxSpeedMps,
          block: resumeBlockReason({
            distanceM: distanceAlongM,
            durationS,
            routeLengthM: geometry.lengthM,
            recordedLengthM: drive.stats?.routeLengthM ?? null,
          }),
        },
        null,
      );
    })().catch((caught: unknown) => {
      mark(null, caught instanceof Error ? caught.message : 'Load failed');
    });
    return () => {
      cancelled = true;
    };
  }, [resumeId, bundle, id]);

  useEffect(() => {
    if (!ready || !bundle || resumeId) return;
    void coach.start();
    return () => {
      void coach.stop();
    };
    // Start a new drive once. A resume waits for the confirm button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, bundle?.candidate.id, resumeId]);

  const stopRef = useRef(coach.stop);
  useEffect(() => {
    stopRef.current = coach.stop;
  }, [coach.stop]);
  useEffect(() => {
    if (!resumeId) return;
    return () => {
      if (armed.current) void stopRef.current();
    };
  }, [resumeId]);

  useEffect(() => {
    if (openedSummary.current) return;
    if (coach.output?.status !== 'finished' || !coach.driveId) return;
    openedSummary.current = true;
    const savedId = coach.driveId;
    void coach.stop().finally(() => {
      router.replace(`/drive/${id}/summary?driveId=${savedId}`);
    });
    // `coach` is a new object every render, so depend on the fields instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coach.output?.status, coach.driveId, coach.stop, id, router]);

  const next = coach.output?.nextNotes[0] ?? null;
  const metres = coach.output?.debug.upcoming[0]?.fireInM ?? null;
  const alongM = coach.output?.positionAlongRoute ?? plan?.distanceAlongM ?? 0;
  const remainingM = bundle
    ? Math.max(0, bundle.candidate.geometry.lengthM - alongM)
    : 0;
  const twist = useMemo(
    () =>
      twistinessSoFar(
        bundle?.notes ?? [],
        coach.output?.positionAlongRoute ?? 0,
      ),
    [bundle?.notes, coach.output?.positionAlongRoute],
  );
  const twistPct = Math.round(twist * 100);
  const status = coach.output?.status;
  const statusLabel =
    status === 'off-route'
      ? 'Off route'
      : status === 'paused'
        ? 'Paused'
        : null;

  const onStop = () => {
    const driveId = coach.driveId;
    void coach.stop().then(() => {
      router.replace(
        `/drive/${id}/summary${driveId ? `?driveId=${driveId}` : ''}`,
      );
    });
  };

  if (resumeId && !armedUi) {
    const length = bundle?.candidate.geometry.lengthM ?? 0;
    const loaded = loadedResumeId === resumeId ? plan : null;
    const loadedError = loadedResumeId === resumeId ? planError : null;
    const doneM = loaded?.distanceAlongM ?? 0;
    let phase: 'loading' | 'ready' | 'blocked' = 'loading';
    let gateMessage: string | null = null;
    if (bundleError || loadedError) {
      phase = 'blocked';
      gateMessage = loadedError ?? bundleError;
    } else if (loaded?.block) {
      phase = 'blocked';
      gateMessage =
        resumeUnavailableCopy(loaded.block) ??
        (loaded.block === 'finished'
          ? 'This drive already reached the finish.'
          : 'There is no progress to continue. Start again from the route.');
    } else if (loaded && bundle) {
      phase = 'ready';
    }
    return (
      <ResumeDriveGate
        phase={phase}
        remainingLabel={formatDistanceKm(Math.max(0, length - doneM), units)}
        doneLabel={formatDistanceKm(doneM, units)}
        message={gateMessage}
        onResume={() => {
          if (!loaded || loaded.block || armed.current) return;
          armed.current = true;
          setArmedUi(true);
          void coach.start({
            driveId: loaded.driveId,
            distanceAlongM: loaded.distanceAlongM,
            durationS: loaded.durationS,
            movingTimeS: loaded.movingTimeS,
            maxSpeedMps: loaded.maxSpeedMps,
          });
        }}
        onCancel={() => {
          if (router.canGoBack()) router.back();
          else {
            router.replace(
              id ? `/drive/${id}/summary?driveId=${resumeId}` : '/',
            );
          }
        }}
      />
    );
  }

  return (
    <View
      style={[
        styles.screen,
        {
          paddingTop: insets.top + space.sm,
          paddingBottom: Math.max(insets.bottom, space.sm),
          paddingLeft: Math.max(insets.left, space.md),
          paddingRight: Math.max(insets.right, space.md),
        },
      ]}
    >
      <View style={[styles.body, landscape && styles.bodyLand]}>
        <View style={[styles.hero, landscape && styles.heroLand]}>
          <HudNextCard
            note={next}
            metresToCall={metres}
            units={units}
            layout={landscape ? 'row' : 'stack'}
          />
        </View>
        <View style={[styles.side, landscape && styles.sideLand]}>
          <HudUpcoming
            notes={coach.output?.nextNotes.slice(1) ?? []}
            compact={landscape}
          />
          <View style={styles.meta}>
            <Text style={styles.stat}>
              {formatSpeed(coach.output?.debug.speedMps ?? 0, units)}
            </Text>
            <Text style={styles.stat}>
              {formatDistanceKm(remainingM, units)} left
            </Text>
          </View>
          <View
            accessibilityLabel={`Twistiness ${twistPct} percent`}
            style={styles.twistRow}
          >
            <Text style={styles.twistLabel}>Twist {twistPct}</Text>
            <View style={styles.twistTrack}>
              <View style={[styles.twistFill, { width: `${twistPct}%` }]} />
            </View>
          </View>
        </View>
      </View>
      {statusLabel ? <Text style={styles.status}>{statusLabel}</Text> : null}
      {coach.notice ? <Text style={styles.status}>{coach.notice}</Text> : null}
      {coach.error ? <Text style={styles.err}>{coach.error}</Text> : null}
      {bundleError ? <Text style={styles.err}>{bundleError}</Text> : null}
      <View style={styles.controls}>
        <DriveLockControls
          muted={coach.muted}
          onMute={() => coach.mute(!coach.muted)}
          onStop={onStop}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    gap: space.sm,
  },
  body: { flex: 1, gap: space.sm },
  bodyLand: { flexDirection: 'row', alignItems: 'stretch' },
  hero: { flex: 1.4 },
  heroLand: { flex: 1.2 },
  side: { gap: space.sm, justifyContent: 'flex-end' },
  sideLand: { flex: 1, justifyContent: 'center' },
  meta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  stat: { color: colors.text, fontSize: type.hud, fontWeight: '800' },
  twistRow: { gap: 4 },
  twistLabel: {
    color: colors.muted,
    fontSize: type.caption,
    fontWeight: '700',
  },
  twistTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  twistFill: { height: 10, backgroundColor: colors.accent },
  status: { color: colors.danger, fontSize: type.hud, fontWeight: '800' },
  err: { color: colors.danger, fontSize: type.body },
  controls: { flexShrink: 0 },
});
