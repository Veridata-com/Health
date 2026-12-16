/**
 * The streak share card (spec: Share cards, Streak). It shows days in a row,
 * the last seven days and the level, and no health data. The preview is the
 * exact image that is shared.
 */
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Image, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { TextStyle } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { PATHS } from '@/components/iconPaths';
import { Gate } from '@/components/journey';
import { STREAK_COLOR } from '@/components/retention';
import { iconImage, ringImage } from '@/components/ringImage';
import { Segmented } from '@/components/tracking';
import { Button, Label, Screen } from '@/components/ui';
import { num, t } from '@/i18n';
import { useMarkVisit, useRetention } from '@/retention/useRetention';
import { chapterColors, colors, shareColors, space, withAlpha } from '@/theme';
import { addDays } from '@/tracking/habits';
import { useTracking } from '@/tracking/TrackingProvider';

const FORMATS = {
  story: { w: 1080, h: 1920, label: '9:16', number: 420 },
  portrait: { w: 1080, h: 1350, label: '4:5', number: 340 },
  square: { w: 1080, h: 1080, label: '1:1', number: 260 },
} as const;
type Format = keyof typeof FORMATS;
type Theme = 'ink' | 'vivid';

/** Opens on a later day of the path; until then a link here shows the lock. */
export default function ShareStreakRoute() {
  return (
    <Gate feature="share">
      <ShareStreak />
    </Gate>
  );
}

function ShareStreak() {
  useMarkVisit('share');
  const retention = useRetention();
  const { today } = useTracking();
  const { width } = useWindowDimensions();
  const [format, setFormat] = useState<Format>('story');
  const [theme, setTheme] = useState<Theme>('ink');
  const [busy, setBusy] = useState(false);
  const card = useRef<ComponentRef<typeof View>>(null);
  const ring = useMemo(() => ringImage(240, 30), []);
  const inkRing = useMemo(() => ringImage(240, 30, shareColors.ink), []);
  const flames = useMemo(() => ({ ink: iconImage(PATHS.flame, 280, STREAK_COLOR), vivid: iconImage(PATHS.flame, 280, shareColors.ink) }), []);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  if (!retention) {
    return (
      <Screen footer={<Button label={t('common.back')} variant="outline" onPress={back} />}>
        <Label variant="body">{t('results.missing')}</Label>
      </Screen>
    );
  }
  const { state } = retention;
  const f = FORMATS[format];
  const previewW = Math.min(width - space(6), 360);
  const s = previewW / f.w;
  const px = (v: number) => v * s;
  const type = (size: number, weight: TextStyle['fontWeight'], extra: TextStyle = {}): TextStyle => ({ fontSize: px(size), lineHeight: px(size * 1.12), fontWeight: weight, fontVariant: ['tabular-nums'], ...extra });
  const vivid = theme === 'vivid';
  const ink = vivid ? shareColors.ink : colors.text;
  const secondary = vivid ? shareColors.ink : colors.textSecondary;
  const accent = vivid ? shareColors.ink : STREAK_COLOR;
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((day) => state.days.find((d) => d.day === day));

  const share = async () => {
    if (!card.current) return;
    setBusy(true);
    try {
      if (Platform.OS === 'web') {
        const uri = await captureRef(card, { format: 'png', result: 'data-uri', width: f.w, height: f.h });
        const a = document.createElement('a');
        a.href = uri;
        a.download = `vitalic-streak-${format}.png`;
        a.click();
      } else {
        const uri = await captureRef(card, { format: 'png', result: 'tmpfile', width: f.w, height: f.h });
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: t('retention.share.title') });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      chapter="substances"
      corner="money"
      footer={
        <View style={styles.footer}>
          <View style={{ flex: 1 }}>
            <Button label={t('common.back')} variant="outline" color={colors.text} onPress={back} />
          </View>
          <View style={{ flex: 2 }}>
            <Button label={t(Platform.OS === 'web' ? 'share.download' : 'share.share')} gradient={[STREAK_COLOR, chapterColors.money]} disabled={busy} onPress={share} />
          </View>
        </View>
      }
    >
      <Label variant="title">{t('retention.share.title')}</Label>
      <Segmented
        color={STREAK_COLOR}
        value={theme}
        onChange={setTheme}
        options={[
          { value: 'ink', label: t('share.theme.ink') },
          { value: 'vivid', label: t('share.theme.vivid') },
        ]}
      />
      <Segmented color={STREAK_COLOR} value={format} onChange={setFormat} options={(Object.keys(FORMATS) as Format[]).map((k) => ({ value: k, label: FORMATS[k].label }))} />

      <View style={{ alignItems: 'center' }}>
        <View ref={card} collapsable={false} style={{ width: previewW, height: f.h * s, overflow: 'hidden' }}>
          <LinearGradient colors={vivid ? [STREAK_COLOR, chapterColors.money] : [colors.base, colors.base]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          {!vivid ? (
            <LinearGradient colors={[withAlpha(STREAK_COLOR, 0.42), withAlpha(STREAK_COLOR, 0.08), withAlpha(STREAK_COLOR, 0)]} locations={[0, 0.45, 1]} start={{ x: 0, y: 0 }} end={{ x: 0.85, y: 0.85 }} style={StyleSheet.absoluteFill} />
          ) : null}
          <View style={{ flex: 1, padding: px(96) }}>
            <View style={[styles.brand, { gap: px(22) }]}>
              {(vivid ? inkRing : ring) ? <Image source={{ uri: (vivid ? inkRing : ring) as string }} accessibilityIgnoresInvertColors style={{ width: px(64), height: px(64) }} /> : null}
              <Label variant="caption" color={ink} style={type(34, '700', { letterSpacing: px(12) })}>
                {'VITALIC'}
              </Label>
            </View>
            <View style={{ flex: 1 }} />
            {flames[theme] ? <Image source={{ uri: flames[theme] as string }} accessibilityIgnoresInvertColors style={{ width: px(140), height: px(140) }} /> : null}
            <Label variant="hero" color={accent} style={type(f.number, '700', { letterSpacing: px(-f.number * 0.045), lineHeight: px(f.number * 1.02), marginTop: px(24) })}>
              {num(state.streak)}
            </Label>
            <Label variant="title" color={ink} style={type(64, '600')}>
              {t('retention.share.days')}
            </Label>
            <View style={[styles.week, { gap: px(16), marginTop: px(56) }]}>
              {last7.map((d, i) => (
                <View
                  key={i}
                  style={{
                    flex: 1,
                    aspectRatio: 1,
                    borderWidth: px(4),
                    borderColor: d?.full ? accent : withAlpha(ink, 0.3),
                    backgroundColor: d?.full ? accent : 'transparent',
                  }}
                />
              ))}
            </View>
            <View style={{ flex: format === 'square' ? 0.3 : 0.7 }} />
            <View style={{ height: Math.max(1, px(2)), backgroundColor: withAlpha(ink, 0.2) }} />
            <Label variant="caption" color={secondary} style={type(30, '400', { marginTop: px(24) })}>
              {`${t('retention.share.line')}  ${t('retention.level', { level: state.level.level })}`}
            </Label>
          </View>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', gap: space(1.5) },
  brand: { flexDirection: 'row', alignItems: 'center' },
  week: { flexDirection: 'row' },
});
