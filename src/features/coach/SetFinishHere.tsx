import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { finishAlreadySet, stoppedFinish } from '@/core/coach';
import type { GeoFix, LatLng, RouteGeometry, RouteStyle } from '@/core/types';
import { Button } from '@/ui/Button';
import { colors, space, type } from '@/ui/theme';

import { saveStoppedFinish } from './saveStoppedFinish';

type Props = {
  routeId: string;
  profileId: RouteStyle;
  start: LatLng;
  end: LatLng;
  fixes: readonly GeoFix[];
  onUpdated: (geometry: RouteGeometry) => void;
};

export function SetFinishHere({
  routeId,
  profileId,
  start,
  end,
  fixes,
  onUpdated,
}: Props) {
  const stopped = stoppedFinish(fixes);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const sameFinish = stopped != null && finishAlreadySet(end, stopped);

  const commit = async (point: LatLng) => {
    setBusy(true);
    setFailed(false);
    setMessage(null);
    const result = await saveStoppedFinish({
      routeId,
      start,
      end: point,
      profileId,
    });
    setBusy(false);
    if (!result.ok) {
      setFailed(true);
      setMessage(result.error.message);
      return;
    }
    onUpdated(result.value.geometry);
    setSaved(true);
    setMessage(
      'Finish updated. Prepare the calls again before the next drive.',
    );
  };

  const ask = () => {
    if (!stopped || busy) return;
    Alert.alert(
      'Set the finish here?',
      'The route is recalculated from the start to where you stopped. This drive cannot be continued, and calls need to be prepared again.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Set finish', onPress: () => void commit(stopped) },
      ],
    );
  };

  if (!stopped || sameFinish || saved) {
    return message ? <Text style={styles.ok}>{message}</Text> : null;
  }

  return (
    <View style={styles.box}>
      <Text style={styles.hint}>
        Finish pin in the wrong place? Move it to where this drive ended.
      </Text>
      <Button
        label={busy ? 'Updating finish…' : 'Set finish to where I stopped'}
        variant="secondary"
        disabled={busy}
        onPress={ask}
      />
      {message ? (
        <Text style={failed ? styles.err : styles.ok}>{message}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.sm },
  hint: { color: colors.muted, fontSize: type.caption },
  ok: { color: colors.text, fontSize: type.caption, fontWeight: '700' },
  err: { color: colors.danger, fontSize: type.caption },
});
