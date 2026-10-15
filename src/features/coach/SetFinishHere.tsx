import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { finishAlreadySet, stoppedFinish } from '@/core/coach';
import type { GeoFix, LatLng, RouteGeometry, RouteStyle } from '@/core/types';
import { Button } from '@/ui/Button';
import { colors, space, type } from '@/ui/theme';

import { saveStoppedFinish } from './saveStoppedFinish';

export type FinishNotice = { text: string; failed: boolean };

type FinishProps = {
  routeId: string;
  profileId: RouteStyle;
  start: LatLng;
  end: LatLng;
  fixes: readonly GeoFix[];
  onUpdated: (geometry: RouteGeometry) => void;
  onNotice?: (notice: FinishNotice | null) => void;
};

type BarProps = {
  canResume: boolean;
  resumeHint: string | null;
  onResume: () => void;
  finish: Omit<FinishProps, 'onNotice'> | null;
};

export function DriveStopBar({
  canResume,
  resumeHint,
  onResume,
  finish,
}: BarProps) {
  const [endNotice, setEndNotice] = useState<FinishNotice | null>(null);
  const stopped = finish ? stoppedFinish(finish.fixes) : null;
  const showEnd =
    finish != null &&
    stopped != null &&
    !finishAlreadySet(finish.end, stopped) &&
    endNotice?.failed !== false;
  if (!canResume && !showEnd && !endNotice) return null;
  return (
    <View style={styles.actions}>
      {canResume && resumeHint ? (
        <Text style={styles.hint}>{resumeHint}</Text>
      ) : null}
      {canResume || showEnd ? (
        <View style={styles.row}>
          {canResume ? (
            <Button
              label="Resume drive"
              onPress={onResume}
              style={styles.choice}
            />
          ) : null}
          {showEnd && finish ? (
            <SetFinishHere {...finish} onNotice={setEndNotice} />
          ) : null}
        </View>
      ) : null}
      {endNotice ? (
        <Text style={endNotice.failed ? styles.err : styles.ok}>
          {endNotice.text}
        </Text>
      ) : null}
    </View>
  );
}

export function SetFinishHere({
  routeId,
  profileId,
  start,
  end,
  fixes,
  onUpdated,
  onNotice,
}: FinishProps) {
  const stopped = stoppedFinish(fixes);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const sameFinish = stopped != null && finishAlreadySet(end, stopped);

  const commit = async (point: LatLng) => {
    setBusy(true);
    onNotice?.(null);
    const result = await saveStoppedFinish({
      routeId,
      start,
      end: point,
      profileId,
    });
    setBusy(false);
    if (!result.ok) {
      onNotice?.({ text: result.error.message, failed: true });
      return;
    }
    onUpdated(result.value.geometry);
    setSaved(true);
    onNotice?.({
      text: 'Finish updated. Prepare the calls again before the next drive.',
      failed: false,
    });
  };

  const ask = () => {
    if (!stopped || busy) return;
    Alert.alert(
      'Mark as the end?',
      'The route is recalculated from the start to where you stopped. This drive cannot be continued, and calls need to be prepared again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark as end',
          style: 'destructive',
          onPress: () => void commit(stopped),
        },
      ],
    );
  };

  if (!stopped || sameFinish || saved) return null;

  return (
    <Button
      label={busy ? 'Saving…' : 'Mark as end'}
      accessibilityHint="Moves the finish pin to where you stopped. This drive cannot be continued."
      variant="secondary"
      disabled={busy}
      onPress={ask}
      style={styles.end}
    />
  );
}

const choice = {
  flexGrow: 1,
  flexShrink: 1,
  flexBasis: 0,
  minWidth: 0,
  minHeight: 52,
} as const;

const styles = StyleSheet.create({
  actions: { gap: space.sm, flexShrink: 0 },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: space.sm },
  choice,
  end: { ...choice, borderColor: colors.danger },
  hint: { color: colors.text, fontSize: type.body, fontWeight: '700' },
  ok: { color: colors.text, fontSize: type.caption, fontWeight: '700' },
  err: { color: colors.danger, fontSize: type.caption },
});
