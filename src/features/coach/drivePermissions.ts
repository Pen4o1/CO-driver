export type PermissionGrant = {
  foreground: boolean;
  background: boolean;
  /** False once iOS will not show the foreground sheet again. */
  canAskForeground: boolean;
  /** False once iOS will not show the Always sheet again. */
  canAskBackground: boolean;
};

export type PermissionStatus = {
  status: string;
  canAskAgain?: boolean;
};

export const NO_LOCATION: PermissionGrant = {
  foreground: false,
  background: false,
  canAskForeground: false,
  canAskBackground: false,
};

function canAsk(status: PermissionStatus): boolean {
  return status.canAskAgain !== false;
}

function toGrant(
  foreground: PermissionStatus,
  background: PermissionStatus | null,
): PermissionGrant {
  const foregroundGranted = foreground.status === 'granted';
  return {
    foreground: foregroundGranted,
    background: foregroundGranted && background?.status === 'granted',
    canAskForeground: canAsk(foreground),
    canAskBackground:
      foregroundGranted && background !== null ? canAsk(background) : false,
  };
}

export type PermissionApi = {
  requestForeground: () => Promise<PermissionStatus>;
  requestBackground: () => Promise<PermissionStatus>;
  getForeground: () => Promise<PermissionStatus>;
  getBackground: () => Promise<PermissionStatus>;
};

/** Prompt for foreground, then background. Background is skipped when foreground is denied. */
export async function askDrivePermissions(
  api: PermissionApi,
): Promise<PermissionGrant> {
  const fg = await api.requestForeground();
  if (fg.status !== 'granted') return toGrant(fg, null);
  const bg = await api.requestBackground();
  return toGrant(fg, bg);
}

/** Read the current grant. Never prompts. */
export async function checkDrivePermissions(
  api: PermissionApi,
): Promise<PermissionGrant> {
  const fg = await api.getForeground();
  if (fg.status !== 'granted') return toGrant(fg, null);
  const bg = await api.getBackground();
  return toGrant(fg, bg);
}
