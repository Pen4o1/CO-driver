import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { LatLng } from '@/core/types';
import { useRouteDraft } from '@/state/routeDraft';
import { colors, space, type } from '@/ui/theme';

function placeName(label: string | null, point: LatLng | null): string {
  if (label) return label;
  if (point) return `${point.lat.toFixed(4)}, ${point.lng.toFixed(4)}`;
  return 'Tap the map';
}

function StopLine({
  title,
  name,
  color,
  active,
  onPress,
}: {
  title: string;
  name: string;
  color: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        active
          ? `${title}, ${name}. Next map tap moves it`
          : `Move the ${title.toLowerCase()}, ${name}`
      }
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={styles.row}
    >
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text numberOfLines={1} style={[styles.text, active && styles.textOn]}>
        {title} · {name}
      </Text>
    </Pressable>
  );
}

export function PinsPeek() {
  const mode = useRouteDraft((s) => s.mode);
  const activePin = useRouteDraft((s) => s.activePin);
  const start = useRouteDraft((s) => s.start);
  const end = useRouteDraft((s) => s.end);
  const startLabel = useRouteDraft((s) => s.startLabel);
  const endLabel = useRouteDraft((s) => s.endLabel);
  const setActivePin = useRouteDraft((s) => s.setActivePin);
  const placing = mode === 'loop' || activePin === 'start' ? 'start' : 'end';
  const startName = placeName(startLabel, start);
  const endName = placeName(endLabel, end);

  return (
    <View style={styles.stack}>
      <StopLine
        title="Start"
        name={startName}
        color={colors.pinStart}
        active={placing === 'start'}
        onPress={() => setActivePin('start')}
      />
      {mode === 'ab' ? (
        <StopLine
          title="Finish"
          name={endName}
          color={colors.pinEnd}
          active={placing === 'end'}
          onPress={() => setActivePin('end')}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 2 },
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  text: {
    flex: 1,
    color: colors.muted,
    fontSize: type.body,
    fontWeight: '600',
  },
  textOn: { color: colors.text },
});
