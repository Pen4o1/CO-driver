import * as Location from 'expo-location';
import { Linking } from 'react-native';

import { LOCATION_TASK_NAME } from './backgroundTask';
import {
  askDrivePermissions,
  checkDrivePermissions,
  NO_LOCATION,
  type PermissionApi,
  type PermissionGrant,
} from './drivePermissions';

export const LOCATION_WATCH_OPTIONS: Location.LocationOptions = {
  accuracy: Location.Accuracy.BestForNavigation,
  distanceInterval: 5,
  timeInterval: 500,
};

const expoPermissions: PermissionApi = {
  requestForeground: () => Location.requestForegroundPermissionsAsync(),
  requestBackground: () => Location.requestBackgroundPermissionsAsync(),
  getForeground: () => Location.getForegroundPermissionsAsync(),
  getBackground: () => Location.getBackgroundPermissionsAsync(),
};

let drivePermissionRequest: Promise<PermissionGrant> | null = null;

/** Prompt on the checklist. Overlapping callers share one system sheet. */
export function requestDrivePermissions(): Promise<PermissionGrant> {
  if (drivePermissionRequest) return drivePermissionRequest;
  drivePermissionRequest = askDrivePermissions(expoPermissions).finally(() => {
    drivePermissionRequest = null;
  });
  return drivePermissionRequest;
}

/** Current grant only. The driving HUD must not present a permission sheet. */
export async function readDrivePermissions(): Promise<PermissionGrant> {
  try {
    return await checkDrivePermissions(expoPermissions);
  } catch {
    return NO_LOCATION;
  }
}

/** iOS Settings, when the system will not show the location sheet again. */
export async function openAppSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch {
    // The checklist row stays. The driver can open Settings themselves.
  }
}

export async function startBackgroundUpdates(): Promise<void> {
  const started =
    await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME);
  if (started) {
    return;
  }
  await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
    accuracy: Location.Accuracy.BestForNavigation,
    distanceInterval: 5,
    timeInterval: 500,
    activityType: Location.ActivityType.AutomotiveNavigation,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'Apex',
      notificationBody: 'Apex is calling your route',
      notificationColor: '#E8F07A',
    },
  });
}

export async function stopBackgroundUpdates(): Promise<void> {
  const started =
    await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME);
  if (started) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
  }
}

export async function watchForeground(
  onFix: (location: Location.LocationObject) => void,
): Promise<Location.LocationSubscription> {
  return Location.watchPositionAsync(LOCATION_WATCH_OPTIONS, onFix);
}

export async function currentFix(): Promise<Location.LocationObject | null> {
  try {
    return await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.BestForNavigation,
    });
  } catch {
    return Location.getLastKnownPositionAsync();
  }
}

/** Recent fix only. A stale last-known position must not look like a live recce fix. */
export async function lastKnownFix(): Promise<Location.LocationObject | null> {
  try {
    return await Location.getLastKnownPositionAsync({
      maxAge: 20_000,
      requiredAccuracy: 100,
    });
  } catch {
    return null;
  }
}

/**
 * Checklist watch. Distance interval 0 so accuracy can improve while the
 * phone is still — the drive watch waits for movement.
 */
export async function watchRecceFix(
  onFix: (location: Location.LocationObject) => void,
): Promise<Location.LocationSubscription | null> {
  const perms = await readDrivePermissions();
  if (!perms.foreground) return null;
  return Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.BestForNavigation,
      distanceInterval: 0,
      timeInterval: 1000,
    },
    onFix,
  );
}
