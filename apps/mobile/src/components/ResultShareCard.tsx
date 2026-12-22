/**
 * The result card: the age people with your answers live to, its range,
 * and your biggest risk (or your top change while the causes are still
 * closed). One drawing serves two places: the share screen, where it is
 * captured as an image, and the first screen, where the number and the risk
 * are blurred to show what the questions will reveal.
 *
 * Sizes are given for a 1080 pixel wide image and scaled by `scale`.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Nunio } from '@/components/Nunio';
import { Wordmark } from '@/components/Wordmark';
import type { TextStyle } from 'react-native';
import { ringImage } from '@/components/ringImage';
import { Label } from '@/components/ui';
import { t } from '@/i18n';
import { brand, colors, fontFamily, jobs, shareColors, withAlpha } from '@/theme';
import { BlurredDigits } from '@/years/BlurredDigits';

export type CardTheme = 'ink' | 'paper';

export interface ResultCardData {
  /** The median age, already formatted, e.g. "~87"; null shows blurred digits. */
  hero: string | null;
  /** The range line, or null to blur it. */
  range: string | null;
  /** The eyebrow over the bottom line: biggest risk or top change. */
  detailLabel: string;
  /** The cause or change; null blurs it. */
  detail: string | null;
  /** A line comparing with the country's average, if any. */
  compare?: string | null;
}

function palette(theme: CardTheme) {
  return theme === 'ink'
    ? { bg: colors.base, text: colors.text, secondary: colors.textSecondary, accent: jobs.primary.text, glow: jobs.plus.fill, rule: withAlpha(colors.text, 0.16) }
    : { bg: shareColors.paper, text: shareColors.ink, secondary: shareColors.inkSecondary, accent: shareColors.ink, glow: null, rule: withAlpha(shareColors.ink, 0.2) };
}

export function ResultShareCard({ data, width, height, theme = 'ink' }: { data: ResultCardData; width: number; height: number; theme?: CardTheme }) {
  const s = width / 1080;
  const px = (v: number) => v * s;
  const p = palette(theme);
  const ring = useMemo(() => ringImage(240, 30, theme === 'paper' ? shareColors.ink : undefined), [theme]);
  const type = (size: number, weight: TextStyle['fontWeight'], extra: TextStyle = {}): TextStyle => ({ fontSize: px(size), lineHeight: px(size * 1.15), fontWeight: weight, ...extra });
  const tall = height / width > 1.5;
  const heroSize = tall ? 300 : 240;

  return (
    <View style={{ width, height, overflow: 'hidden', backgroundColor: p.bg }}>
      {p.glow ? (
        <LinearGradient colors={[withAlpha(p.glow, 0.45), withAlpha(p.glow, 0.08), withAlpha(p.glow, 0)]} locations={[0, 0.5, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.9, y: 0.9 }} style={StyleSheet.absoluteFill} />
      ) : null}
      <View style={{ flex: 1, padding: px(90) }}>
        <View style={[styles.row, { gap: px(22) }]}>
          {ring ? <Image source={{ uri: ring }} accessibilityIgnoresInvertColors style={{ width: px(64), height: px(64) }} /> : null}
          <Wordmark size={px(58)} color={theme === 'paper' ? shareColors.ink : brand.sandText} />
        </View>
        <View style={{ flex: 1 }} />
        <Label variant="caption" color={p.secondary} style={type(40, '700')}>
          {t('shareResult.label')}
        </Label>
        <View style={{ marginTop: px(16), minHeight: px(heroSize * 1.05), flexDirection: 'row', alignItems: 'flex-end', gap: px(20) }}>
          {data.hero ? (
            <Label variant="hero" color={p.accent} style={type(heroSize, '900', { lineHeight: px(heroSize * 1.05), letterSpacing: px(-heroSize * 0.04), fontFamily: fontFamily(900) })}>
              {data.hero}
            </Label>
          ) : (
            <BlurredDigits text="~102" size={px(heroSize)} color={p.accent} />
          )}
          <Label variant="headline" color={p.secondary} style={type(48, '700', { marginBottom: px(heroSize * 0.16) })}>
            {t('results.years')}
          </Label>
        </View>
        {data.range ? (
          <Label variant="caption" color={p.secondary} style={type(38, '600')}>
            {data.range}
          </Label>
        ) : (
          <BlurredDigits text="00 to 00" size={px(38)} color={p.secondary} />
        )}
        {data.compare ? (
          <Label variant="caption" color={p.secondary} style={type(34, '500', { marginTop: px(10) })}>
            {data.compare}
          </Label>
        ) : null}
        <View style={{ height: Math.max(1, px(3)), backgroundColor: p.rule, marginVertical: px(56) }} />
        <Label variant="caption" color={p.secondary} style={type(30, '800', { letterSpacing: px(5) })}>
          {data.detailLabel.toLocaleUpperCase()}
        </Label>
        <View style={{ marginTop: px(14) }}>
          {data.detail ? (
            <Label variant="title" color={p.text} style={type(64, '800')}>
              {data.detail}
            </Label>
          ) : (
            <BlurredDigits text="Xxxxx xxxxxxx" size={px(64)} color={p.text} />
          )}
        </View>
        <View style={{ flex: tall ? 0.8 : 0.4 }} />
        <Label variant="caption" color={p.secondary} style={type(32, '600', { maxWidth: px(560) })}>
          {t('shareResult.footer')}
        </Label>
      </View>
      {data.hero ? (
        <View style={{ position: 'absolute', right: px(40), bottom: px(60), alignItems: 'flex-end', transform: [{ rotate: '-5deg' }] }}>
          <View style={{ backgroundColor: brand.warmWhite, borderColor: brand.night, borderWidth: px(6), borderRadius: px(36), paddingHorizontal: px(30), paddingVertical: px(16), marginRight: px(40) }}>
            <Text style={{ fontFamily: fontFamily(800), fontSize: px(32), color: brand.night }} maxFontSizeMultiplier={1}>
              {t('shareResult.nunio')}
            </Text>
          </View>
          <Nunio pose="hello" width={px(330)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
});
