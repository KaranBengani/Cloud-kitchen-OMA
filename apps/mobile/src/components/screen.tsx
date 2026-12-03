import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useI18n } from '@/lib/i18n';
import { colors, font, minTouch, serif, space } from '@/lib/theme';
import { Icon } from './ui';

// Every screen: a plain title (with a back arrow on pushed screens), then content.
// No status pill or avatar in the header (design review, D15).
export function Screen({
  title,
  back,
  right,
  settings,
  children,
  padded = true,
}: {
  title?: string;
  back?: boolean;
  right?: ReactNode;
  settings?: boolean; // gear at the far right, on every tab (Settings isn't a tab; D22)
  children?: ReactNode;
  padded?: boolean;
}) {
  const { t } = useI18n();
  return (
    // Pushed screens (with a back arrow) have no tab bar, so they also pad for the gesture bar.
    <SafeAreaView style={styles.safe} edges={back ? ['top', 'bottom'] : ['top']}>
      {title ? (
        <View style={styles.header}>
          {back ? (
            <Pressable onPress={() => router.back()} style={styles.back} accessibilityLabel="Back" hitSlop={8}>
              <Icon name="arrow-back" size={26} />
            </Pressable>
          ) : null}
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {right ? <View>{right}</View> : null}
          {settings ? (
            <Pressable
              onPress={() => router.push('/settings')}
              style={styles.gear}
              accessibilityRole="button"
              accessibilityLabel={t('tabs.settings')}
              hitSlop={4}
            >
              <Icon name="settings-outline" size={26} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <View style={[styles.body, padded && styles.padded]}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    minHeight: 64,
  },
  gear: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center', marginRight: -space.sm },
  back: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center', marginLeft: -space.sm },
  title: { flex: 1, fontFamily: serif, fontSize: font.heading, fontWeight: '700', color: colors.primary },
  body: { flex: 1 },
  padded: { paddingHorizontal: space.md },
});
