import { driveStats } from '../stats';
import { engineFrom, resumeEngine, updateEngine } from '../engine';
import { resumeBlockReason, resumeDistanceM } from '../resume';
import { primaryTriggerM } from '../timing';
import { cornerNote, FILTER, fixAt, straightGeometry } from './helpers';

const SPEED = 100 / 3.6;

describe('resume a stopped drive', () => {
  const geometry = straightGeometry(2000);
  const passed = cornerNote('passed', 400, 2);
  const ahead = cornerNote('ahead', 1600, 2);

  function resumedAt(distanceM: number) {
    return resumeEngine(engineFrom(geometry, [passed, ahead], FILTER), {
      distanceAlongM: distanceM,
      durationS: 100,
      movingTimeS: 80,
      maxSpeedMps: 20,
      resumedAtMs: 5_000_000,
    });
  }

  it('does not replay a corner already left behind', () => {
    const state = resumedAt(500);
    const settled = updateEngine(
      state,
      fixAt(geometry, 500, 0, 9_000_000),
      9_000_000,
    );
    expect(settled.output.actions).toHaveLength(0);
    expect(settled.state.movingMs).toBe(80_000);
    const roll = updateEngine(
      settled.state,
      fixAt(geometry, 560, SPEED, 9_001_000),
      9_001_000,
    );
    expect(
      roll.output.actions.some(
        (action) => action.kind === 'speak' && action.noteId === 'passed',
      ),
    ).toBe(false);
  });

  it('calls the next corner and skips the break in the clock', () => {
    let state = resumedAt(500);
    state = updateEngine(
      state,
      fixAt(geometry, 500, 0, 5_000_000),
      5_000_000,
    ).state;
    const trigger = primaryTriggerM(ahead, SPEED);
    let now = 5_001_000;
    let spokeAhead = false;
    let spokePassed = false;
    for (let distance = 580; distance <= trigger + 80; distance += 80) {
      const result = updateEngine(
        state,
        fixAt(geometry, distance, SPEED, now),
        now,
      );
      state = result.state;
      now += 1000;
      if (
        result.output.actions.some(
          (action) => action.kind === 'speak' && action.noteId === 'ahead',
        )
      ) {
        spokeAhead = true;
      }
      if (
        result.output.actions.some(
          (action) => action.kind === 'speak' && action.noteId === 'passed',
        )
      ) {
        spokePassed = true;
      }
    }
    expect(spokePassed).toBe(false);
    expect(spokeAhead).toBe(true);
    const stats = driveStats(state, 5_010_000);
    expect(stats.durationS).toBe(110);
    expect(stats.movingTimeS).toBeGreaterThanOrEqual(80);
    expect(stats.maxSpeedMps).toBeGreaterThanOrEqual(20);
    expect(stats.distanceM).toBeGreaterThan(500);
  });

  it('snaps forward along the route without speaking the corners in between', () => {
    const state = resumedAt(100);
    const jumped = updateEngine(
      state,
      fixAt(geometry, 1500, SPEED, 8_000_000),
      8_000_000,
    );
    expect(jumped.output.actions).toHaveLength(0);
    expect(jumped.state.distanceAlongM).toBeGreaterThan(1400);
    const next = updateEngine(
      jumped.state,
      fixAt(geometry, jumped.state.distanceAlongM + 15, SPEED, 8_001_000),
      8_001_000,
    );
    expect(
      next.output.actions.some(
        (action) => action.kind === 'speak' && action.noteId === 'passed',
      ),
    ).toBe(false);
    expect(
      next.output.actions.some(
        (action) => action.kind === 'speak' && action.noteId === 'ahead',
      ),
    ).toBe(true);
  });

  it('keeps progress from the furthest on-route fix', () => {
    const fixes = [
      fixAt(geometry, 200, 10, 1_000),
      fixAt(geometry, 900, 10, 20_000),
    ];
    expect(resumeDistanceM(400, fixes, geometry)).toBeGreaterThan(850);
    expect(resumeDistanceM(1200, fixes, geometry)).toBe(1200);
  });
});

describe('resume eligibility', () => {
  it('allows a stopped drive on the same road', () => {
    expect(
      resumeBlockReason({
        distanceM: 400,
        durationS: 80,
        routeLengthM: 2000,
        recordedLengthM: 2000,
      }),
    ).toBeNull();
  });

  it('refuses a finished drive, a deleted route, an edit, and an empty start', () => {
    expect(
      resumeBlockReason({
        distanceM: 1990,
        durationS: 80,
        routeLengthM: 2000,
        recordedLengthM: 2000,
      }),
    ).toBe('finished');
    expect(
      resumeBlockReason({
        distanceM: 400,
        durationS: 80,
        routeLengthM: null,
      }),
    ).toBe('no-route');
    expect(
      resumeBlockReason({
        distanceM: 400,
        durationS: 80,
        routeLengthM: 2000,
        recordedLengthM: 3200,
      }),
    ).toBe('route-changed');
    expect(
      resumeBlockReason({
        distanceM: 0,
        durationS: 0,
        routeLengthM: 2000,
      }),
    ).toBe('not-started');
  });
});
