import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, space, type } from '@/ui/theme';

type Props = {
  phase: 'loading' | 'ready' | 'blocked';
  remainingLabel?: string;
  doneLabel?: string;
  message?: string | null;
  onResume?: () => void;
  onCancel: () => void;
};

/** Confirm before GPS and voice start, so opening history does not roll the drive. */
export function ResumeDriveGate({
  phase,
  remainingLabel,
  doneLabel,
  message,
  onResume,
  onCancel,
}: Props) {
  const insets = useSafeAreaInsets();
  const ready = phase === 'ready';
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
        {ready && remainingLabel ? (
          <>
            <Text style={styles.hero}>{remainingLabel}</Text>
            <Text style={styles.sub}>left on this drive</Text>
          </>
        ) : null}
        {ready && doneLabel ? (
          <Text style={styles.detail}>
            {doneLabel} already done. Notes you have passed stay quiet.
          </Text>
        ) : null}
        {phase === 'blocked' && message ? (
          <Text style={styles.detail}>{message}</Text>
        ) : null}
      </View>
      <View style={styles.actions}>
        {ready ? (
          <Pressable
            accessibilityLabel="Resume drive"
            accessibilityRole="button"
            onPress={onResume}
            style={[styles.btn, styles.go]}
          >
            <Text style={styles.goLabel}>RESUME</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityLabel={ready ? 'Not now' : 'Back'}
          accessibilityRole="button"
          onPress={onCancel}
          style={[styles.btn, styles.cancel]}
        >
          <Text style={styles.cancelLabel}>{ready ? 'NOT NOW' : 'BACK'}</Text>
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
  hero: {
    color: colors.text,
    fontSize: 56,
    fontWeight: '800',
    lineHeight: 60,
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
  go: { backgroundColor: colors.accent },
  cancel: { backgroundColor: colors.surfaceRaised },
  goLabel: { color: colors.bg, fontSize: 28, fontWeight: '800' },
  cancelLabel: { color: colors.text, fontSize: 22, fontWeight: '800' },
});
