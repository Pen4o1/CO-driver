import { useEffect, useState } from 'react';
import {
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { DriveStats } from '@/core/coach';
import type { GeoFix, RouteGeometry, TurnGrade } from '@/core/types';
import { formatSpeed, type UnitSystem } from '@/core/units';
import { RouteMap } from '@/features/maps/RouteMap';
import { SpeedLegend } from '@/features/maps/SpeedTrace';
import { CornerLegend } from '@/features/routing/builder/CornerLegend';
import { GRADE_NAME } from '@/ui/GradeBadge';
import { Sheet } from '@/ui/Sheet';
import { colors, gradeColor, space, type } from '@/ui/theme';

import { DriveStatGrid, useDriveSpeedTrace } from './DriveSummaryCard';

const GRADES: TurnGrade[] = [1, 2, 3, 4, 5, 6];

type Props = {
  geometry: RouteGeometry | null;
  stats: DriveStats;
  units: UnitSystem;
  fixes: GeoFix[];
  onClose: () => void;
};

function fastLabel(stats: DriveStats, units: UnitSystem): string {
  const speed = stats.maxSpeedMps;
  if (speed == null || !Number.isFinite(speed) || speed <= 0) return 'Fast';
  return formatSpeed(speed, units);
}

function KeyDot({
  color,
  label,
  bordered = false,
}: {
  color: string;
  label: string;
  bordered?: boolean;
}) {
  return (
    <View style={styles.keyItem}>
      <View
        style={[
          styles.dot,
          { backgroundColor: color },
          bordered ? styles.dotBorder : null,
        ]}
      />
      <Text style={styles.keyLabel}>{label}</Text>
    </View>
  );
}

export function DriveMapView({
  geometry,
  stats,
  units,
  fixes,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const speedTrace = useDriveSpeedTrace(fixes, units);
  const showSpeed = (speedTrace?.segments.length ?? 0) > 0;
  const [collapsed, setCollapsed] = useState(false);
  const [sheetHeight, setSheetHeight] = useState(0);
  const start = geometry?.coords[0] ?? null;
  const end = geometry
    ? (geometry.coords[geometry.coords.length - 1] ?? null)
    : null;

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  const peek = (
    <View style={styles.peek}>
      {showSpeed ? (
        <SpeedLegend fastLabel={fastLabel(stats, units)} />
      ) : (
        <View style={styles.peekBlock}>
          <Text style={styles.section}>Planned route</Text>
          <CornerLegend />
        </View>
      )}
      <View style={styles.keys}>
        {showSpeed ? (
          <>
            <KeyDot color="#F43F5E" label="Peak" />
            <KeyDot color={colors.surfaceRaised} label="Brake" bordered />
          </>
        ) : null}
        {start ? <KeyDot color={colors.pinStart} label="Start" /> : null}
        {end ? <KeyDot color={colors.pinEnd} label="Finish" /> : null}
      </View>
    </View>
  );

  return (
    <View style={styles.screen}>
      <RouteMap
        start={start}
        end={end}
        geometry={geometry}
        heat={!showSpeed}
        speedTrace={speedTrace}
        interactivePins={false}
        androidView="texture"
        bottomInset={sheetHeight > 0 ? sheetHeight : 200}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close map"
        onPress={onClose}
        hitSlop={8}
        style={[styles.close, { top: insets.top + space.sm }]}
      >
        <Text style={styles.closeMark}>‹</Text>
      </Pressable>
      <View style={styles.sheetHost}>
        <Sheet
          maxHeight={Math.round(height * 0.72)}
          paddingBottom={Math.max(insets.bottom, space.md)}
          peek={peek}
          collapsed={collapsed}
          onCollapsedChange={setCollapsed}
          onSettledHeight={(next) =>
            setSheetHeight((prev) => (prev === next ? prev : next))
          }
          expandLabel="Details"
          collapseLabel="Map"
          dragHint="Drag up for the drive details. Drag down to look around the map."
        >
          <Text style={styles.caption}>
            {showSpeed
              ? 'The line is coloured by your speed on this drive, from the slowest stretch to the fastest. Peak is the fastest point. Brake is the biggest slowdown.'
              : 'No GPS trace was saved, so this is the route you set out to drive. Redder means a tighter corner.'}
          </Text>
          <DriveStatGrid geometry={geometry} stats={stats} units={units} />
          <Text style={styles.section}>Corners reached</Text>
          <View style={styles.grades}>
            {GRADES.map((grade) => (
              <View key={grade} style={styles.grade}>
                <Text style={[styles.gradeDigit, { color: gradeColor[grade] }]}>
                  {grade}
                </Text>
                <Text style={styles.gradeCount}>
                  {stats.cornersByGrade[grade]}
                </Text>
                <Text style={styles.gradeName} numberOfLines={2}>
                  {GRADE_NAME[grade]}
                </Text>
              </View>
            ))}
          </View>
          <Text style={styles.caption}>
            Hairpins driven {stats.hairpinsHit}
          </Text>
        </Sheet>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  close: {
    position: 'absolute',
    zIndex: 3,
    elevation: 12,
    left: space.md,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(11, 13, 16, 0.86)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeMark: {
    color: colors.text,
    fontSize: 32,
    lineHeight: 36,
    fontWeight: '500',
    marginTop: -2,
  },
  sheetHost: {
    position: 'absolute',
    zIndex: 2,
    elevation: 8,
    left: 0,
    right: 0,
    bottom: 0,
  },
  peek: { gap: space.sm },
  peekBlock: { gap: space.xs },
  keys: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  keyItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotBorder: { borderWidth: 1, borderColor: colors.border },
  keyLabel: { color: colors.muted, fontSize: type.caption, fontWeight: '700' },
  section: { color: colors.text, fontSize: type.body, fontWeight: '700' },
  caption: { color: colors.muted, fontSize: type.caption },
  grades: { flexDirection: 'row', gap: 4 },
  grade: { flex: 1, alignItems: 'center', gap: 2 },
  gradeDigit: { fontSize: type.body, fontWeight: '800' },
  gradeCount: { color: colors.text, fontSize: type.body, fontWeight: '800' },
  gradeName: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
});
