import { StyleSheet, Text, View } from 'react-native';

import { colors, space, type } from '@/ui/theme';

import { GuideTable } from './GuideTable';
import type { GuideAnswer } from './guideSchema';
import { guideTables, presentGuideAnswer } from './presentGuideAnswer';

type Props = {
  guide: GuideAnswer;
};

function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <Text selectable style={styles.answer}>
      {parts.map((part, index) => {
        const bold =
          part.startsWith('**') && part.endsWith('**') && part.length > 4;
        if (!bold) return part;
        return (
          <Text key={index} style={styles.strong}>
            {part.slice(2, -2)}
          </Text>
        );
      })}
    </Text>
  );
}

export function GuideAnswerView({ guide }: Props) {
  const blocks = presentGuideAnswer(guide.answer, guideTables(guide));
  if (blocks.length === 0) return null;
  return (
    <View accessibilityLiveRegion="polite" style={styles.stack}>
      {blocks.map((block, index) =>
        block.kind === 'text' ? (
          <RichText key={`text-${index}`} text={block.text} />
        ) : (
          <GuideTable key={`table-${index}`} table={block.table} />
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.sm },
  answer: { color: colors.text, fontSize: type.body, lineHeight: 22 },
  strong: { fontWeight: '700' },
});
