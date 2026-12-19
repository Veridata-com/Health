/**
 * Pieces shared by the results, lever and what-if screens.
 */
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { openSources } from '@/components/ChartCard';
import { Label } from '@/components/ui';
import { bundles } from '@/data/registry';
import { num, t } from '@/i18n';
import { isCountry } from '@/model/run';
import { chapterColors, colors, space } from '@/theme';
import type { ChapterId } from '@/theme';

/** A block that opens the source sheet at one section. */
export function Sourced({ focus, label, children, onPress }: { focus: string; label: string; children: ReactNode; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={onPress ? undefined : t('results.tapHint')}
      onPress={onPress ?? (() => openSources(focus))}
      style={({ pressed }) => [styles.sourced, pressed && { opacity: 0.7 }]}
    >
      {children}
    </Pressable>
  );
}

export const pct = (share: number) => num(share * 100, share < 0.01 ? 1 : 0);

export function factorColor(country: string, factorId: string): string {
  if (!isCountry(country)) return colors.text;
  const chapter = bundles[country]().factors.find((f) => f.id === factorId)?.chapter ?? 'you';
  return chapterColors[chapter as ChapterId];
}

export function Legend({ color, tick = false, after = false }: { color: string; tick?: boolean; after?: boolean }) {
  return (
    <View style={styles.legend}>
      <View style={styles.legendItem}>
        <View style={[styles.swatch, { backgroundColor: after ? colors.textSecondary : color }]} />
        <Label variant="caption" color={colors.textSecondary}>
          {t(after ? 'charts.now' : 'charts.you')}
        </Label>
      </View>
      {after ? (
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: color }]} />
          <Label variant="caption" color={colors.textSecondary}>
            {t('charts.after')}
          </Label>
        </View>
      ) : null}
      <View style={styles.legendItem}>
        <View style={[tick ? styles.tickSwatch : styles.dashSwatch]} />
        <Label variant="caption" color={colors.textSecondary}>
          {t('charts.average')}
        </Label>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sourced: { flexDirection: 'row', gap: space(1.5), alignItems: 'flex-start' },
  legend: { flexDirection: 'row', gap: space(2), flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', gap: space(0.75), alignItems: 'center' },
  swatch: { width: 16, height: 6, borderRadius: 3 },
  dashSwatch: { width: 16, height: 0, borderTopWidth: 3, borderStyle: 'dashed', borderColor: colors.textTertiary },
  tickSwatch: { width: 4, height: 14, borderRadius: 2, backgroundColor: colors.text },
});
