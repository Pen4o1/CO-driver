import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { TurnGrade } from '@/core/types';
import { colors, gradeColor, space, type } from '@/ui/theme';

import type { GuideTable as GuideTableData } from './guideSchema';
import { columnWidths, fitColumnWidths } from './guideTableLayout';

type Props = {
  table: GuideTableData;
};

const CHIP = 26;
const CHIP_RADIUS: Record<TurnGrade, number> = {
  1: 3,
  2: 5,
  3: 8,
  4: 10,
  5: 12,
  6: 13,
};

function gradeInCell(header: string, value: string): TurnGrade | null {
  if (!/grade/i.test(header)) return null;
  const trimmed = value.trim();
  if (!/^[1-6]$/.test(trimmed)) return null;
  return Number(trimmed) as TurnGrade;
}

export function GuideTable({ table }: Props) {
  const [viewport, setViewport] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const widths = fitColumnWidths(
    columnWidths(table.headers, table.rows),
    viewport,
  );
  const overflows = contentWidth > viewport + 8;
  const title = table.title.trim();

  return (
    <View style={styles.card}>
      {title ? (
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      ) : null}
      {overflows ? (
        <Text style={styles.hint}>Swipe sideways for the other columns.</Text>
      ) : null}
      <View
        style={styles.host}
        onLayout={(event) => setViewport(event.nativeEvent.layout.width)}
      >
        {viewport > 0 ? (
          <ScrollView
            horizontal
            nestedScrollEnabled
            directionalLockEnabled
            persistentScrollbar
            showsHorizontalScrollIndicator
            style={{ width: viewport }}
            onContentSizeChange={(width) => setContentWidth(width)}
          >
            <View>
              <View style={styles.headerRow}>
                {table.headers.map((header, col) => (
                  <View
                    key={`h-${col}`}
                    style={[
                      styles.cell,
                      { width: widths[col] },
                      col === table.headers.length - 1 && styles.cellLast,
                    ]}
                  >
                    <Text accessibilityRole="header" style={styles.headerText}>
                      {header}
                    </Text>
                  </View>
                ))}
              </View>
              {table.rows.map((row, rowIndex) => (
                <View
                  key={`r-${rowIndex}`}
                  style={[
                    styles.row,
                    rowIndex % 2 === 1 && styles.rowAlt,
                    rowIndex === table.rows.length - 1 && styles.rowLast,
                  ]}
                >
                  {table.headers.map((header, col) => {
                    const value = row[col] ?? '';
                    const grade = gradeInCell(header, value);
                    const blank = value.trim().length === 0;
                    const last = col === table.headers.length - 1;
                    return (
                      <View
                        key={`c-${rowIndex}-${col}`}
                        style={[
                          styles.cell,
                          { width: widths[col] },
                          last && styles.cellLast,
                        ]}
                      >
                        {grade ? (
                          <View
                            accessibilityLabel={`Grade ${grade}`}
                            style={[
                              styles.chip,
                              {
                                backgroundColor: gradeColor[grade],
                                borderRadius: CHIP_RADIUS[grade],
                              },
                            ]}
                          >
                            <Text style={styles.chipDigit}>{grade}</Text>
                          </View>
                        ) : (
                          <Text
                            selectable
                            style={[
                              styles.cellText,
                              col === 0 && !blank && styles.lead,
                              blank && styles.blank,
                            ]}
                          >
                            {blank ? '—' : value}
                          </Text>
                        )}
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
          </ScrollView>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  title: {
    color: colors.text,
    fontSize: type.body,
    fontWeight: '700',
    lineHeight: 22,
    paddingHorizontal: space.sm,
    paddingTop: space.sm,
  },
  hint: {
    color: colors.muted,
    fontSize: type.caption,
    lineHeight: 18,
    paddingHorizontal: space.sm,
    paddingTop: 2,
  },
  host: { width: '100%' },
  headerRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowAlt: { backgroundColor: 'rgba(255,255,255,0.03)' },
  rowLast: { borderBottomWidth: 0 },
  cell: {
    paddingHorizontal: space.sm,
    paddingVertical: space.sm,
    justifyContent: 'center',
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: colors.border,
  },
  cellLast: { borderRightWidth: 0 },
  headerText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
  },
  cellText: {
    color: colors.text,
    fontSize: type.caption,
    lineHeight: 18,
  },
  lead: { fontWeight: '700' },
  blank: { color: colors.muted },
  chip: {
    width: CHIP,
    height: CHIP,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  chipDigit: {
    color: colors.bg,
    fontSize: type.body,
    fontWeight: '800',
  },
});
