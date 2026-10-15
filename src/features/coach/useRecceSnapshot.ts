import * as Battery from 'expo-battery';
import { useCallback, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { planRouteClips } from '@/core/voice';
import { disclaimerAccepted } from '@/features/storage';
import { findRoutePack } from '@/features/maps/offlinePacks';

import type { PermissionGrant } from './drivePermissions';
import { gpsBand } from './geoFix';
import { loadDriveBundle } from './loadDriveBundle';
import {
  lastKnownFix,
  readDrivePermissions,
  requestDrivePermissions,
  watchRecceFix,
} from './location';
import { countPreparedCalls, type RecceClipCounts } from './recceGate';

const BATTERY_REFRESH_MS = 10_000;

async function loadClipCounts(
  routeId: string,
): Promise<RecceClipCounts | 'missing'> {
  const bundle = await loadDriveBundle(routeId);
  if (!bundle) return 'missing';
  const planned = planRouteClips(bundle.rawNotes, bundle.filter).uniqueTexts;
  return countPreparedCalls(planned, new Set(bundle.clips.keys()));
}

export type MapPackState = 'ready' | 'missing' | 'unknown';

export function useRecceSnapshot(routeId: string | undefined) {
  const [gps, setGps] = useState<ReturnType<typeof gpsBand>>('poor');
  const [accuracyM, setAccuracyM] = useState<number | null>(null);
  const [battery, setBattery] = useState<number | null>(null);
  const [clips, setClips] = useState<RecceClipCounts | null>(null);
  const [pack, setPack] = useState<MapPackState | null>(null);
  const [legal, setLegal] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [locationGrant, setLocationGrant] = useState<PermissionGrant | null>(
    null,
  );
  const grantEpoch = useRef(0);
  const publishLocationGrant = useCallback((grant: PermissionGrant) => {
    grantEpoch.current += 1;
    setLocationGrant(grant);
  }, []);

  const observe = useCallback(() => {
    let cancelled = false;
    let gpsSub: Awaited<ReturnType<typeof watchRecceFix>> = null;
    let appSub: { remove: () => void } | null = null;

    const applyFix = (fix: { coords: { accuracy: number | null } }) => {
      const acc = fix.coords.accuracy ?? 999;
      setAccuracyM(acc);
      setGps(gpsBand(acc));
    };

    const readBattery = async () => {
      try {
        const level = await Battery.getBatteryLevelAsync();
        if (!cancelled && level >= 0) setBattery(Math.round(level * 100));
      } catch {
        // Keep the last reading. The first failure stays on "Unavailable".
      }
    };

    const readClips = async () => {
      if (!routeId) {
        if (!cancelled) setLoadError('Missing route');
        return;
      }
      try {
        const counts = await loadClipCounts(routeId);
        if (cancelled) return;
        if (counts === 'missing') {
          setClips(null);
          setLoadError('Missing route');
          return;
        }
        setClips(counts);
        setLoadError(null);
      } catch {
        if (!cancelled) setLoadError('Could not read voice clips');
      }
    };

    const readPack = async () => {
      if (!routeId) return;
      try {
        const found = await findRoutePack(routeId);
        if (!cancelled) setPack(found ? 'ready' : 'missing');
      } catch {
        if (!cancelled) setPack('unknown');
      }
    };

    void disclaimerAccepted()
      .then((accepted) => {
        if (!cancelled) setLegal(accepted);
      })
      .catch(() => {
        // Leave the disclaimer unacknowledged if storage cannot be read.
      });
    void readBattery();
    void readClips();
    void readPack();

    const batterySub = Battery.addBatteryLevelListener(({ batteryLevel }) => {
      if (!cancelled && batteryLevel >= 0) {
        setBattery(Math.round(batteryLevel * 100));
      }
    });
    const batteryTimer = setInterval(() => {
      void readBattery();
    }, BATTERY_REFRESH_MS);

    if (Platform.OS !== 'web') {
      appSub = AppState.addEventListener('change', (next) => {
        if (next !== 'active') return;
        const epoch = grantEpoch.current;
        void readDrivePermissions()
          .then((grant) => {
            if (cancelled || epoch !== grantEpoch.current) return;
            setLocationGrant(grant);
          })
          .catch(() => {
            // Keep the last reading.
          });
      });
      void (async () => {
        try {
          const epoch = grantEpoch.current;
          const grant = await requestDrivePermissions();
          if (cancelled || epoch !== grantEpoch.current) return;
          publishLocationGrant(grant);
          const last = await lastKnownFix();
          if (cancelled) return;
          if (last) applyFix(last);
          if (!grant.foreground) return;
          const sub = await watchRecceFix((fix) => {
            if (!cancelled) applyFix(fix);
          });
          if (cancelled) {
            sub?.remove();
            return;
          }
          gpsSub = sub;
        } catch {
          // Stay on "Waiting for a fix" until the next focus.
        }
      })();
    }

    return () => {
      cancelled = true;
      clearInterval(batteryTimer);
      batterySub.remove();
      appSub?.remove();
      gpsSub?.remove();
    };
  }, [publishLocationGrant, routeId]);

  const reloadVoice = useCallback(async () => {
    if (!routeId) return;
    try {
      const counts = await loadClipCounts(routeId);
      if (counts === 'missing') {
        setClips(null);
        setLoadError('Missing route');
        return;
      }
      setClips(counts);
      setLoadError(null);
    } catch {
      setLoadError('Could not read voice clips');
    }
  }, [routeId]);

  return {
    gps,
    accuracyM,
    battery,
    clips,
    pack,
    legal,
    setLegal,
    locationGrant,
    setLocationGrant: publishLocationGrant,
    loadError,
    observe,
    reloadVoice,
  };
}
