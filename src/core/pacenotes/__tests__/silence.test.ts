import type { PaceNote, RouteCandidate } from '@/core/types';
import { reverseCandidate } from '@/core/tracks';

import { makeArc } from '../__fixtures__/builders';
import { DEFAULT_NOTE_FILTER, filterNotes } from '../filterNotes';
import { derivePaceNotesDetailed } from '../pipeline';
import {
  matchSilenced,
  parseSilencedCalls,
  reverseSilenced,
  silencedCallFromNote,
  toggleSilenced,
  SILENCE_MATCH_M,
  type SilencedCall,
} from '../silence';

function stub(
  partial: Partial<PaceNote> & Pick<PaceNote, 'id' | 'type'>,
): PaceNote {
  return {
    modifiers: [],
    chain: null,
    atDistance: 0,
    entryDistance: 0,
    exitDistance: 0,
    distanceFromPrevious: 0,
    severity: 0,
    spokenFull: '',
    spokenShort: '',
    ...partial,
  };
}

function mainCorner(notes: PaceNote[]): PaceNote {
  const corners = notes.filter((note) => note.type === 'corner');
  expect(corners.length).toBeGreaterThanOrEqual(1);
  return corners.reduce((best, note) =>
    Math.abs(note.totalAngleDeg ?? 0) > Math.abs(best.totalAngleDeg ?? 0)
      ? note
      : best,
  );
}

const filter = { ...DEFAULT_NOTE_FILTER, includeStraights: false };

describe('matchSilenced', () => {
  const left = stub({
    id: 'pn:corner:100:left6',
    type: 'corner',
    direction: 'left',
    grade: 6,
    atDistance: 100,
  });
  const right = stub({
    id: 'pn:corner:100:right4',
    type: 'corner',
    direction: 'right',
    grade: 4,
    atDistance: 100,
  });
  const later = stub({
    id: 'pn:corner:180:left3',
    type: 'corner',
    direction: 'left',
    grade: 3,
    atDistance: 180,
    entryDistance: 160,
    exitDistance: 200,
  });

  it('drops the closest same call and leaves the opposite direction', () => {
    const silenced = [silencedCallFromNote(left)!];
    const ids = matchSilenced([left, right, later], silenced);
    expect([...ids]).toEqual([left.id]);
  });

  it('follows an apex that moved, and ignores a regenerated id', () => {
    const moved = {
      ...left,
      id: 'pn:corner:112:left5',
      grade: 5 as const,
      atDistance: 112,
    };
    expect(
      matchSilenced([moved], [silencedCallFromNote(left)!]).has(moved.id),
    ).toBe(true);
    const gone = { ...moved, atDistance: 100 + SILENCE_MATCH_M + 1 };
    expect(matchSilenced([gone], [silencedCallFromNote(left)!]).size).toBe(0);
  });

  it('matches the bend that still contains the point', () => {
    const bend = stub({
      id: 'bend',
      type: 'corner',
      direction: 'left',
      atDistance: 260,
      entryDistance: 80,
      exitDistance: 300,
    });
    const other = stub({
      id: 'other',
      type: 'corner',
      direction: 'left',
      atDistance: 40,
      entryDistance: 20,
      exitDistance: 55,
    });
    const ids = matchSilenced(
      [bend, other],
      [{ atDistance: 99, type: 'corner', direction: 'left' }],
    );
    expect([...ids]).toEqual(['bend']);
  });

  it('gives one mute to one note when two sit inside the window', () => {
    const near = stub({
      id: 'near',
      type: 'corner',
      direction: 'left',
      atDistance: 100,
    });
    const other = stub({
      id: 'other',
      type: 'corner',
      direction: 'left',
      atDistance: 118,
    });
    const ids = matchSilenced(
      [near, other],
      [{ atDistance: 112, type: 'corner', direction: 'left' }],
    );
    expect([...ids]).toEqual(['other']);
  });

  it('recomputes the gap across the silenced kink', () => {
    const notes = [
      stub({ id: 's', type: 'start', atDistance: 0 }),
      left,
      later,
      stub({ id: 'f', type: 'finish', atDistance: 500 }),
    ];
    const ids = matchSilenced(notes, [silencedCallFromNote(left)!]);
    const audible = filterNotes(
      notes.filter((note) => !ids.has(note.id)),
      filter,
    );
    const kept = audible.find((note) => note.id === later.id);
    expect(kept?.distanceFromPrevious).toBe(180);
    expect(kept?.spokenShort).toContain('150');
    expect(audible.map((note) => note.id)).not.toContain(left.id);
  });
});

