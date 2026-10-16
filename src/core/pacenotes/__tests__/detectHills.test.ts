import { buildRouteGeometry } from '@/core/geo/buildGeometry';
import { destinationPoint } from '@/core/geo/destination';
import type { RouteGeometry } from '@/core/types';

import { makeArc, makeChicane, withElevation } from '../__fixtures__/builders';
import { detectCornerSpans } from '../detectCorners';
import { attachHills, detectHills } from '../detectHills';
import { DEFAULT_NOTE_FILTER } from '../filterNotes';
import { derivePaceNotes, derivePaceNotesDetailed } from '../pipeline';
import { resampleCentreline } from '../resample';

const ORIGIN = { lat: 42.7, lng: 23.32 };

function straight(lengthM: number): RouteGeometry {
  const stepM = 5;
  const n = Math.round(lengthM / stepM);
  const coords = [ORIGIN];
  let pos = ORIGIN;
  for (let i = 0; i < n; i += 1) {
    pos = destinationPoint(pos, 0, stepM);
    coords.push(pos);
  }
  return buildRouteGeometry(coords, null);
}

function crestAt(apexM: number, riseM = 8, sideM = 55) {
  return (distanceM: number) => {
    const offsetM = Math.abs(distanceM - apexM);
    if (offsetM >= sideM) {
      return 100;
    }
    return 100 + riseM * (1 - offsetM / sideM);
  };
}

function ramp(fromM: number, toM: number, dropM: number, baseM = 200) {
  return (distanceM: number) => {
    if (distanceM <= fromM) {
      return baseM;
    }
    if (distanceM >= toM) {
      return baseM - dropM;
    }
    const t = (distanceM - fromM) / (toM - fromM);
    return baseM - dropM * t;
  };
}

function arcWithLead(leadM: number) {
  const flat = makeArc({
    radiusM: 35,
    sweepDeg: 110,
    direction: 'right',
    leadM,
  });
  const corner = detectCornerSpans(resampleCentreline(flat))[0];
  if (!corner) {
    throw new Error('fixture produced no corner');
  }
  return { flat, corner };
}

