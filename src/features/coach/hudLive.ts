import type { EngineOutput } from '@/core/coach';

export type HudLive = {
  seen: boolean;
  speedMps: number;
  alongM: number;
  metresToCall: number | null;
};

const EMPTY: HudLive = {
  seen: false,
  speedMps: 0,
  alongM: 0,
  metresToCall: null,
};

let current: HudLive = EMPTY;
const listeners = new Set<() => void>();

export function getHudLive(): HudLive {
  return current;
}

export function subscribeHudLive(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function liveFromOutput(output: EngineOutput): HudLive {
  return {
    seen: true,
    speedMps: output.debug.speedMps,
    alongM: output.positionAlongRoute,
    metresToCall: output.debug.upcoming[0]?.fireInM ?? null,
  };
}

/** Distance and speed. Skips the notify when the readout did not change. */
export function publishHudLive(next: HudLive): void {
  if (
    current.seen === next.seen &&
    current.speedMps === next.speedMps &&
    current.alongM === next.alongM &&
    current.metresToCall === next.metresToCall
  ) {
    return;
  }
  current = next;
  for (const listener of listeners) listener();
}

/** Drop a previous drive before the next screen reads. Does not notify. */
export function claimHudLive(): void {
  current = EMPTY;
}

export function resetHudLive(): void {
  if (
    !current.seen &&
    current.speedMps === 0 &&
    current.alongM === 0 &&
    current.metresToCall === null
  ) {
    return;
  }
  current = EMPTY;
  for (const listener of listeners) listener();
}

/** Notes and status only. Position along the route is not part of the HUD frame. */
export function hudStructureKey(output: {
  status: string;
  nextNotes: readonly { id: string }[];
}): string {
  let key = output.status;
  for (const note of output.nextNotes) {
    key += '\n';
    key += note.id;
  }
  return key;
}
