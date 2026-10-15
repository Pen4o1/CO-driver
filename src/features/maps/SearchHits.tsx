import { ViewAnnotation } from '@maplibre/maplibre-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { colors, type } from '@/ui/theme';

import { toLngLat } from './coords';
import type { MapSearchHit } from './searchFrame';

export function SearchHits({ hits }: { hits: MapSearchHit[] }) {
  return hits.map((hit) => (
    <ViewAnnotation
      key={hit.id}
      id={hit.id}
      lngLat={toLngLat(hit.point)}
      anchor="center"
    >
      <View
        accessibilityLabel={`${hit.index}. ${hit.label}`}
        style={styles.marker}
      >
        <Text style={styles.index}>{hit.index}</Text>
      </View>
    </ViewAnnotation>
  ));
}

const styles = StyleSheet.create({
  marker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.bg,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  index: {
    color: colors.bg,
    fontSize: type.caption,
    fontWeight: '800',
  },
});
