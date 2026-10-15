import { locationCheck } from './locationAccess';
import type { PermissionGrant } from './drivePermissions';

function grant(overrides: Partial<PermissionGrant> = {}): PermissionGrant {
  return {
    foreground: true,
    background: true,
    canAskForeground: true,
    canAskBackground: true,
    ...overrides,
  };
}

describe('locationCheck', () => {
  it('hides the row on web', () => {
    expect(locationCheck(grant(), 'web')).toBeNull();
  });

  it('shows a check while the grant is still loading', () => {
    expect(locationCheck(null, 'ios')).toEqual({
      access: 'unknown',
      tone: 'ok',
      value: '…',
      detail: 'Checking location access',
      canPrompt: false,
    });
  });

  it('is quiet when iOS location is Always', () => {
    expect(locationCheck(grant(), 'ios')).toMatchObject({
      access: 'always',
      tone: 'good',
      value: 'Always',
      canPrompt: false,
    });
  });

  it('warns in text and does not raise a sheet when location is While Using', () => {
    expect(
      locationCheck(
        grant({ background: false, canAskBackground: true }),
        'ios',
      ),
    ).toEqual({
      access: 'whenInUse',
      tone: 'poor',
      value: 'In use',
      detail: 'Not Always. Tap to open Settings and choose Always.',
      canPrompt: false,
    });
  });

  it('warns in text on Android when location is only while the app is open', () => {
    expect(
      locationCheck(
        grant({ background: false, canAskBackground: true }),
        'android',
      ),
    ).toMatchObject({
      access: 'whenInUse',
      detail: 'Not Allow all the time. Tap to open Settings and choose it.',
      canPrompt: false,
    });
  });

  it('keeps the While Using warning as text after iOS will not ask again', () => {
    expect(
      locationCheck(
        grant({ background: false, canAskBackground: false }),
        'ios',
      ),
    ).toMatchObject({
      access: 'whenInUse',
      detail: 'Not Always. Tap to open Settings and choose Always.',
      canPrompt: false,
    });
  });

  it('offers the sheet when location is off and iOS can still ask', () => {
    expect(
      locationCheck(
        grant({
          foreground: false,
          background: false,
          canAskForeground: true,
          canAskBackground: false,
        }),
        'ios',
      ),
    ).toMatchObject({
      access: 'off',
      value: 'Off',
      detail: 'Location is off. Tap to allow.',
      canPrompt: true,
    });
  });
});
