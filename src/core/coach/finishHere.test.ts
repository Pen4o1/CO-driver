import { finishAlreadySet, stoppedFinish } from './finishHere';

const fix = (lat: number, lng: number) => ({
  lat,
  lng,
  speedMps: 0,
  headingDeg: 0,
  accuracyM: 8,
  timestampMs: 1,
});

describe('stopped finish', () => {
  it('uses the last fix as the place the drive ended', () => {
    expect(stoppedFinish([fix(42, 23), fix(42.1, 23.2)])).toEqual({
      lat: 42.1,
      lng: 23.2,
    });
  });

  it('returns null when the trace is empty or not a real point', () => {
    expect(stoppedFinish([])).toBeNull();
    expect(stoppedFinish([fix(Number.NaN, 23)])).toBeNull();
  });

  it('treats a stop beside the pin as the same finish', () => {
    const end = { lat: 42.7, lng: 23.32 };
    expect(finishAlreadySet(end, { lat: 42.7002, lng: 23.32 })).toBe(true);
    expect(finishAlreadySet(end, { lat: 42.71, lng: 23.32 })).toBe(false);
    expect(finishAlreadySet(null, end)).toBe(false);
  });
});
