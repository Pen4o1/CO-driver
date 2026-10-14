import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, space, type } from '@/ui/theme';

type Props = {
  phase: 'loading' | 'blocked';
  message?: string | null;
  onCancel: () => void;
};

/** Shown while a resume is checked, or when that drive cannot continue. */
export function ResumeDriveGate({ phase, message, onCancel }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.screen,
        {
          paddingTop: insets.top + space.lg,
          paddingBottom: Math.max(insets.bottom, space.lg),
        },
      ]}
    >
      <View style={styles.copy}>
        <Text style={styles.kicker}>Continue drive</Text>
        {phase === 'loading' ? (
          <Text style={styles.sub}>Checking where you stopped…</Text>
        ) : null}
        {phase === 'blocked' && message ? (
          <Text style={styles.detail}>{message}</Text>
        ) : null}
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityLabel="Back"
          accessibilityRole="button"
          onPress={onCancel}
          style={[styles.btn, styles.cancel]}
        >
          <Text style={styles.cancelLabel}>BACK</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: space.lg,
    justifyContent: 'space-between',
    gap: space.lg,
  },
  copy: { flex: 1, justifyContent: 'center', gap: space.sm },
  kicker: {
    color: colors.muted,
    fontSize: type.caption,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  sub: { color: colors.text, fontSize: type.title, fontWeight: '700' },
  detail: { color: colors.muted, fontSize: type.body, marginTop: space.sm },
  actions: { gap: space.md },
  btn: {
    minHeight: 88,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancel: { backgroundColor: colors.surfaceRaised },
  cancelLabel: { color: colors.text, fontSize: 22, fontWeight: '800' },
});
