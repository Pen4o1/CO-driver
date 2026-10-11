import { StyleSheet, Text, View } from 'react-native';

import type { TurnGrade } from '@/core/types';
import { GRADE_NAME } from '@/ui/GradeBadge';
import { colors, gradeColor, space } from '@/ui/theme';

const GRADES: TurnGrade[] = [1, 2, 3, 4, 5, 6];

/** Squarer marks are tighter corners. Digit is always shown with the colour. */
const RADIUS: Record<TurnGrade, number> = {
  1: 4,
  2: 6,
  3: 8,
  4: 10,
  5: 11,
  6: 11,
};

const summary = GRADES.map((grade) => `${grade} ${GRADE_NAME[grade]}`).join(
  ', ',
);

/** One-row key for the coloured route line. Lives in the sheet, not on the map. */
export function CornerLegend() {
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`Corner grade, hairpin to flat. ${summary}.`}
      style={styles.bar}
    >
      <Text style={styles.end}>Hairpin</Text>
      <View style={styles.swatches}>
        {GRADES.map((grade) => (
          <View
            key={grade}
            accessible={false}
            style={[
              styles.swatch,
              {
                backgroundColor: gradeColor[grade],
                borderRadius: RADIUS[grade],
              },
            ]}
          >
            <Text style={styles.digit}>{grade}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.end}>Flat</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    backgroundColor: colors.surfaceRaised,
    borderRadius: 999,
    paddingVertical: 5,
    paddingHorizontal: space.sm,
  },
  end: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 0,
  },
  swatches: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  swatch: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digit: {
    color: colors.bg,
    fontSize: 11,
    fontWeight: '800',
  },
});
