import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/ui';
import { daysBetween, parseISO, toISO } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { customPeriod, MAX_RANGE_DAYS, type Period, type PeriodMode, periodLabel, shiftPeriod } from '@/lib/periods';
import { colors, font, minTouch, radius, space } from '@/lib/theme';

// ‹ November 2026 › for a month or year; two date buttons for a custom range.
// `marker` is a small coloured square tying the picker to its bars in the charts.
export function PeriodPicker({
  period,
  mode,
  onChange,
  marker,
}: {
  period: Period;
  mode: PeriodMode;
  onChange: (period: Period) => void;
  marker: string;
}) {
  const { t, locale } = useI18n();

  const pick = (end: 'from' | 'to') =>
    DateTimePickerAndroid.open({
      value: parseISO(period[end]),
      mode: 'date',
      onChange: (event, date) => {
        if (event.type !== 'set' || !date) return;
        let { from, to } = period;
        if (end === 'from') from = toISO(date);
        else to = toISO(date);
        // Picking a start after the end (or the reverse) moves the other end along.
        if (from > to) [from, to] = end === 'from' ? [from, from] : [to, to];
        if (daysBetween(from, to) + 1 > MAX_RANGE_DAYS) return Alert.alert(t('earnings.rangeTooLong'));
        onChange(customPeriod(from, to));
      },
    });

  if (mode === 'custom') {
    return (
      <View style={styles.row}>
        <View style={[styles.marker, { backgroundColor: marker }]} />
        {(['from', 'to'] as const).map((end) => (
          <Pressable key={end} onPress={() => pick(end)} style={styles.dateButton} accessibilityRole="button">
            <Text style={styles.dateCaption}>{t(end === 'from' ? 'earnings.from' : 'earnings.to')}</Text>
            <Text style={styles.dateValue}>
              {parseISO(period[end]).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}
            </Text>
          </Pressable>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <View style={[styles.marker, { backgroundColor: marker }]} />
      <Pressable
        onPress={() => onChange(shiftPeriod(period, mode, -1))}
        style={styles.arrow}
        accessibilityLabel={t('earnings.previous')}
        hitSlop={4}
      >
        <Icon name="chevron-back" size={26} color={colors.primary} />
      </Pressable>
      <Text style={styles.label} numberOfLines={1}>
        {periodLabel(period, mode, locale)}
      </Text>
      <Pressable
        onPress={() => onChange(shiftPeriod(period, mode, 1))}
        style={styles.arrow}
        accessibilityLabel={t('earnings.next')}
        hitSlop={4}
      >
        <Icon name="chevron-forward" size={26} color={colors.primary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  marker: { width: 14, height: 14, borderRadius: 4 },
  arrow: {
    width: minTouch,
    height: minTouch,
    borderRadius: radius.pill,
    backgroundColor: colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1, textAlign: 'center', fontSize: font.body, fontWeight: '700', color: colors.text },
  dateButton: {
    flex: 1,
    minHeight: minTouch,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    justifyContent: 'center',
  },
  dateCaption: { fontSize: 12, color: colors.muted },
  dateValue: { fontSize: font.label, fontWeight: '700', color: colors.text },
});
