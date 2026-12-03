import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BarChart, type BarPoint, Legend, SERIES } from '@/components/earnings/bar-chart';
import { ItemsCard } from '@/components/earnings/items-card';
import { PeriodPicker } from '@/components/earnings/period-picker';
import { StatTile } from '@/components/earnings/stat-tile';
import { Screen } from '@/components/screen';
import { Card, Chip, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { rupees, todayISO } from '@/lib/format';
import { type TranslationKey, useI18n } from '@/lib/i18n';
import {
  barLabel,
  customPeriod,
  last12Months,
  monthPeriod,
  monthStart,
  type Period,
  type PeriodMode,
  periodLabel,
  pointTitle,
  previousPeriod,
  weekdayName,
  yearPeriod,
} from '@/lib/periods';
import { useEarnings } from '@/lib/queries';
import { colors, font, space } from '@/lib/theme';
import type { EarningsReport } from '@/lib/types';

const MODES: [PeriodMode, TranslationKey][] = [
  ['month', 'earnings.month'],
  ['year', 'earnings.year'],
  ['custom', 'earnings.custom'],
];

function startPeriod(mode: PeriodMode): Period {
  const today = todayISO();
  if (mode === 'month') return monthPeriod(today);
  if (mode === 'year') return yearPeriod(Number(today.slice(0, 4)));
  return customPeriod(monthStart(today), today);
}

// Earnings (D22): revenue for a month, a year or any range, optionally against a second period
// (month on month, year on year, or two custom ranges), plus busiest days and most bought items.
export default function EarningsScreen() {
  const { t, locale } = useI18n();
  const [mode, setMode] = useState<PeriodMode>('month');
  const [period, setPeriod] = useState<Period>(() => startPeriod('month'));
  const [comparing, setComparing] = useState(false);
  const [compare, setCompare] = useState<Period>(() => previousPeriod(startPeriod('month'), 'month'));

  // Moving the main period moves the comparison to the one just before it; it can then be changed separately.
  const choose = (next: Period, nextMode: PeriodMode = mode) => {
    setPeriod(next);
    setCompare(previousPeriod(next, nextMode));
  };

  const main = useEarnings(period);
  // The compared period is barred the same way as the main one, so the two line up bar for bar.
  const other = useEarnings(comparing ? { ...compare, by: period.by } : null);
  const trend = useEarnings(mode === 'month' ? last12Months(period.from) : null);

  const label = periodLabel(period, mode, locale);
  const compareLabel = periodLabel(compare, mode, locale);
  const before = comparing ? other.data : undefined;

  return (
    <Screen title={t('earnings.title')} padded={false} settings>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={main.isRefetching}
            onRefresh={() => {
              void main.refetch();
              if (comparing) void other.refetch();
              if (mode === 'month') void trend.refetch();
            }}
          />
        }
      >
        <View style={styles.modes}>
          {MODES.map(([m, key]) => (
            <Chip
              key={m}
              label={t(key)}
              selected={mode === m}
              onPress={() => {
                setMode(m);
                choose(startPeriod(m), m);
              }}
            />
          ))}
        </View>

        <PeriodPicker period={period} mode={mode} onChange={choose} marker={SERIES.current} />

        <View style={styles.compareToggle}>
          <Chip
            label={t('earnings.compare')}
            icon={comparing ? 'checkmark' : 'git-compare-outline'}
            selected={comparing}
            onPress={() => setComparing((c) => !c)}
          />
        </View>
        {comparing ? <PeriodPicker period={compare} mode={mode} onChange={setCompare} marker={SERIES.compare} /> : null}

        {main.isPending ? (
          <Skeleton />
        ) : main.isError ? (
          <ErrorState error={main.error} onRetry={() => main.refetch()} />
        ) : main.data.totals.orders === 0 && !before?.totals.orders ? (
          <EmptyState icon="bar-chart-outline" title={t('earnings.noOrders')} hint={t('earnings.noOrdersHint')} />
        ) : (
          // Faded while the next period loads, so last month's numbers aren't read as this month's.
          <View style={(main.isPlaceholderData || other.isPlaceholderData) && styles.loading}>
            <Report
              key={`${period.from}-${period.to}-${comparing}`}
              report={main.data}
              before={before}
              mode={mode}
              label={label}
              compareLabel={compareLabel}
            />
          </View>
        )}

        {mode === 'month' && trend.data ? (
          <MonthOnMonth key={period.from} report={trend.data} selectedMonth={period.from.slice(0, 7)} />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function Report({
  report,
  before,
  mode,
  label,
  compareLabel,
}: {
  report: EarningsReport;
  before?: EarningsReport;
  mode: PeriodMode;
  label: string;
  compareLabel: string;
}) {
  const { t } = useI18n();
  const { totals } = report;
  const avg = (r: EarningsReport) => (r.totals.orders ? Math.round(r.totals.revenuePaise / r.totals.orders) : 0);
  const due = totals.revenuePaise - totals.collectedPaise;

  return (
    <View style={styles.report}>
      <View style={styles.tiles}>
        <StatTile
          label={t('earnings.revenue')}
          value={rupees(totals.revenuePaise)}
          now={totals.revenuePaise}
          before={before?.totals.revenuePaise}
        />
        <StatTile
          label={t('earnings.orders')}
          value={String(totals.orders)}
          note={t('earnings.customers', { count: totals.customers })}
          now={totals.orders}
          before={before?.totals.orders}
        />
        <StatTile
          label={t('earnings.avgOrder')}
          value={rupees(avg(report))}
          now={avg(report)}
          before={before ? avg(before) : undefined}
        />
        <StatTile
          label={t('earnings.collected')}
          value={rupees(totals.collectedPaise)}
          note={due > 0 ? t('earnings.stillDue', { amount: rupees(due) }) : null}
          now={totals.collectedPaise}
          before={before?.totals.collectedPaise}
        />
      </View>
      {before ? (
        <Text style={styles.vs}>
          {compareLabel}: {rupees(before.totals.revenuePaise)} ·{' '}
          {t('earnings.ordersCount', { count: before.totals.orders })}
        </Text>
      ) : null}

      <RevenueChart report={report} before={before} label={label} compareLabel={compareLabel} />
      <BusiestCard report={report} before={before} mode={mode} label={label} compareLabel={compareLabel} />
      <ItemsCard items={report.items} totalOrders={totals.orders} compare={before?.items} compareLabel={compareLabel} />
    </View>
  );
}

// Revenue per day (a month or short range) or per month (a year or long range).
function RevenueChart({
  report,
  before,
  label,
  compareLabel,
}: {
  report: EarningsReport;
  before?: EarningsReport;
  label: string;
  compareLabel: string;
}) {
  const { t, locale } = useI18n();
  const [selected, setSelected] = useState<number | null>(null);
  // Bars line up by position: day 1 against day 1, January against January.
  const points: BarPoint[] = report.series.map((p, i) => ({
    label: barLabel(p.period, report.by, locale),
    value: p.revenuePaise,
    compare: before ? (before.series[i]?.revenuePaise ?? 0) : null,
  }));
  const point = selected != null ? report.series[selected] : null;
  const old = selected != null ? before?.series[selected] : undefined;

  return (
    <Card>
      <Text style={styles.cardTitle}>
        {t(report.by === 'day' ? 'earnings.revenueByDay' : 'earnings.revenueByMonth')}
      </Text>
      <Caption
        lines={
          point
            ? [
                `${pointTitle(point.period, report.by, locale)}: ${rupees(point.revenuePaise)} · ${t('earnings.ordersCount', { count: point.orders })}`,
                ...(old
                  ? [
                      `${pointTitle(old.period, report.by, locale)}: ${rupees(old.revenuePaise)} · ${t('earnings.ordersCount', { count: old.orders })}`,
                    ]
                  : []),
              ]
            : [t('earnings.tapBar')]
        }
      />
      <BarChart points={points} selected={selected} onSelect={setSelected} formatMax={rupees} />
      {before ? <Legend current={label} compare={compareLabel} /> : null}
    </Card>
  );
}

// Which weekdays sell most (average per day, so a month with five Sundays isn't favoured),
// the best days, and for long ranges the best month.
function BusiestCard({
  report,
  before,
  mode,
  label,
  compareLabel,
}: {
  report: EarningsReport;
  before?: EarningsReport;
  mode: PeriodMode;
  label: string;
  compareLabel: string;
}) {
  const { t, locale } = useI18n();
  const [selected, setSelected] = useState<number | null>(null);
  const average = (w: EarningsReport['weekdays'][number] | undefined) =>
    w && w.days ? Math.round(w.revenuePaise / w.days) : 0;
  // Matched by weekday, not position: a range shorter than a week doesn't have all seven.
  const beforeDay = (weekday: number) => before?.weekdays.find((b) => b.weekday === weekday);
  const points: BarPoint[] = report.weekdays.map((w) => ({
    label: weekdayName(w.weekday, locale),
    value: average(w),
    compare: before ? average(beforeDay(w.weekday)) : null,
  }));
  const busiest = [...report.weekdays].sort((a, b) => average(b) - average(a))[0];
  const bestMonth =
    report.by === 'month' ? [...report.series].sort((a, b) => b.revenuePaise - a.revenuePaise)[0] : undefined;
  const w = selected != null ? report.weekdays[selected] : null;

  return (
    <Card>
      <Text style={styles.cardTitle}>{t('earnings.busiest')}</Text>
      {busiest && average(busiest) > 0 ? (
        <Text style={styles.insight}>
          {t('earnings.busiestWeekday', {
            day: weekdayName(busiest.weekday, locale, 'long'),
            amount: rupees(average(busiest)),
          })}
        </Text>
      ) : null}
      {bestMonth && bestMonth.revenuePaise > 0 && mode !== 'month' ? (
        <Text style={styles.insight}>
          {t('earnings.bestMonth', {
            month: pointTitle(bestMonth.period, 'month', locale),
            amount: rupees(bestMonth.revenuePaise),
          })}
        </Text>
      ) : null}

      <Text style={styles.subTitle}>{t('earnings.avgPerWeekday')}</Text>
      <Caption
        lines={
          w
            ? [
                `${weekdayName(w.weekday, locale, 'long')}: ${rupees(average(w))} · ${t('earnings.weekdayDetail', { orders: w.orders, days: w.days })}`,
                ...(before ? [`${compareLabel}: ${rupees(average(beforeDay(w.weekday)))}`] : []),
              ]
            : [t('earnings.tapBar')]
        }
      />
      <BarChart points={points} selected={selected} onSelect={setSelected} formatMax={rupees} height={110} />
      {before ? <Legend current={label} compare={compareLabel} /> : null}

      <Text style={styles.subTitle}>{t('earnings.topDays')}</Text>
      {report.topDays.slice(0, 3).map((d, i) => (
        <View key={d.date} style={styles.dayRow}>
          <Text style={styles.rank}>{i + 1}</Text>
          <Text style={styles.dayName}>{pointTitle(d.date, 'day', locale)}</Text>
          <Text style={styles.dayValue}>
            {rupees(d.revenuePaise)} · {t('earnings.ordersCount', { count: d.orders })}
          </Text>
        </View>
      ))}
    </Card>
  );
}

// Month mode only: the 12 months up to the chosen one, so month-on-month movement is visible at a glance.
function MonthOnMonth({ report, selectedMonth }: { report: EarningsReport; selectedMonth: string }) {
  const { t, locale } = useI18n();
  const current = report.series.findIndex((p) => p.period === selectedMonth);
  const [selected, setSelected] = useState<number | null>(current >= 0 ? current : null);
  const point = selected != null ? report.series[selected] : null;
  const prev = selected != null && selected > 0 ? report.series[selected - 1] : null;

  return (
    <Card style={styles.trend}>
      <Text style={styles.cardTitle}>{t('earnings.monthOnMonth')}</Text>
      <Caption
        lines={
          point
            ? [
                `${pointTitle(point.period, 'month', locale)}: ${rupees(point.revenuePaise)} · ${t('earnings.ordersCount', { count: point.orders })}`,
                ...(prev ? [`${pointTitle(prev.period, 'month', locale)}: ${rupees(prev.revenuePaise)}`] : []),
              ]
            : [t('earnings.tapBar')]
        }
      />
      <BarChart
        points={report.series.map((p) => ({ label: barLabel(p.period, 'month', locale), value: p.revenuePaise }))}
        selected={selected}
        onSelect={setSelected}
        formatMax={rupees}
        height={110}
      />
    </Card>
  );
}

function Caption({ lines }: { lines: string[] }) {
  return (
    <View style={styles.caption}>
      {lines.map((line, i) => (
        <Text key={i} style={i === 0 ? styles.captionMain : styles.captionSub}>
          {line}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.md, paddingBottom: space.xl, gap: space.md },
  modes: { flexDirection: 'row', gap: space.sm },
  compareToggle: { flexDirection: 'row' },
  report: { gap: space.md },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  vs: { fontSize: font.small, color: colors.muted, marginTop: -space.xs },
  cardTitle: { fontSize: font.body, fontWeight: '700', color: colors.text },
  subTitle: { fontSize: font.label, fontWeight: '700', color: colors.text, marginTop: space.md },
  insight: { fontSize: font.label, color: colors.text, marginTop: space.xs },
  caption: { minHeight: 44, justifyContent: 'center', marginVertical: space.xs },
  captionMain: { fontSize: font.label, fontWeight: '600', color: colors.text },
  captionSub: { fontSize: font.small, color: colors.muted },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 6 },
  rank: { width: 22, fontSize: font.small, color: colors.muted, fontWeight: '700' },
  dayName: { flex: 1, fontSize: font.label, color: colors.text },
  dayValue: { fontSize: font.label, fontWeight: '700', color: colors.text },
  trend: { marginTop: 0 },
  loading: { opacity: 0.4 },
});