describe('detectHills', () => {
  it('returns nothing when the centreline has no elevation', () => {
    const line = resampleCentreline(straight(400));
    expect(line.elevationM).toBeNull();
    expect(detectHills(line)).toEqual([]);
  });

  it('finds a crest on the centreline and leaves it unattached when no corner is near', () => {
    const geometry = withElevation(straight(400), crestAt(180));
    const line = resampleCentreline(geometry);
    const hills = detectHills(line);
    const crest = hills.find((hill) => hill.kind === 'crest');
    expect(crest).toBeDefined();
    expect(Math.abs((crest?.atDistance ?? 0) - 180)).toBeLessThan(20);
    expect(crest?.reliefM).toBeGreaterThanOrEqual(3);
    const samples = Array.from(line.cumulative);
    expect(samples).toContain(crest?.atDistance);
    const corners = attachHills(line, detectCornerSpans(line));
    expect(corners.every((corner) => !corner.overCrest)).toBe(true);
  });

  it('attaches a crest whose high point is inside the corner', () => {
    const { flat, corner } = arcWithLead(180);
    const line = resampleCentreline(
      withElevation(flat, crestAt(corner.apexDistance, 8, 50)),
    );
    const attached = attachHills(line, detectCornerSpans(line));
    expect(attached[0]?.overCrest).toBe(true);
    expect(attached[0]?.downhill).toBe(false);
  });

  it('attaches a crest in the approach to the corner it leads into', () => {
    const { flat, corner } = arcWithLead(260);
    const apexM = corner.entryDistance - 35;
    const line = resampleCentreline(withElevation(flat, crestAt(apexM)));
    const attached = attachHills(line, detectCornerSpans(line));
    expect(attached[0]?.overCrest).toBe(true);
    expect(attached.slice(1).every((item) => !item.overCrest)).toBe(true);
    expect(attached.every((item) => !item.downhill)).toBe(true);
  });

  it('does not give a far crest to a later corner', () => {
    const { flat, corner } = arcWithLead(280);
    const apexM = 80;
    expect(corner.entryDistance - apexM).toBeGreaterThan(60);
    const line = resampleCentreline(withElevation(flat, crestAt(apexM)));
    const attached = attachHills(line, detectCornerSpans(line));
    expect(detectHills(line).some((hill) => hill.kind === 'crest')).toBe(true);
    expect(attached.every((item) => !item.overCrest)).toBe(true);
  });

  it('gives the crest in a gap to the following corner', () => {
    const flat = makeChicane({
      gapM: 40,
      leadM: 90,
      radiusM: 30,
      sweepDeg: 80,
    });
    const spans = detectCornerSpans(resampleCentreline(flat));
    expect(spans.length).toBeGreaterThanOrEqual(2);
    const gapStart = spans[0].exitDistance;
    const gapEnd = spans[1].entryDistance;
    expect(gapEnd).toBeGreaterThan(gapStart);
    const apexM = (gapStart + gapEnd) / 2;
    const line = resampleCentreline(withElevation(flat, crestAt(apexM, 8, 40)));
    const attached = attachHills(line, detectCornerSpans(line));
    expect(attached[1]?.overCrest).toBe(true);
    expect(attached[0]?.overCrest).toBe(false);
  });

  it('marks downhill when the apex sits on a sustained descent', () => {
    const { flat, corner } = arcWithLead(180);
    const fromM = Math.max(0, corner.entryDistance - 40);
    const toM = corner.exitDistance + 140;
    const line = resampleCentreline(withElevation(flat, ramp(fromM, toM, 14)));
    const attached = attachHills(line, detectCornerSpans(line));
    expect(attached[0]?.downhill).toBe(true);
    expect(attached[0]?.overCrest).toBe(false);
    expect(detectHills(line).some((hill) => hill.kind === 'descent')).toBe(
      true,
    );
  });

  it('ignores a short dip and a steady climb', () => {
    const { flat, corner } = arcWithLead(180);
    const dip = withElevation(
      flat,
      ramp(corner.apexDistance - 15, corner.apexDistance + 15, 3, 100),
    );
    const dipLine = resampleCentreline(dip);
    expect(detectHills(dipLine)).toEqual([]);

    const climb = withElevation(flat, (distanceM) => 100 + distanceM * 0.04);
    const climbLine = resampleCentreline(climb);
    const attached = attachHills(climbLine, detectCornerSpans(climbLine));
    expect(attached.every((item) => !item.downhill && !item.overCrest)).toBe(
      true,
    );
  });
});

describe('hill calls', () => {
  it('speaks over crest and downhill with the corner', () => {
    const { flat, corner } = arcWithLead(260);
    const notes = derivePaceNotes(
      withElevation(flat, crestAt(corner.entryDistance - 35)),
      [],
      {
        ...DEFAULT_NOTE_FILTER,
        includeStraights: false,
        verbosity: 'standard',
      },
    );
    const called = notes.find((note) => note.type === 'corner');
    expect(called?.modifiers).toContain('over-crest');
    expect(called?.spokenShort).toContain('over crest');
    expect(called?.spokenFull).toContain('over crest');

    const descent = derivePaceNotes(
      withElevation(
        flat,
        ramp(
          Math.max(0, corner.entryDistance - 40),
          corner.exitDistance + 140,
          14,
        ),
      ),
      [],
      { ...DEFAULT_NOTE_FILTER, includeStraights: false, verbosity: 'terse' },
    );
    const down = descent.find((note) => note.type === 'corner');
    expect(down?.modifiers).toContain('downhill');
    expect(down?.spokenShort).toContain('downhill');
  });

  it('drops over crest from the call when crests are off', () => {
    const { flat, corner } = arcWithLead(260);
    const geometry = withElevation(flat, crestAt(corner.entryDistance - 35));
    const { rawNotes, notes } = derivePaceNotesDetailed(geometry, [], {
      ...DEFAULT_NOTE_FILTER,
      includeStraights: false,
      includeCrests: false,
      verbosity: 'standard',
    });
    const raw = rawNotes.find((note) => note.type === 'corner');
    const called = notes.find((note) => note.type === 'corner');
    expect(raw?.modifiers).toContain('over-crest');
    expect(called?.spokenShort ?? '').not.toContain('over crest');
  });
});