describe('toggleSilenced', () => {
  it('refuses the start and restores a silenced corner', () => {
    const start = stub({ id: 's', type: 'start', atDistance: 0 });
    const corner = stub({
      id: 'c',
      type: 'corner',
      direction: 'right',
      grade: 4,
      atDistance: 240,
    });
    expect(toggleSilenced([], start)).toEqual([]);
    const once = toggleSilenced([], corner);
    expect(once).toEqual([
      { atDistance: 240, type: 'corner', direction: 'right' },
    ]);
    const moved = { ...corner, id: 'c2', atDistance: 252 };
    expect(toggleSilenced(once, moved)).toEqual([]);
  });
});

describe('reverseSilenced', () => {
  it('measures from the other end and swaps left and right', () => {
    const calls: SilencedCall[] = [
      { atDistance: 100, type: 'corner', direction: 'left' },
      { atDistance: 1000, type: 'finish' },
    ];
    expect(reverseSilenced(calls, 1000)).toEqual([
      { atDistance: 900, type: 'corner', direction: 'right' },
      { atDistance: 1000, type: 'finish' },
    ]);
    expect(reverseSilenced(reverseSilenced(calls, 1000), 1000)).toEqual(calls);
  });
});

describe('parseSilencedCalls', () => {
  it('keeps valid mutes and drops a start or a broken record', () => {
    expect(
      parseSilencedCalls([
        { atDistance: 10, type: 'start' },
        { atDistance: 40, type: 'corner', direction: 'left' },
        { atDistance: -1, type: 'corner' },
      ]),
    ).toEqual([{ atDistance: 40, type: 'corner', direction: 'left' }]);
    expect(parseSilencedCalls({ atDistance: 1 })).toEqual([]);
  });
});

describe('derivePaceNotesDetailed silence', () => {
  const geometry = makeArc({ radiusM: 130, sweepDeg: 90, direction: 'right' });

  it('drops the kink from the drive list and keeps it on the sheet', () => {
    const first = derivePaceNotesDetailed(geometry, [], filter);
    const corner = mainCorner(first.notes);
    const silenced = [silencedCallFromNote(corner)!];
    const dropped = derivePaceNotesDetailed(geometry, [], filter, silenced);
    expect(dropped.notes.map((note) => note.id)).not.toContain(corner.id);
    expect(dropped.rawNotes.map((note) => note.id)).not.toContain(corner.id);
    expect(dropped.silencedNotes.map((note) => note.id)).toContain(corner.id);
  });

  it('survives a tighter card and comes back silenced when the card opens', () => {
    const first = derivePaceNotesDetailed(geometry, [], filter);
    const corner = mainCorner(first.notes);
    expect(corner.grade).toBe(4);
    const silenced = [silencedCallFromNote(corner)!];
    const tight = derivePaceNotesDetailed(
      geometry,
      [],
      { ...filter, minGradeToCall: 3 },
      silenced,
    );
    expect(tight.notes.map((note) => note.id)).not.toContain(corner.id);
    expect(tight.silencedNotes.map((note) => note.id)).not.toContain(corner.id);
    const open = derivePaceNotesDetailed(geometry, [], filter, silenced);
    expect(open.notes.map((note) => note.id)).not.toContain(corner.id);
    expect(open.silencedNotes.map((note) => note.id)).toContain(corner.id);
  });

  it('stays silent after the line is reversed', () => {
    const outbound = derivePaceNotesDetailed(geometry, [], filter);
    const corner = mainCorner(outbound.notes);
    const silenced = [silencedCallFromNote(corner)!];
    const candidate: RouteCandidate = {
      id: 'out',
      providerId: 'gpx',
      geometry,
      steps: [],
      breakdown: {
        score: 1,
        lengthM: geometry.lengthM,
        durationS: 1,
        curvatureDegPerKm: 1,
        hairpinCount: 0,
        turnDensityPerKm: 1,
        motorwayShare: null,
        lowSpeedRoadShare: null,
        elevationVariationM: null,
        tags: [],
      },
      fastestDurationS: 1,
      profileId: 'twist',
      waypointsUsed: [],
      ascentM: null,
      descentM: null,
      roadShares: {
        motorwayShare: null,
        lowSpeedRoadShare: null,
        streetShare: null,
        unpavedShare: null,
      },
    };
    const home = reverseCandidate(candidate);
    const derived = derivePaceNotesDetailed(
      home.geometry,
      home.steps,
      filter,
      reverseSilenced(silenced, geometry.lengthM),
    );
    const main = mainCorner([...derived.notes, ...derived.silencedNotes]);
    expect(main.direction).toBe('left');
    expect(derived.notes.map((note) => note.id)).not.toContain(main.id);
    expect(derived.silencedNotes.map((note) => note.id)).toContain(main.id);
  });
});
