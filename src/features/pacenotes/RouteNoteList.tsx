import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import type { PaceNote } from '@/core/types';
import { formatLengthM, type UnitSystem } from '@/core/units';
import { DirectionArrow } from '@/ui/DirectionArrow';
import { GradeBadge } from '@/ui/GradeBadge';
import { colors, space, type } from '@/ui/theme';

type Row = {
  note: PaceNote;
  silenced: boolean;
};

type Props = {
  notes: PaceNote[];
  /** Calls dropped by a per-note mute. Shown dimmed so they can be heard again. */
  silencedNotes?: PaceNote[];
  units: UnitSystem;
  playingId: string | null;
  /** Fixed list height. Omit when a parent sheet scrolls the rows. */
  height?: number;
  onPlay: (note: PaceNote) => void;
  /** Absent on lists that only preview. Start has no control. */
  onSilence?: (note: PaceNote) => void;
};

function sheetRows(notes: PaceNote[], silencedNotes: PaceNote[]): Row[] {
  return [
    ...notes.map((note) => ({ note, silenced: false })),
    ...silencedNotes.map((note) => ({ note, silenced: true })),
  ].sort(
    (a, b) =>
      a.note.atDistance - b.note.atDistance ||
      a.note.id.localeCompare(b.note.id),
  );
}

export function RouteNoteList({
  notes,
  silencedNotes = [],
  units,
  playingId,
  height,
  onPlay,
  onSilence,
}: Props) {
  const rows = sheetRows(notes, silencedNotes);
  if (rows.length === 0) {
    return (
      <View style={[styles.empty, height == null ? null : { height }]}>
        <Text style={styles.emptyText}>No calls at this card.</Text>
      </View>
    );
  }
  if (height == null) {
    return (
      <View style={styles.list}>
        {rows.map((row) => (
          <NoteRow
            key={row.note.id}
            row={row}
            units={units}
            playing={playingId === row.note.id}
            onPlay={onPlay}
            onSilence={onSilence}
          />
        ))}
      </View>
    );
  }
  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.note.id}
      style={{ height }}
      contentContainerStyle={styles.list}
      renderItem={({ item }) => (
        <NoteRow
          row={item}
          units={units}
          playing={playingId === item.note.id}
          onPlay={onPlay}
          onSilence={onSilence}
        />
      )}
    />
  );
}

function NoteRow({
  row,
  units,
  playing,
  onPlay,
  onSilence,
}: {
  row: Row;
  units: UnitSystem;
  playing: boolean;
  onPlay: (note: PaceNote) => void;
  onSilence?: (note: PaceNote) => void;
}) {
  const { note, silenced } = row;
  const spoken =
    note.spokenShort.length > 0 ? note.spokenShort : note.spokenFull;
  const distance = silenced
    ? 'Off'
    : formatLengthM(note.distanceFromPrevious, units);
  const canSilence = onSilence != null && note.type !== 'start';
  return (
    <View style={[styles.row, playing && styles.playing]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Play ${spoken}`}
        onPress={() => onPlay(note)}
        style={[styles.play, silenced && styles.dimmed]}
      >
        {note.grade ? (
          <GradeBadge grade={note.grade} size="md" />
        ) : (
          <View style={styles.kind}>
            <Text style={styles.kindText}>{note.type}</Text>
          </View>
        )}
        <DirectionArrow direction={note.direction} size="md" />
        <View style={styles.copy}>
          <Text style={styles.distance}>{distance}</Text>
          <Text numberOfLines={2} style={styles.spoken}>
            {spoken}
          </Text>
        </View>
      </Pressable>
      {canSilence ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={silenced ? `Hear ${spoken}` : `Silence ${spoken}`}
          hitSlop={8}
          onPress={() => onSilence(note)}
          style={styles.silence}
        >
          <Text style={[styles.silenceText, silenced && styles.hearText]}>
            {silenced ? 'Hear' : 'Silence'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.xs, paddingBottom: space.xs },
  empty: { alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: colors.muted, fontSize: type.caption },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: 56,
    paddingVertical: space.xs,
    paddingLeft: space.sm,
    paddingRight: space.xs,
    borderRadius: 14,
    backgroundColor: colors.surfaceRaised,
  },
  playing: { borderWidth: 1, borderColor: colors.accent },
  play: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  dimmed: { opacity: 0.45 },
  copy: { flex: 1, gap: 2 },
  distance: {
    color: colors.muted,
    fontSize: type.caption,
    fontWeight: '700',
  },
  spoken: { color: colors.text, fontSize: type.body, fontWeight: '600' },
  kind: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kindText: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  silence: {
    minHeight: 44,
    minWidth: 64,
    paddingHorizontal: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  silenceText: {
    color: colors.muted,
    fontSize: type.caption,
    fontWeight: '700',
  },
  hearText: { color: colors.accent },
});
