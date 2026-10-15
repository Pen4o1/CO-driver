export type PermissionGrant = {
  foreground: boolean;
  background: boolean;
};

export type PermissionStatus = {
  status: string;
};

export type PermissionApi = {
  requestForeground: () => Promise<PermissionStatus>;
  requestBackground: () => Promise<PermissionStatus>;
  getForeground: () => Promise<PermissionStatus>;
  getBackground: () => Promise<PermissionStatus>;
};

const DENIED: PermissionGrant = { foreground: false, background: false };

/** Prompt for foreground, then background. Background is skipped when foreground is denied. */
export async function askDrivePermissions(
  api: PermissionApi,
): Promise<PermissionGrant> {
  const fg = await api.requestForeground();
  if (fg.status !== 'granted') return DENIED;
  const bg = await api.requestBackground();
  return { foreground: true, background: bg.status === 'granted' };
}

/** Read the current grant. Never prompts. */
export async function checkDrivePermissions(
  api: PermissionApi,
): Promise<PermissionGrant> {
  const fg = await api.getForeground();
  if (fg.status !== 'granted') return DENIED;
  const bg = await api.getBackground();
  return { foreground: true, background: bg.status === 'granted' };
}
