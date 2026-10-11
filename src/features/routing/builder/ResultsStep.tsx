import { useRouter } from 'expo-router';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { vsFastestLabel } from '@/core/scoring';
import { useRouteDraft } from '@/state/routeDraft';
import { Button } from '@/ui/Button';
import { ListMenu } from '@/ui/ListMenu';
import { colors, space, type } from '@/ui/theme';

import { CandidateCard } from './CandidateCard';
import { CornerLegend } from './CornerLegend';

type ResultsContextValue = {
  count: number;
  index: number;
  detail: string;
  shownId: string | null;
  choose: () => void;
  previous: () => void;
  next: () => void;
};

const ResultsContext = createContext<ResultsContextValue | null>(null);

function useResults() {
  const value = useContext(ResultsContext);
  if (!value) {
    throw new Error('Route results are only available on the routes step');
  }
  return value;
}

function candidateLabel(index: number, score: number): string {
  return `Route ${index + 1} · ${Math.round(score)}`;
}

export function ResultsProvider({
  active = true,
  children,
}: {
  active?: boolean;
  children: ReactNode;
}) {
  const candidates = useRouteDraft((s) => s.candidates);
  const candidate = useRouteDraft((s) => s.candidate);
  const selectCandidate = useRouteDraft((s) => s.selectCandidate);
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');

  const index = Math.max(
    0,
    candidates.findIndex((item) => item.id === candidate?.id),
  );
  const shown = candidates[index] ?? null;
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return candidates
      .map((item, itemIndex) => {
        const km = (item.geometry.lengthM / 1000).toFixed(1);
        const minutes = Math.round(item.breakdown.durationS / 60);
        return {
          id: item.id,
          label: candidateLabel(itemIndex, item.breakdown.score),
          detail: `${km} km · ${minutes} min · ${vsFastestLabel(item)}`,
        };
      })
      .filter((row) => {
        if (!q) return true;
        return `${row.label} ${row.detail}`.toLowerCase().includes(q);
      });
  }, [candidates, query]);

  const detail = shown
    ? `${(shown.geometry.lengthM / 1000).toFixed(1)} km · score ${Math.round(shown.breakdown.score)}`
    : '';

  const choose = useCallback(() => {
    if (candidates.length < 2) return;
    setQuery('');
    setMenuOpen(true);
  }, [candidates.length]);
  const previous = useCallback(() => {
    const item = candidates[index - 1];
    if (item) selectCandidate(item.id);
  }, [candidates, index, selectCandidate]);
  const next = useCallback(() => {
    const item = candidates[index + 1];
    if (item) selectCandidate(item.id);
  }, [candidates, index, selectCandidate]);

  const value = useMemo<ResultsContextValue>(
    () => ({
      count: candidates.length,
      index,
      detail,
      shownId: shown?.id ?? null,
      choose,
      previous,
      next,
    }),
    [candidates.length, choose, detail, index, next, previous, shown?.id],
  );

  return (
    <ResultsContext.Provider value={value}>
      {children}
      {active && shown ? (
        <ListMenu
          visible={menuOpen}
          title={`${candidates.length} routes`}
          query={candidates.length > 6 ? query : undefined}
          onQueryChange={candidates.length > 6 ? setQuery : undefined}
          searchPlaceholder="Search routes"
          rows={rows}
          selectedId={shown.id}
          onClose={() => setMenuOpen(false)}
          onSelect={(id) => {
            selectCandidate(id);
            setMenuOpen(false);
          }}
        />
      ) : null}
    </ResultsContext.Provider>
  );
}

export function ResultsSummary() {
  const { count, index, detail, choose, previous, next } = useResults();
  if (count === 0) {
    return <Text style={styles.hint}>No candidates yet.</Text>;
  }
  return (
    <View style={styles.summary}>
      <RoutePager
        index={index}
        count={count}
        detail={detail}
        onPrevious={previous}
        onNext={next}
        onChoose={choose}
      />
      <CornerLegend />
    </View>
  );
}

export function ResultsDetails() {
  const router = useRouter();
  const candidates = useRouteDraft((s) => s.candidates);
  const { index, count, choose } = useResults();
  const shown = candidates[index] ?? null;
  if (!shown) return null;
  return (
    <View style={styles.details}>
      <CandidateCard
        candidate={shown}
        selected
        onPress={() => {
          if (count > 1) choose();
        }}
      />
      <Button
        label="Preview co-driver calls"
        variant="ghost"
        onPress={() => router.push('/dev/notes?draft=1')}
      />
    </View>
  );
}

function RoutePager({
  index,
  count,
  detail,
  onPrevious,
  onNext,
  onChoose,
}: {
  index: number;
  count: number;
  detail: string;
  onPrevious: () => void;
  onNext: () => void;
  onChoose: () => void;
}) {
  if (count < 2) {
    return (
      <View style={styles.single}>
        <Text style={styles.heading}>1 route</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
    );
  }
  return (
    <View style={styles.pager}>
      <Pressable
        accessibilityLabel="Previous route"
        accessibilityRole="button"
        disabled={index <= 0}
        onPress={onPrevious}
        style={styles.step}
      >
        <Text style={[styles.stepText, index <= 0 && styles.stepOff]}>‹</Text>
      </Pressable>
      <Pressable
        accessibilityLabel={`Choose a route, ${index + 1} of ${count}, ${detail}`}
        accessibilityRole="button"
        onPress={onChoose}
        style={styles.choose}
      >
        <Text style={styles.heading}>
          {index + 1} of {count}
        </Text>
        <Text style={styles.detail}>{detail}</Text>
      </Pressable>
      <Pressable
        accessibilityLabel="Next route"
        accessibilityRole="button"
        disabled={index >= count - 1}
        onPress={onNext}
        style={styles.step}
      >
        <Text style={[styles.stepText, index >= count - 1 && styles.stepOff]}>
          ›
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { gap: space.sm },
  details: { gap: space.sm },
  pager: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  single: {
    alignItems: 'center',
    gap: 2,
    minHeight: 44,
    justifyContent: 'center',
  },
  step: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { color: colors.accent, fontSize: 28, fontWeight: '700' },
  stepOff: { opacity: 0.35 },
  choose: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  heading: { color: colors.text, fontWeight: '700', fontSize: type.body },
  detail: { color: colors.muted, fontSize: type.caption },
  hint: { color: colors.muted, fontSize: type.caption },
});
