import { RESAMPLE_M } from '../constants';
import { resampleCentreline } from '../resample';
import { makeArc, withElevation } from '../__fixtures__/builders';

describe('resampleCentreline', () => {
  it('samples at ~5 m and produces finite curvature', () => {
    const line = resampleCentreline(makeArc({ radiusM: 40, sweepDeg: 90 }));
    expect(line.dsM).toBe(RESAMPLE_M);
    expect(line.coords.length).toBeGreaterThan(10);
    for (let i = 1; i < line.coords.length; i += 1) {
      const step = line.cumulative[i] - line.cumulative[i - 1];
      expect(step).toBeGreaterThan(0);
      expect(step).toBeLessThan(RESAMPLE_M * 2.5);
    }
    for (const k of line.curvaturePerM) {
      expect(Number.isFinite(k)).toBe(true);
    }
  });

  it('right turns have positive mean curvature', () => {
    const line = resampleCentreline(
      makeArc({ radiusM: 40, sweepDeg: 180, direction: 'right' }),
    );
    let sum = 0;
    for (const d of line.dThetaDeg) sum += d;
    expect(sum).toBeGreaterThan(90);
  });

  it('leaves elevation null, and otherwise samples it on the same centreline', () => {
    expect(
      resampleCentreline(makeArc({ radiusM: 40, sweepDeg: 90 })).elevationM,
    ).toBeNull();
    const line = resampleCentreline(
      withElevation(
        makeArc({ radiusM: 40, sweepDeg: 90, leadM: 100 }),
        (d) => d,
      ),
    );
    expect(line.elevationM?.length).toBe(line.coords.length);
    const mid = Math.floor(line.coords.length / 2);
    expect(line.elevationM?.[mid]).toBeCloseTo(line.cumulative[mid], 0);
  });
});
