import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Chip, ChipRow } from '@/components/ui';
import { quantity, rupees } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useMenuNames } from '@/lib/menu-names';
import { colors, font, space } from '@/lib/theme';
import type { EarningsReport } from '@/lib/types';
import { SERIES } from './bar-chart';
import { Change } from './stat-tile';

type Item = EarningsReport['items'][number];
type Metric = 'revenue' | 'qty' | 'orders';

const value = (item: Item, metric: Metric) =>
  metric === 'revenue' ? item.revenuePaise : metric === 'qty' ? item.qty : item.orders;

const SHOWN = 10;

// Most bought items, ranked by sales, quantity or how many orders had them (D22).
// With a comparison, each row also shows the other period's figure and the change.
export function ItemsCard({
  items,
  totalOrders,
  compare,
  compareLabel,
}: {
  items: Item[];
  totalOrders: number;
  compare?: Item[] | null;
  compareLabel?: string;
}) {
  const { t } = useI18n();
  const { itemName } = useMenuNames();
  const [metric, setMetric] = useState<Metric>('revenue');
  const [showAll, setShowAll] = useState(false);

  const before = new Map((compare ?? []).map((i) => [i.key, i]));
  const ranked = [...items].sort((a, b) => value(b, metric) - value(a, metric));
  const shown = showAll ? ranked : ranked.slice(0, SHOWN);
  const top = Math.max(1, ...ranked.map((i) => value(i, metric)));
  const format = (item: Item, m: Metric) =>
    m === 'revenue'
      ? rupees(item.revenuePaise)
      : m === 'qty'
        ? quantity(Number(item.qty.toFixed(3)), item.unit)
        : t('earnings.ordersCount', { count: item.orders });

  return (
    <Card>
      <Text style={styles.title}>{t('earnings.items')}</Text>
      <ChipRow>
        {(
          [
            ['revenue', 'earnings.byRevenue'],
            ['qty', 'earnings.byQty'],
            ['orders', 'earnings.byOrders'],
          ] as const
        ).map(([m, label]) => (
          <Chip key={m} label={t(label)} selected={metric === m} onPress={() => setMetric(m)} />
        ))}
      </ChipRow>
      {metric === 'revenue' ? <Text style={styles.hint}>{t('earnings.itemsNote')}</Text> : null}

      {shown.map((item, index) => {
        const old = before.get(item.key);
        return (
          <View key={item.key} style={styles.row}>
            <View style={styles.rowTop}>
              <Text style={styles.rank}>{index + 1}</Text>
              <Text style={styles.name} numberOfLines={2}>
                {itemName(item)}
              </Text>
              <Text style={styles.value}>{format(item, metric)}</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${(value(item, metric) / top) * 100}%` }]} />
            </View>
            <Text style={styles.sub}>
              {t('earnings.inOrders', {
                count: item.orders,
                total: totalOrders,
                percent: totalOrders ? Math.round((item.orders / totalOrders) * 100) : 0,
              })}
            </Text>
            {compare ? (
              <View style={styles.compareRow}>
                <Text style={styles.sub}>
                  {compareLabel}: {old ? format(old, metric) : '—'}
                </Text>
                <Change now={value(item, metric)} before={old ? value(old, metric) : 0} />
              </View>
            ) : null}
          </View>
        );
      })}

      {ranked.length > SHOWN ? (
        <Pressable onPress={() => setShowAll((s) => !s)} hitSlop={8} style={styles.more} accessibilityRole="button">
          <Text style={styles.moreText}>
            {showAll ? t('earnings.showLess') : t('earnings.showAll', { count: ranked.length })}
          </Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: font.body, fontWeight: '700', color: colors.text, marginBottom: space.xs },
  hint: { fontSize: 13, color: colors.muted, marginTop: space.xs },
  row: { paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 4 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  rank: { width: 22, fontSize: font.small, color: colors.muted, fontWeight: '700' },
  name: { flex: 1, fontSize: font.label, fontWeight: '600', color: colors.text },
  value: { fontSize: font.label, fontWeight: '800', color: colors.text },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.tint, marginLeft: 30, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: SERIES.current },
  sub: { fontSize: 13, color: colors.muted, marginLeft: 30 },
  compareRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 2 },
  more: { paddingTop: space.md, alignItems: 'center' },
  moreText: { fontSize: font.label, fontWeight: '700', color: colors.primary },
});
