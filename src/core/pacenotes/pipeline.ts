import type {
  NoteFilterOptions,
  PaceNote,
  RouteGeometry,
  RouteStep,
} from '@/core/types';

import {
  applyCornerAttributes,
  detectGentleCorners,
  detectStraights,
  dropTightPairs,
} from './attributes';
import { buildNotes } from './buildNotes';
import { detectCornerSpans } from './detectCorners';
import { attachHills } from './detectHills';
import { DEFAULT_NOTE_FILTER, filterNotes } from './filterNotes';
import { gradeCorners } from './grade';
import { mergeJunctions } from './mergeJunctions';
import { resampleCentreline } from './resample';
import { matchSilenced, type SilencedCall } from './silence';
import type { GradeDisagreement } from './types';

export type DeriveResult = {
  notes: PaceNote[];
  /**
   * Unfiltered list with silenced calls already removed.
   * Recce pre-renders chain-radius variants from this.
   */
  rawNotes: PaceNote[];
  /** Calls this filter would speak, which the route has silenced. */
  silencedNotes: PaceNote[];
  disagreements: GradeDisagreement[];
};

export function derivePaceNotes(
  geometry: RouteGeometry,
  steps: RouteStep[] = [],
  filter: NoteFilterOptions = DEFAULT_NOTE_FILTER,
  silenced: SilencedCall[] = [],
): PaceNote[] {
  return derivePaceNotesDetailed(geometry, steps, filter, silenced).notes;
}

export function derivePaceNotesDetailed(
  geometry: RouteGeometry,
  steps: RouteStep[] = [],
  filter: NoteFilterOptions = DEFAULT_NOTE_FILTER,
  silenced: SilencedCall[] = [],
): DeriveResult {
  const line = resampleCentreline(geometry);
  const spans = detectCornerSpans(line);
  const gentle = detectGentleCorners(line, spans);
  const combined = dropTightPairs(
    [...spans, ...gentle].sort((a, b) => a.apexDistance - b.apexDistance),
  );
  const attributed = applyCornerAttributes(line, combined);
  const withHills = attachHills(line, attributed);
  const graded = gradeCorners(withHills);
  const merged = mergeJunctions(geometry, graded, steps);
  const straights = detectStraights(line, merged.corners);
  const built = buildNotes(
    merged.corners,
    straights,
    merged.junctions,
    line.lengthM,
  );
  const mutedIds = matchSilenced(built, silenced);
  const rawNotes =
    mutedIds.size === 0
      ? built
      : built.filter((note) => !mutedIds.has(note.id));
  const called = filterNotes(built, filter);
  return {
    notes: mutedIds.size === 0 ? called : filterNotes(rawNotes, filter),
    rawNotes,
    silencedNotes:
      mutedIds.size === 0 ? [] : called.filter((note) => mutedIds.has(note.id)),
    disagreements: merged.disagreements,
  };
}
