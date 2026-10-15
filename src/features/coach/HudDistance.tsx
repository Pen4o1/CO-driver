import { useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { twistinessSoFar } from '@/core/coach';
import type { PaceNote } from '@/core/types';
import { formatDistanceKm, formatSpeed, type UnitSystem } from '@/core/units';
import { colors, space, type } from '@/ui/theme';

import { getHudLive, subscribeHudLive } from './hudLive';

type Props = {
  lengthM: number;
  notes: PaceNote[];
  units: UnitSystem;
  /** Shown until the first GPS frame, so a resume does not flash zero. */
  fallbackAlongM: number;
};

/** Speed, distance left, and twist. Subscribes on its own so the HUD does not. */
export function HudDistance({ lengthM, notes, units, fallbackAlongM }: Props) {
  const live = useSyncExternalStore(subscribeHudLive, getHudLive, getHudLive);
  const alongM = live.seen ? live.alongM : fallbackAlongM;
  const remainingM = Math.max(0, lengthM - alongM);
  const twistPct = Math.round(twistinessSoFar(notes, alongM) * 100);

  return (
    <>
      <View style={styles.meta}>
        <Text style={styles.stat}>{formatSpeed(live.speedMps, units)}</Text>
        <Text style={styles.stat}>
          {formatDistanceKm(remainingM, units)} left
        </Text>
      </View>
      <View
        accessibilityLabel={`Twistiness ${twistPct} percent`}
        style={styles.twistRow}
      >
        <Text style={styles.twistLabel}>Twist {twistPct}</Text>
        <View style={styles.twistTrack}>
          <View style={[styles.twistFill, { width: `${twistPct}%` }]} />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  meta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  stat: { color: colors.text, fontSize: type.hud, fontWeight: '800' },
  twistRow: { gap: 4 },
  twistLabel: {
    color: colors.muted,
    fontSize: type.caption,
    fontWeight: '700',
  },
  twistTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  twistFill: { height: 10, backgroundColor: colors.accent },
});
