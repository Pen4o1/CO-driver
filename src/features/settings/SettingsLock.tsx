import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { canMutateLibrary } from '@/core/safety';
import { useSession } from '@/state/session';
import { colors, space, type } from '@/ui/theme';

/** Config controls stay visible and unreachable while a drive is locked. */
export function SettingsLock({ children }: { children: ReactNode }) {
  const locked = !canMutateLibrary(useSession((s) => s.status));
  if (!locked) return children;
  return (
    <View style={styles.locked}>
      <Text style={styles.note} accessibilityRole="text">
        Locked while driving.
      </Text>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.dim}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  locked: { gap: space.sm },
  note: {
    color: colors.muted,
    fontSize: type.caption,
    fontWeight: '700',
  },
  dim: { opacity: 0.45 },
});
