import type { GeoFix } from '@/core/types';

/** About four seconds at the 2 Hz navigation watch. */
const TRACE_FLUSH_COUNT = 8;
const TRACE_FLUSH_MS = 2_000;

export type TraceWrite = (
  driveId: string,
  fixes: readonly GeoFix[],
) => Promise<void>;

/**
 * Holds GPS fixes off the navigation tick and writes them in one batch.
 * `push` only appends. The caller drains on stop.
 */
export function createTraceBuffer(
  write: TraceWrite,
  schedule: (run: () => void) => () => void = (run) => {
    const id = setTimeout(run, TRACE_FLUSH_MS);
    return () => clearTimeout(id);
  },
) {
  let driveId: string | null = null;
  let pending: GeoFix[] = [];
  let cancel: (() => void) | null = null;
  let tail: Promise<void> = Promise.resolve();

  const clearTimer = () => {
    if (!cancel) return;
    cancel();
    cancel = null;
  };

  const flush = () => {
    clearTimer();
    const id = driveId;
    if (!id || pending.length === 0) return;
    const batch = pending;
    pending = [];
    tail = tail.then(async () => {
      try {
        await write(id, batch);
      } catch {
        // A missed batch must not stall the next one or the HUD tick.
      }
    });
  };

  return {
    push(id: string, fix: GeoFix) {
      if (driveId !== null && driveId !== id) flush();
      driveId = id;
      pending.push(fix);
      if (pending.length >= TRACE_FLUSH_COUNT) {
        flush();
        return;
      }
      if (!cancel) cancel = schedule(flush);
    },
    async drain() {
      flush();
      await tail;
    },
  };
}
