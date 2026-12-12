/**
 * A card with a title and the Sources button top right, in the same place on
 * every screen.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Label } from '@/components/ui';
import { t } from '@/i18n';
import { colors, radius, space } from '@/theme';

export function openSources(focus: string) {
  router.push({ pathname: '/sources', params: { focus } } as Href);
}

export function SourcesButton({ focus }: { focus: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.sources')}
      hitSlop={space(1)}
      onPress={() => openSources(focus)}
      style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}
    >
      <Label variant="caption" color={colors.textSecondary}>
        {t('common.sources')}
      </Label>
    </Pressable>
  );
}

export function ChartCard({ title, focus, children }: { title: string; focus: string; children: ReactNode }) {
  return (
    <Card>
      <View style={styles.head}>
        <Label variant="title" style={{ flex: 1 }}>
          {title}
        </Label>
        <SourcesButton focus={focus} />
      </View>
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space(1) },
  button: { paddingHorizontal: space(1.5), paddingVertical: space(0.5), borderRadius: radius.control, borderWidth: 1, borderColor: colors.hairline },
});
