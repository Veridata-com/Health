/**
 * The "My top change" share card. The preview is the exact image that is
 * shared: the same view is captured at the chosen format's size. Three
 * styles: ink (dark with a glow in the habit's color), paper (warm white
 * with ink text) and color (the habit's color, ink text). The user can hide
 * the number. The card carries no health data beyond what it shows.
 */
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Image, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { TextStyle } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { Gate } from '@/components/journey';
import { factorColor, Sourced } from '@/components/parts';
import { ringImage } from '@/components/ringImage';
import { Segmented, signed } from '@/components/tracking';
import { Button, Checkbox, Label, Screen } from '@/components/ui';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { factorOf, isCountry, resultsFor } from '@/model/run';
import { useQuiz } from '@/quiz/store';
import { chapterColors, chapterVivid, colors, nextChapter, shareColors, space, withAlpha } from '@/theme';
import type { ChapterId } from '@/theme';
import { useMarkVisit } from '@/retention/useRetention';
import { usePlus } from '@/plus/usePlus';

const FORMATS = {
  story: { w: 1080, h: 1920, label: '9:16', number: 300 },
  portrait: { w: 1080, h: 1350, label: '4:5', number: 260 },
  square: { w: 1080, h: 1080, label: '1:1', number: 210 },
} as const;
type Format = keyof typeof FORMATS;

type Theme = 'ink' | 'paper' | 'vivid';
const THEMES: Theme[] = ['ink', 'paper', 'vivid'];

/** Colors for one style, given the habit's color and the next chapter's color. */
function palette(theme: Theme, accent: string, next: string) {
  switch (theme) {
    case 'ink':
      return { background: [colors.base, colors.base] as const, glow: accent, text: colors.text, secondary: colors.textSecondary, number: accent, rule: withAlpha(colors.text, 0.18), ring: undefined };
    case 'paper':
      return { background: [shareColors.paper, shareColors.paper] as const, glow: null, text: shareColors.ink, secondary: shareColors.inkSecondary, number: shareColors.ink, rule: withAlpha(shareColors.ink, 0.2), ring: undefined };
    case 'vivid':
      return { background: [accent, next] as const, glow: null, text: shareColors.ink, secondary: shareColors.ink, number: shareColors.ink, rule: withAlpha(shareColors.ink, 0.3), ring: shareColors.ink };
  }
}

/** Opens on a later day of the path; until then a link here shows the lock. */
export default function ShareRoute() {
  return (
    <Gate feature="share">
      <Share />
    </Gate>
  );
}

