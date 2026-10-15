import type { PermissionGrant } from './drivePermissions';

export type LocationAccess = 'always' | 'whenInUse' | 'off' | 'unknown';

export type LocationCheck = {
  access: LocationAccess;
  tone: 'good' | 'ok' | 'poor';
  value: string;
  detail: string;
  /** True only when location is off and the system sheet can still appear. */
  canPrompt: boolean;
};

type PlatformKind = 'ios' | 'android' | 'web' | 'windows' | 'macos';

/** Checklist copy for a location grant. Web has no Always sheet. */
export function locationCheck(
  grant: PermissionGrant | null,
  platform: PlatformKind,
): LocationCheck | null {
  if (platform === 'web') return null;
  if (!grant) {
    return {
      access: 'unknown',
      tone: 'ok',
      value: '…',
      detail: 'Checking location access',
      canPrompt: false,
    };
  }
  if (grant.background) {
    return {
      access: 'always',
      tone: 'good',
      value: platform === 'ios' ? 'Always' : 'All time',
      detail: 'Calls continue with the screen off',
      canPrompt: false,
    };
  }
  if (grant.foreground) {
    return {
      access: 'whenInUse',
      tone: 'poor',
      value: 'In use',
      detail: whenInUseDetail(platform),
      canPrompt: false,
    };
  }
  return {
    access: 'off',
    tone: 'poor',
    value: 'Off',
    detail: grant.canAskForeground
      ? 'Location is off. Tap to allow.'
      : 'Location is off. Tap to open Settings.',
    canPrompt: grant.canAskForeground,
  };
}

/** Text only. While-using must not raise the system permission sheet. */
function whenInUseDetail(platform: PlatformKind): string {
  if (platform === 'ios') {
    return 'Not Always. Tap to open Settings and choose Always.';
  }
  return 'Not Allow all the time. Tap to open Settings and choose it.';
}
