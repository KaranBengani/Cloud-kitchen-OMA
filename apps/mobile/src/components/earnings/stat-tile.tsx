import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { percentChange } from '@/lib/periods';
import { colors, font, radius, space } from '@/lib/theme';

// One headline number (Revenue, Orders…) with how it moved against the compared period.
export function StatTile({
  label,
  value,
  note,
  now,
  before,
}: {
  label: string;
  value: string;
  note?: string | null;
  now?: number;
  before?: number | null; // null or undefined: not comparing
}) {
  return (
    <View style={styles.tile}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {before != null && now != null ? <Change now={now} before={before} /> : null}
      {note ? <Text style={styles.note}>{note}</Text> : null}
    </View>
  );
}

// ▲ 12% / ▼ 8% / no change. An arrow and words as well as colour, so it reads without colour too.
export function Change({ now, before }: { now: number; before: number }) {
  const { t } = useI18n();
  const pct = percentChange(now, before);
  if (pct == null) {
    return <Text style={styles.flat}>{now > 0 ? t('earnings.noneBefore') : t('earnings.noChange')}</Text>;
  }
  const rounded = Math.round(pct);
  if (rounded === 0) return <Text style={styles.flat}>{t('earnings.noChange')}</Text>;
  const up = rounded > 0;
  return (
    <View style={styles.change}>
      <Icon name={up ? 'arrow-up' : 'arrow-down'} size={16} color={up ? colors.success : colors.danger} />
      <Text style={[styles.changeText, { color: up ? colors.success : colors.danger }]}>
        {Math.abs(rounded)}% {t(up ? 'earnings.up' : 'earnings.down')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.md,
    gap: 2,
  },
  label: { fontSize: font.small, color: colors.muted, fontWeight: '600' },
  value: { fontSize: font.title, fontWeight: '800', color: colors.text },
  note: { fontSize: 13, color: colors.muted },
  change: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  changeText: { fontSize: font.small, fontWeight: '700' },
  flat: { fontSize: font.small, color: colors.muted },
});