function Share() {
  useMarkVisit('share');
  const { answers, loaded } = useQuiz();
  const { width } = useWindowDimensions();
  const estimate = useMemo(() => (loaded ? resultsFor(answers) : null), [loaded, answers]);
  const [format, setFormat] = useState<Format>('story');
  const [theme, setTheme] = useState<Theme>('ink');
  const [showNumber, setShowNumber] = useState(true);
  // The card is a picture, so a hidden number cannot be blurred on it: free cards leave it out.
  const { isPlus } = usePlus();
  const [busy, setBusy] = useState(false);
  const card = useRef<ComponentRef<typeof View>>(null);
  const ring = useMemo(() => ringImage(240, 30), []);
  const inkRing = useMemo(() => ringImage(240, 30, shareColors.ink), []);

  const lever = estimate?.levers.ranked[0];
  const back = () => (router.canGoBack() ? router.back() : router.replace('/results'));
  if (!estimate || !lever || !isCountry(answers.country)) {
    return (
      <Screen footer={<Button label={t('common.back')} variant="outline" onPress={back} />}>
        <Label variant="body">{t('share.noLever')}</Label>
      </Screen>
    );
  }

  const f = FORMATS[format];
  const previewW = Math.min(width - space(6), 360);
  const s = previewW / f.w;
  const accent = factorColor(answers.country, lever.factor);
  const chapter = (factorOf(answers.country, lever.factor)?.chapter ?? 'you') as ChapterId;
  const next = chapterColors[nextChapter(chapter)];
  // The vivid style prints ink on the bright chapter colors, which the app's darker text colors would not carry.
  const p = theme === 'vivid' ? palette(theme, chapterVivid[chapter], chapterVivid[nextChapter(chapter)]) : palette(theme, accent, next);
  const g = lever.yearsGained;
  const px = (v: number) => v * s;
  const type = (size: number, weight: TextStyle['fontWeight'], extra: TextStyle = {}): TextStyle => ({ fontSize: px(size), lineHeight: px(size * 1.12), fontWeight: weight, fontVariant: [], ...extra });

  const share = async () => {
    if (!card.current) return;
    setBusy(true);
    try {
      if (Platform.OS === 'web') {
        const uri = await captureRef(card, { format: 'png', result: 'data-uri', width: f.w, height: f.h });
        const a = document.createElement('a');
        a.href = uri;
        a.download = `vitalic-${format}-${theme}.png`;
        a.click();
      } else {
        const uri = await captureRef(card, { format: 'png', result: 'tmpfile', width: f.w, height: f.h });
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: t('share.title') });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      chapter="you"
      corner="movement"
      footer={
        <View style={styles.footer}>
          <View style={{ flex: 1 }}>
            <Button label={t('common.back')} variant="outline" color={colors.text} onPress={back} />
          </View>
          <View style={{ flex: 2 }}>
            <Button label={t(Platform.OS === 'web' ? 'share.download' : 'share.share')} gradient={[accent, next]} disabled={busy} onPress={share} />
          </View>
        </View>
      }
    >
      <Label variant="title">{t('share.title')}</Label>

      <View style={{ gap: space(1) }}>
        <Label variant="caption" color={colors.textSecondary}>
          {t('share.style')}
        </Label>
        <View style={styles.swatches} accessibilityRole="radiogroup">
          {THEMES.map((id) => {
            const q = palette(id, accent, next);
            const chosen = id === theme;
            return (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityState={{ checked: chosen }}
                accessibilityLabel={t(`share.theme.${id}` as StringKey)}
                onPress={() => setTheme(id)}
                style={styles.swatchItem}
              >
                <View style={[styles.swatch, { borderColor: chosen ? colors.text : colors.hairline }]}>
                  <LinearGradient colors={q.background} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                  {q.glow ? <LinearGradient colors={[withAlpha(q.glow, 0.55), withAlpha(q.glow, 0)]} start={{ x: 0, y: 0 }} end={{ x: 0.9, y: 0.9 }} style={StyleSheet.absoluteFill} /> : null}
                  <Label variant="headline" color={q.number}>
                    {'Aa'}
                  </Label>
                </View>
                <Label variant="caption" color={chosen ? colors.text : colors.textSecondary}>
                  {t(`share.theme.${id}` as StringKey)}
                </Label>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ gap: space(1) }}>
        <Label variant="caption" color={colors.textSecondary}>
          {t('share.size')}
        </Label>
        <Segmented
          color={accent}
          value={format}
          onChange={(v) => setFormat(v)}
          options={(Object.keys(FORMATS) as Format[]).map((k) => ({ value: k, label: FORMATS[k].label }))}
        />
      </View>
      {isPlus ? <Checkbox label={t('share.showNumber')} checked={showNumber} onChange={setShowNumber} accent={accent} /> : null}

      <View style={{ alignItems: 'center' }}>
        <Sourced focus={lever.factor} label={t('share.preview')}>
          <View ref={card} collapsable={false} style={{ width: previewW, height: f.h * s, overflow: 'hidden' }}>
            <LinearGradient colors={p.background} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            {p.glow ? (
              <LinearGradient colors={[withAlpha(p.glow, 0.42), withAlpha(p.glow, 0.08), withAlpha(p.glow, 0)]} locations={[0, 0.45, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.85, y: 0.85 }} style={StyleSheet.absoluteFill} />
            ) : null}
            <View style={{ flex: 1, padding: px(96) }}>
              <View style={[styles.brand, { gap: px(22) }]}>
                {(theme === 'vivid' ? inkRing : ring) ? (
                  <Image source={{ uri: (theme === 'vivid' ? inkRing : ring) as string }} accessibilityIgnoresInvertColors style={{ width: px(64), height: px(64) }} />
                ) : null}
                <Label variant="caption" color={p.text} style={type(34, '700', { letterSpacing: px(12) })}>
                  {'VITALIC'}
                </Label>
              </View>
              <View style={{ flex: 1 }} />
              <Label variant="caption" color={theme === 'ink' ? accent : p.secondary} style={type(30, '600', { letterSpacing: px(6) })}>
                {t('share.myLever').toLocaleUpperCase()}
              </Label>
              <Label variant="title" color={p.text} style={type(78, '600', { letterSpacing: px(-1.5), marginTop: px(20) })}>
                {t(`factors.${lever.factor}.lever` as StringKey)}
              </Label>
              {isPlus && showNumber ? (
                <View style={{ marginTop: px(56) }}>
                  <Label variant="hero" color={p.number} style={type(f.number, '700', { letterSpacing: px(-f.number * 0.045), lineHeight: px(f.number * 1.02) })}>
                    {signed(g.p50)}
                  </Label>
                  <Label variant="caption" color={p.secondary} style={type(36, '500', { marginTop: px(8) })}>
                    {t('share.years', { low: num(g.p10, 1), high: num(g.p90, 1) })}
                  </Label>
                </View>
              ) : null}
              <View style={{ flex: format === 'square' ? 0.4 : 0.7 }} />
              <View style={{ height: Math.max(1, px(2)), backgroundColor: p.rule }} />
              <Label variant="caption" color={p.secondary} style={type(28, '400', { marginTop: px(24) })}>
                {t('share.average')}
              </Label>
            </View>
          </View>
        </Sourced>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', gap: space(1.5) },
  swatches: { flexDirection: 'row', gap: space(1.5) },
  swatchItem: { alignItems: 'flex-start', gap: space(0.75) },
  swatch: { width: 84, height: 84, borderWidth: 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  brand: { flexDirection: 'row', alignItems: 'center' },
});
