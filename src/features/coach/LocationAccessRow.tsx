import { Platform } from 'react-native';

import { NO_LOCATION, type PermissionGrant } from './drivePermissions';
import { openAppSettings, requestDrivePermissions } from './location';
import { locationCheck } from './locationAccess';
import { RecceCheck } from './RecceCheck';

type Props = {
  grant: PermissionGrant | null;
  onGrant: (grant: PermissionGrant) => void;
};

/** Checklist warning. A system sheet only when location is off. While-using opens Settings. */
export function LocationAccessRow({ grant, onGrant }: Props) {
  const row = locationCheck(grant, Platform.OS);
  if (!row) return null;

  const press = () => {
    if (row.access === 'always' || row.access === 'unknown') return;
    if (row.canPrompt) {
      void requestDrivePermissions()
        .then(onGrant)
        .catch(() => {
          onGrant(NO_LOCATION);
        });
      return;
    }
    void openAppSettings();
  };

  return (
    <RecceCheck
      label="Location"
      value={row.value}
      detail={row.detail}
      tone={row.tone}
      onPress={
        row.access === 'always' || row.access === 'unknown' ? undefined : press
      }
    />
  );
}
