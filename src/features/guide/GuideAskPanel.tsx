import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { SettingGroup, SettingLink } from '@/ui/SettingGroup';
import { TextField } from '@/ui/TextField';
import { colors, space, type } from '@/ui/theme';

import type { HttpGet } from '../routing/httpErrors';
import { isGuideCancelled, queryGuide } from './queryGuide';

const PROMPTS = [
  {
    label: 'What do the grades mean?',
    query: 'What do turn grades 1 to 6 mean?',
  },
  {
    label: 'Early or late calls',
    query: 'When should a pace note be called early or late?',
  },
  {
    label: 'Full or terse',
    query: 'What is the difference between full, standard, and terse calls?',
  },
] as const;

const fetchGuide: HttpGet = (url, init) => fetch(url, init);

export function GuideAskPanel() {
  const [query, setQuery] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [sources, setSources] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const requestId = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      requestId.current += 1;
      abortRef.current?.abort();
    };
  }, []);

  const ask = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const id = ++requestId.current;
    setQuery(trimmed);
    setBusy(true);
    setError(null);
    setAnswer(null);
    setSources([]);
    void queryGuide(
      trimmed,
      { fetchImpl: fetchGuide },
      { signal: controller.signal },
    ).then((result) => {
      if (id !== requestId.current) return;
      setBusy(false);
      if (!result.ok) {
        if (isGuideCancelled(result.error)) return;
        setError(result.error.message);
        return;
      }
      setAnswer(result.value.answer);
      setSources(result.value.sources);
    });
  };

  const sourceLine = sources.filter((source) => source.length > 0).join(', ');

  return (
    <>
      <SettingGroup
        title="Ask"
        footer="Answers come from the library loaded into the guide."
        inset="regular"
      >
        <TextField
          value={query}
          onChangeText={setQuery}
          placeholder="Ask about grades, calls, or setup"
          accessibilityLabel="Question for the guide"
          multiline
          style={styles.field}
        />
        <Button
          label={busy ? 'Asking…' : 'Ask'}
          disabled={busy || query.trim().length === 0}
          onPress={() => ask(query)}
        />
        {busy ? (
          <Text accessibilityLiveRegion="polite" style={styles.loading}>
            Looking it up…
          </Text>
        ) : null}
        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
        {answer ? (
          <View accessibilityLiveRegion="polite">
            <Text style={styles.answer}>{answer}</Text>
            {sourceLine ? (
              <Text style={styles.sources}>From {sourceLine}</Text>
            ) : null}
          </View>
        ) : null}
      </SettingGroup>
      <SettingGroup title="Try asking">
        {PROMPTS.map((prompt) => (
          <SettingLink
            key={prompt.query}
            label={prompt.label}
            onPress={() => ask(prompt.query)}
          />
        ))}
      </SettingGroup>
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    minHeight: 88,
    paddingTop: space.sm,
    textAlignVertical: 'top',
  },
  loading: { color: colors.muted, fontSize: type.caption },
  error: { color: colors.danger, fontSize: type.caption, lineHeight: 18 },
  answer: { color: colors.text, fontSize: type.body, lineHeight: 22 },
  sources: { color: colors.muted, fontSize: type.caption, lineHeight: 18 },
});
