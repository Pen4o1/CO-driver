import type { GeoFix } from '@/core/types';

import { createTraceBuffer } from './traceBuffer';

function fix(timestampMs: number): GeoFix {
  return {
    lat: 42,
    lng: 23,
    speedMps: 10,
    headingDeg: 90,
    accuracyM: 5,
    timestampMs,
  };
}

function writer() {
  return jest.fn(async (_driveId: string, _fixes: readonly GeoFix[]) => {
    await Promise.resolve();
  });
}

describe('trace buffer', () => {
  it('does not write on each fix', () => {
    const write = writer();
    const buffer = createTraceBuffer(write, () => () => undefined);
    buffer.push('drv', fix(1));
    buffer.push('drv', fix(2));
    buffer.push('drv', fix(3));
    expect(write).not.toHaveBeenCalled();
  });

  it('writes a batch once the count is reached, in order', async () => {
    const write = writer();
    const buffer = createTraceBuffer(write, () => () => undefined);
    for (let i = 1; i <= 8; i += 1) buffer.push('drv', fix(i));
    await buffer.drain();
    expect(write).toHaveBeenCalledTimes(1);
    const batch = write.mock.calls[0]?.[1] ?? [];
    expect(batch.map((row) => row.timestampMs)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ]);
  });

  it('drains a short tail on stop', async () => {
    const write = writer();
    const buffer = createTraceBuffer(write, () => () => undefined);
    buffer.push('drv', fix(1));
    buffer.push('drv', fix(2));
    await buffer.drain();
    expect(write).toHaveBeenCalledTimes(1);
    expect(write.mock.calls[0]?.[1]).toHaveLength(2);
  });

  it('flushes on the timer without blocking push', async () => {
    const timer: { run: (() => void) | null } = { run: null };
    const write = writer();
    const buffer = createTraceBuffer(write, (run) => {
      timer.run = run;
      return () => {
        timer.run = null;
      };
    });
    buffer.push('drv', fix(1));
    expect(write).not.toHaveBeenCalled();
    timer.run?.();
    await Promise.resolve();
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('keeps later batches when a write fails', async () => {
    const write = writer();
    write.mockRejectedValueOnce(new Error('disk'));
    const buffer = createTraceBuffer(write, () => () => undefined);
    for (let i = 1; i <= 8; i += 1) buffer.push('drv', fix(i));
    buffer.push('drv', fix(9));
    await expect(buffer.drain()).resolves.toBeUndefined();
    expect(write).toHaveBeenCalledTimes(2);
    const tail = write.mock.calls[1]?.[1] ?? [];
    expect(tail.map((row) => row.timestampMs)).toEqual([9]);
  });
});
