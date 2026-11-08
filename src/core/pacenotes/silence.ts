import { z } from 'zod';

import type { PaceNote } from '@/core/types';

/**
 * A silenced call is a filter on the route, not an edited note.
 *
 * Assumptions:
 * 1. Note ids are rebuilt on every derive, so a mute is the point on the
 *    centreline plus the kind of call. Grade and wording are not part of it.
 * 2. Kept corners sit at least 30 m apart. A mute matches the note whose apex
 *    is within 20 m, or whose entry-to-exit span still contains that point.
 *    The span is what survives a reverse: the apex slides along the same bend,
 *    and the silenced point stays on the pavement.
 * 3. One mute drops one note: the closest apex among the notes that cover it.
 * 4. Start is the route, not a call geometry invented. It cannot be silenced.
 * 5. Reversing the line measures the same point from the other end and swaps
 *    left and right. Finish stays at the new end.
 */

export const SILENCE_MATCH_M = 20;

const silencedTypeSchema = z.enum([
  'finish',
  'corner',
  'straight',
  'junction',
  'crest',
  'jump',
  'care',
]);

const silencedCallSchema = z.object({
  atDistance: z.number().finite().nonnegative(),
  type: silencedTypeSchema,
  direction: z.enum(['left', 'right', 'straight']).optional(),
});

export type SilencedCall = z.infer<typeof silencedCallSchema>;

export function parseSilencedCalls(raw: unknown): SilencedCall[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const kept: SilencedCall[] = [];
  for (const item of raw) {
    const parsed = silencedCallSchema.safeParse(item);
    if (parsed.success) {
      kept.push(parsed.data);
    }
  }
  return kept;
}

function sameShape(note: PaceNote, call: SilencedCall): boolean {
  return (
    note.type === call.type &&
    (note.direction ?? null) === (call.direction ?? null)
  );
}

/** Metres from the apex when this mute still belongs to the note. */
function coverGap(note: PaceNote, call: SilencedCall): number | null {
  if (!sameShape(note, call)) {
    return null;
  }
  const gap = Math.abs(note.atDistance - call.atDistance);
  const along =
    call.atDistance >= note.entryDistance - SILENCE_MATCH_M &&
    call.atDistance <= note.exitDistance + SILENCE_MATCH_M;
  if (gap <= SILENCE_MATCH_M || along) {
    return gap;
  }
  return null;
}

/** Note ids a mute still covers after the list is derived again. */
export function matchSilenced(
  notes: PaceNote[],
  silenced: SilencedCall[],
): Set<string> {
  const pairs: { gap: number; noteId: string; callIndex: number }[] = [];
  silenced.forEach((call, callIndex) => {
    for (const note of notes) {
      const gap = coverGap(note, call);
      if (gap === null) {
        continue;
      }
      pairs.push({ gap, noteId: note.id, callIndex });
    }
  });
  pairs.sort((a, b) => a.gap - b.gap || a.callIndex - b.callIndex);
  const usedNotes = new Set<string>();
  const usedCalls = new Set<number>();
  for (const pair of pairs) {
    if (usedNotes.has(pair.noteId) || usedCalls.has(pair.callIndex)) {
      continue;
    }
    usedNotes.add(pair.noteId);
    usedCalls.add(pair.callIndex);
  }
  return usedNotes;
}

export function silencedCallFromNote(note: PaceNote): SilencedCall | null {
  const raw = note.direction
    ? {
        atDistance: note.atDistance,
        type: note.type,
        direction: note.direction,
      }
    : { atDistance: note.atDistance, type: note.type };
  const parsed = silencedCallSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

function matchingIndex(silenced: SilencedCall[], note: PaceNote): number {
  let best = -1;
  let bestGap = Number.POSITIVE_INFINITY;
  silenced.forEach((call, index) => {
    const gap = coverGap(note, call);
    if (gap !== null && gap <= bestGap) {
      best = index;
      bestGap = gap;
    }
  });
  return best;
}

/** Drop the mute that covers this note, or add one. Start is unchanged. */
export function toggleSilenced(
  silenced: SilencedCall[],
  note: PaceNote,
): SilencedCall[] {
  const index = matchingIndex(silenced, note);
  if (index >= 0) {
    return silenced.filter((_, i) => i !== index);
  }
  const call = silencedCallFromNote(note);
  if (!call) {
    return silenced;
  }
  return [...silenced, call];
}

function flipDirection(
  direction: SilencedCall['direction'],
): SilencedCall['direction'] {
  if (direction === 'left') return 'right';
  if (direction === 'right') return 'left';
  return direction;
}

/** Same points on the flipped line. */
export function reverseSilenced(
  silenced: SilencedCall[],
  lengthM: number,
): SilencedCall[] {
  if (!Number.isFinite(lengthM) || lengthM <= 0) {
    return silenced;
  }
  return silenced.map((call) => {
    const atDistance =
      call.type === 'finish' ? lengthM : Math.max(0, lengthM - call.atDistance);
    const direction = flipDirection(call.direction);
    return direction
      ? { type: call.type, atDistance, direction }
      : { type: call.type, atDistance };
  });
}
