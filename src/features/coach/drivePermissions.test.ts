import {
  askDrivePermissions,
  checkDrivePermissions,
  type PermissionApi,
  type PermissionStatus,
} from './drivePermissions';

function granted(): Promise<PermissionStatus> {
  return Promise.resolve({ status: 'granted' });
}

function denied(): Promise<PermissionStatus> {
  return Promise.resolve({ status: 'denied' });
}

function api(overrides: Partial<PermissionApi> = {}): PermissionApi {
  return {
    requestForeground: jest.fn(granted),
    requestBackground: jest.fn(granted),
    getForeground: jest.fn(granted),
    getBackground: jest.fn(granted),
    ...overrides,
  };
}

describe('drive location permissions', () => {
  it('asks for background only after foreground is granted', async () => {
    const perms = api();
    await expect(askDrivePermissions(perms)).resolves.toEqual({
      foreground: true,
      background: true,
    });
    expect(perms.requestForeground).toHaveBeenCalledTimes(1);
    expect(perms.requestBackground).toHaveBeenCalledTimes(1);
    expect(perms.getForeground).not.toHaveBeenCalled();
  });

  it('does not ask for background when foreground is denied', async () => {
    const perms = api({ requestForeground: jest.fn(denied) });
    await expect(askDrivePermissions(perms)).resolves.toEqual({
      foreground: false,
      background: false,
    });
    expect(perms.requestBackground).not.toHaveBeenCalled();
  });

  it('reads the current grant without prompting', async () => {
    const perms = api({
      getBackground: jest.fn(denied),
    });
    await expect(checkDrivePermissions(perms)).resolves.toEqual({
      foreground: true,
      background: false,
    });
    expect(perms.requestForeground).not.toHaveBeenCalled();
    expect(perms.requestBackground).not.toHaveBeenCalled();
  });

  it('reports no background grant when foreground is missing', async () => {
    const perms = api({ getForeground: jest.fn(denied) });
    await expect(checkDrivePermissions(perms)).resolves.toEqual({
      foreground: false,
      background: false,
    });
    expect(perms.getBackground).not.toHaveBeenCalled();
  });
});
