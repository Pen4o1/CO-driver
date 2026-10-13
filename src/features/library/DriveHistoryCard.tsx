import { Pressable, StyleSheet, Text, View } from 'react-native';

import { resumeBlockReason } from '@/core/coach';
import type { LatLng } from '@/core/types';
import {
  formatDrivenDistance,
  formatDuration,
  formatSpeed,
  type UnitSystem,
} from '@/core/units';
import { RouteSparkline } from '@/features/routing/builder/RouteSparkline';
import type { DriveHistoryRow } from '@/features/storage';
import { Card } from '@/ui/Card';
import { colors, space, type } from '@/ui/theme';

import { SelectMark } from './SelectMark';

type Props = {
  drive: DriveHistoryRow;
  units: UnitSystem;
  onOpen: () => void;
  onResume?: () => void;
  selecting?: boolean;
  selected?: boolean;
  onToggle?: () => void;
};

function coordsFromGeometryJson(raw: string | null): LatLng[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as { coords?: LatLng[] };
    return parsed.coords ?? [];
  } catch {
    return [];
  }
}

export function DriveHistoryCard({
  drive,
  units,
  onOpen,
  onResume,
  selecting = false,
  selected = false,
  onToggle,
}: Props) {
  const coords = coordsFromGeometryJson(drive.geometryJson);
  const when = new Date(drive.startedAt).toISOString().slice(0, 16);
  const avg = drive.stats?.avgSpeedMps ?? 0;
  const max = drive.stats?.maxSpeedMps ?? 0;
  const routeLengthM =
    drive.stats?.routeLengthM && drive.stats.routeLengthM > 0
      ? drive.stats.routeLengthM
      : drive.routeLengthM;
  const parts = [
    when.replace('T', ' '),
    formatDrivenDistance(drive.distanceM, routeLengthM, units),
    drive.durationS > 0 ? formatDuration(drive.durationS) : null,
    avg > 0 ? `${formatSpeed(avg, units)} avg` : null,
    max > 0 ? `${formatSpeed(max, units)} max` : null,
  ].filter((part): part is string => Boolean(part));
  const canResume =
    !selecting &&
    onResume != null &&
    resumeBlockReason({
      distanceM: drive.distanceM,
      durationS: drive.durationS,
      routeLengthM: drive.routeLengthM,
      recordedLengthM: drive.stats?.routeLengthM,
    }) == null;
  return (
    <Card style={styles.card}>
      <Pressable
        accessibilityLabel={`${drive.routeName}, ${parts.join(', ')}${canResume ? ', can resume' : ''}`}
        accessibilityRole={selecting ? 'checkbox' : 'button'}
        accessibilityState={selecting ? { checked: selected } : undefined}
        onPress={selecting ? onToggle : onOpen}
        style={styles.main}
      >
        {selecting ? <SelectMark selected={selected} /> : null}
        <RouteSparkline coords={coords} width={96} height={36} />
        <View style={styles.body}>
          <Text style={styles.name}>{drive.routeName}</Text>
          <Text style={styles.meta}>{parts.join(' · ')}</Text>
        </View>
      </Pressable>
      {canResume ? (
        <Pressable
          accessibilityLabel={`Resume ${drive.routeName}`}
          accessibilityRole="button"
          onPress={onResume}
          hitSlop={8}
          style={styles.resume}
        >
          <Text style={styles.resumeLabel}>Resume</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  body: { flex: 1, gap: 2 },
  name: { color: colors.text, fontWeight: '700', fontSize: type.body },
  meta: { color: colors.muted, fontSize: type.caption },
  resume: {
    minHeight: 44,
    minWidth: 72,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.sm,
  },
  resumeLabel: { color: colors.accent, fontWeight: '800', fontSize: type.body },
});
