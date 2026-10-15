import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

import {
  driveStats,
  engineFrom,
  pauseEngine,
  replaceRoute,
  resumeEngine,
  snapshotOutput,
  updateEngine,
  type DriveResumeSeed,
  type EngineOutput,
  type EngineState,
  type TimingSettings,
} from '@/core/coach';
import type {
  GeoFix,
  LatLng,
  NoteFilterOptions,
  PaceNote,
  RouteGeometry,
} from '@/core/types';
import {
  appendDriveFixes,
  createDrive,
  finishDrive,
  reopenDrive,
} from '@/features/storage';
import { attachVoiceInterruptions } from '@/features/voice';
import type { PreparedClip } from '@/features/voice/prepareRoute';
import { findRoutePack } from '@/features/maps/offlinePacks';
import { useSession } from '@/state/session';
import { useSettings } from '@/state/settings';

import { setLocationTaskListener } from './backgroundTask';
import {
  OFFLINE_LOCAL_TEXT,
  OFFLINE_PACK_TEXT,
  REROUTE_KEPT_TEXT,
  WEAK_LOCAL_TEXT,
  WEAK_PACK_TEXT,
  isOfflineError,
  probeLink,
  type LinkState,
} from './connectivity';
import { geoFixFromLocation } from './geoFix';
import {
  claimHudLive,
  hudStructureKey,
  liveFromOutput,
  publishHudLive,
  resetHudLive,
} from './hudLive';
import {
  readDrivePermissions,
  startBackgroundUpdates,
  stopBackgroundUpdates,
  watchForeground,
} from './location';
import { rerouteFromHere, usableReroute } from './reroute';
import { createTraceBuffer } from './traceBuffer';
import {
  applyEngineOutput,
  createDriveVoice,
  withoutRejectedCalls,
} from './voiceBridge';

const AWAKE_TAG = 'apex-drive';

export type ResumeDriveStart = Omit<DriveResumeSeed, 'resumedAtMs'> & {
  driveId: string;
};

export type UseCoDriverInput = {
  routeId: string;
  geometry: RouteGeometry;
  notes: PaceNote[];
  filter: NoteFilterOptions;
  timing: TimingSettings;
  clips: Map<string, PreparedClip>;
  voiceId: string;
  volume: number;
  providerId: string;
  destination: LatLng;
  waypoints: LatLng[];
};

