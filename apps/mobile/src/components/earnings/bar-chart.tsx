import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, font, radius, space } from '@/lib/theme';

// The chosen period is rust; the period it's compared with is dark mustard. The pair was checked with the
// dataviz palette validator (colour-blind separation and 3:1 contrast on white), see DECISIONS.md D22.
export const SERIES = { current: colors.primary, compare: '#B8860B' };

export interface BarPoint {
  label: string; // under the bar: '14', 'Nov', 'Mon'
  value: number;
  compare?: number | null; // the other period's value at the same position, when comparing
}

// A plain-View bar chart: no chart library, so it ships as an over-the-air update without a new APK.
// One bar per point, or a pair (this period, compared period) when comparing. Tapping a column selects it;
// the parent shows the exact numbers in a caption, since a phone has no hover.
export function BarChart({
  points,
  selected,
  onSelect,
  formatMax,
  height = 150,
}: {
  points: BarPoint[];
  selected: number | null;
  onSelect: (index: number) => void;
  formatMax: (value: number) => string; // labels the top grid line
  height?: number;
}) {
  const [width, setWidth] = useState(0);
  const comparing = points.some((p) => p.compare != null);
  const max = Math.max(1, ...points.flatMap((p) => [p.value, p.compare ?? 0]));

  // Columns share the width; past a minimum width per column the chart scrolls sideways instead.
  const minSlot = comparing ? 22 : 12;
  const slot = width ? Math.min(56, Math.max(minSlot, width / Math.max(points.length, 1))) : minSlot;
  const contentWidth = slot * points.length;
  // Label every k-th bar so labels (about 30dp each) never collide; the selected bar is always labelled.
  const every = Math.max(1, Math.ceil(30 / slot));
  const barWidth = comparing ? Math.max(6, (slot - 8) / 2) : Math.max(6, Math.min(28, slot * 0.6));

  const columns = (
    <View style={[styles.columns, { width: Math.max(contentWidth, width), height: height + 24 }]}>
      {points.map((p, i) => (
        <Pressable
          key={i}
          onPress={() => onSelect(i)}
          style={[styles.column, { width: slot }, selected === i && styles.selected]}
          accessibilityRole="button"
          accessibilityLabel={p.label}
        >
          <View style={[styles.bars, { height }]}>
            <Bar value={p.value} max={max} height={height} width={barWidth} color={SERIES.current} />
            {comparing ? (
              <Bar value={p.compare ?? 0} max={max} height={height} width={barWidth} color={SERIES.compare} />
            ) : null}
          </View>
          <Text style={[styles.label, selected === i && styles.labelSelected]} numberOfLines={1}>
            {i % every === 0 || selected === i ? p.label : ''}
          </Text>
        </Pressable>
      ))}
    </View>
  );

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.gridRow}>
        <Text style={styles.gridLabel}>{formatMax(max)}</Text>
        <View style={styles.gridLine} />
      </View>
      {contentWidth > width ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {columns}
        </ScrollView>
      ) : (
        columns
      )}
    </View>
  );
}

function Bar({
  value,
  max,
  height,
  width,
  color,
}: {
  value: number;
  max: number;
  height: number;
  width: number;
  color: string;
}) {
  // A non-zero value always shows at least a sliver, so "small" never looks like "nothing".
  const h = value > 0 ? Math.max(3, (value / max) * height) : 0;
  return <View style={[styles.bar, { height: h, width, backgroundColor: color }]} />;
}

// Shown whenever two periods are on the chart, so colour is never the only way to tell them apart.
export function Legend({ current, compare }: { current: string; compare: string }) {
  return (
    <View style={styles.legend}>
      {[
        [current, SERIES.current],
        [compare, SERIES.compare],
      ].map(([label, color]) => (
        <View key={color} style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: color }]} />
          <Text style={styles.legendText} numberOfLines={1}>
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  gridRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginBottom: -8 },
  gridLabel: { fontSize: 12, color: colors.muted },
  gridLine: { flex: 1, height: 1, backgroundColor: colors.border },
  columns: { flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 0 },
  column: { alignItems: 'center', justifyContent: 'flex-end', borderRadius: radius.sm },
  selected: { backgroundColor: colors.tint },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2, // the surface gap between a pair of bars
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
  bar: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  label: { fontSize: 12, color: colors.muted, height: 20, marginTop: 4 },
  labelSelected: { color: colors.text, fontWeight: '700' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  swatch: { width: 14, height: 14, borderRadius: 4 },
  legendText: { fontSize: font.small, color: colors.text },
});