export function useCoDriver(input: UseCoDriverInput) {
  const [output, setOutput] = useState<EngineOutput | null>(null);
  const [muted, setMuted] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [driveId, setDriveId] = useState<string | null>(null);
  const driveIdRef = useRef<string | null>(null);
  const epochRef = useRef(0);
  const engineRef = useRef<EngineState | null>(null);
  const voiceRef = useRef<ReturnType<typeof createDriveVoice> | null>(null);
  const rerouting = useRef(false);
  const rerouteAttempted = useRef(false);
  const offlineRef = useRef(false);
  const inputRef = useRef(input);
  const unsubRef = useRef<(() => void) | null>(null);
  const hudKeyRef = useRef<string | null>(null);
  const traceRef = useRef(createTraceBuffer(appendDriveFixes));
  useState(() => {
    claimHudLive();
    return null;
  });

  const showOutput = useCallback((next: EngineOutput) => {
    publishHudLive(liveFromOutput(next));
    const key = hudStructureKey(next);
    if (hudKeyRef.current === key) return;
    hudKeyRef.current = key;
    setOutput(next);
  }, []);

  useEffect(() => {
    inputRef.current = input;
  }, [input]);

  const announce = useCallback((text: string) => {
    setNotice(text);
    voiceRef.current?.enqueue({
      kind: 'speak',
      noteId: 'offline',
      text,
      priority: 'urgent',
    });
  }, []);

  const announceOffline = useCallback(
    async (routeId: string, kind: Exclude<LinkState, 'online'>) => {
      if (offlineRef.current) return;
      offlineRef.current = true;
      const pack = await findRoutePack(routeId).catch(() => null);
      const text =
        kind === 'weak'
          ? pack
            ? WEAK_PACK_TEXT
            : WEAK_LOCAL_TEXT
          : pack
            ? OFFLINE_PACK_TEXT
            : OFFLINE_LOCAL_TEXT;
      announce(text);
    },
    [announce],
  );

  const pushFix = useCallback(
    (fix: GeoFix) => {
      const engine = engineRef.current;
      const voice = voiceRef.current;
      if (!engine || !voice) return;
      const result = updateEngine(engine, fix, fix.timestampMs);
      const rejected = applyEngineOutput(voice, result.output);
      engineRef.current = withoutRejectedCalls(result.state, rejected);
      showOutput(result.output);
      const id = driveIdRef.current;
      if (id) traceRef.current.push(id, fix);
      if (result.output.status === 'on-route') {
        rerouteAttempted.current = false;
      }
      if (
        result.output.status !== 'off-route' ||
        rerouting.current ||
        rerouteAttempted.current
      ) {
        return;
      }
      rerouteAttempted.current = true;
      if (offlineRef.current) {
        announce(REROUTE_KEPT_TEXT);
        return;
      }
      rerouting.current = true;
      const cfg = inputRef.current;
      void rerouteFromHere({
        providerId: cfg.providerId,
        here: { lat: fix.lat, lng: fix.lng },
        destination: cfg.destination,
        via: cfg.waypoints,
        previous: result.state.geometry,
        filter: cfg.filter,
      })
        .then((rerouted) => {
          const current = engineRef.current;
          if (!current || current.status !== 'off-route' || !rerouted.changed) {
            return;
          }
          if (!usableReroute(rerouted.geometry)) return;
          const replaced = replaceRoute(
            current,
            rerouted.geometry,
            rerouted.notes,
          );
          const refreshed = updateEngine(replaced, fix, fix.timestampMs);
          const dropped = applyEngineOutput(voice, refreshed.output);
          engineRef.current = withoutRejectedCalls(refreshed.state, dropped);
          showOutput(refreshed.output);
        })
        .catch((caught: unknown) => {
          if (isOfflineError(caught)) {
            void announceOffline(cfg.routeId, 'offline');
            return;
          }
          announce(REROUTE_KEPT_TEXT);
        })
        .finally(() => {
          rerouting.current = false;
        });
    },
    [announce, announceOffline, showOutput],
  );

  const start = useCallback(
    async (resume?: ResumeDriveStart) => {
      const ticket = epochRef.current + 1;
      epochRef.current = ticket;
      setError(null);
      let background = false;
      if (Platform.OS !== 'web') {
        const perms = await readDrivePermissions();
        if (ticket !== epochRef.current) return;
        if (!perms.foreground) {
          setError('Location permission is required to drive.');
          return;
        }
        background = perms.background;
      }
      hudKeyRef.current = null;
      const cfg = inputRef.current;
      const fresh = engineFrom(cfg.geometry, cfg.notes, cfg.filter, cfg.timing);
      engineRef.current = resume
        ? resumeEngine(fresh, { ...resume, resumedAtMs: Date.now() })
        : fresh;
      if (engineRef.current) {
        showOutput(snapshotOutput(engineRef.current));
      }
      const voice = createDriveVoice({
        clips: cfg.clips,
        voiceId: cfg.voiceId,
        volume: cfg.volume,
      });
      voiceRef.current = voice;
      const detach = attachVoiceInterruptions(voice);
      const id = resume
        ? resume.driveId
        : await createDrive(cfg.routeId, Date.now());
      if (ticket !== epochRef.current) return;
      driveIdRef.current = id;
      setDriveId(id);
      if (resume) await reopenDrive(id);
      if (ticket !== epochRef.current) return;
      setRunning(true);
      useSession.getState().setStatus('driving');
      if (useSettings.getState().keepScreenOn) {
        void activateKeepAwakeAsync(AWAKE_TAG);
      }
      if (Platform.OS === 'web') {
        unsubRef.current = detach;
        return;
      }
      setLocationTaskListener(pushFix);
      const sub = await watchForeground((loc) =>
        pushFix(geoFixFromLocation(loc)),
      );
      if (background) {
        await startBackgroundUpdates();
      }
      unsubRef.current = () => {
        detach();
        sub.remove();
      };
    },
    [pushFix, showOutput],
  );

  const stop = useCallback(async () => {
    epochRef.current += 1;
    setRunning(false);
    useSession.getState().setStatus('idle');
    const id = driveIdRef.current;
    const engine = engineRef.current;
    try {
      if (engine && id) {
        await finishDrive({
          id,
          endedAt: Date.now(),
          stats: driveStats(engine, Date.now()),
        });
      }
    } finally {
      unsubRef.current?.();
      unsubRef.current = null;
      await traceRef.current.drain();
      engineRef.current = engine ? pauseEngine(engine, true) : null;
      await voiceRef.current?.stop();
      voiceRef.current?.dispose();
      voiceRef.current = null;
      setLocationTaskListener(null);
      await stopBackgroundUpdates();
      void deactivateKeepAwake(AWAKE_TAG);
    }
  }, []);

  const mute = useCallback((next: boolean) => {
    setMuted(next);
    voiceRef.current?.setMuted(next);
  }, []);

  useEffect(() => {
    if (!running) return;
    let cancelled = false;
    const tick = () => {
      void probeLink().then((link) => {
        if (cancelled) return;
        if (link !== 'online') {
          void announceOffline(inputRef.current.routeId, link);
          return;
        }
        if (offlineRef.current) {
          offlineRef.current = false;
          setNotice(null);
        }
      });
    };
    tick();
    const timer = setInterval(tick, 15_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [running, announceOffline]);

  useEffect(() => {
    if (!running || !output) return;
    if (output.status === 'off-route') {
      useSession.getState().setStatus('off-route');
    } else if (output.status === 'finished') {
      useSession.getState().setStatus('finished');
    } else if (output.status === 'paused') {
      useSession.getState().setStatus('paused');
    } else {
      useSession.getState().setStatus('driving');
    }
  }, [running, output]);

  useEffect(() => {
    return () => {
      void stopBackgroundUpdates();
      void deactivateKeepAwake(AWAKE_TAG);
      voiceRef.current?.dispose();
      resetHudLive();
      useSession.getState().setStatus('idle');
    };
  }, []);

  return {
    output,
    muted,
    running,
    error,
    notice,
    driveId,
    start,
    stop,
    mute,
    pushFix,
  };
}
