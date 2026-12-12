/**
 * The "My lever" share card. The preview is the exact image that is shared:
 * the same view is captured at the chosen format's size. The user can hide
 * the number. The card carries no health data beyond what it shows.
 */
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Image, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { ChoiceList } from '@/components/inputs';
import { factorColor, Sourced } from '@/components/parts';
import { ringImage } from '@/components/ringImage';
import { Button, Checkbox, Label, Screen, TextLink } from '@/components/ui';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { isCountry, resultsFor } from '@/model/run';
import { useQuiz } from '@/quiz/store';
import { colors, space } from '@/theme';

const FORMATS = {
  story: { w: 1080, h: 1920, label: '9:16' },
  portrait: { w: 1080, h: 1350, label: '4:5' },
  square: { w: 1080, h: 1080, label: '1:1' },
} as const;
type Format = keyof typeof FORMATS;

export default function Share() {
  const { answers, loaded } = useQuiz();
  const { width } = useWindowDimensions();
  const estimate = useMemo(() => (loaded ? resultsFor(answers) : null), [loaded, answers]);
  const [format, setFormat] = useState<Format>('story');
  const [showNumber, setShowNumber] = useState(true);
  const [busy, setBusy] = useState(false);
  const card = useRef<ComponentRef<typeof View>>(null);
  const ring = useMemo(() => ringImage(600, 56), []);

  const lever = estimate?.levers.ranked[0];
  if (!estimate || !lever || !isCountry(answers.country)) {
    return (
      <Screen footer={<Button label={t('common.back')} onPress={() => router.back()} />}>
        <Label variant="body">{t('share.noLever')}</Label>
      </Screen>
    );
  }

  const f = FORMATS[format];
  const previewW = Math.min(width - space(4), 360);
  const scale = previewW / f.w;
  const color = factorColor(answers.country, lever.factor);
  const g = lever.yearsGained;

  const share = async () => {
    if (!card.current) return;
    setBusy(true);
    try {
      if (Platform.OS === 'web') {
        const uri = await captureRef(card, { format: 'png', result: 'data-uri', width: f.w, height: f.h });
        const a = document.createElement('a');
        a.href = uri;
        a.download = `vitalic-${format}.png`;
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
        <View style={{ gap: space(1) }}>
          <Button label={t(Platform.OS === 'web' ? 'share.download' : 'share.share')} color={color} disabled={busy} onPress={share} />
          <TextLink label={t('common.back')} onPress={() => router.back()} />
        </View>
      }
    >
      <Label variant="title">{t('share.title')}</Label>
      <ChoiceList
        color={color}
        selected={format}
        onSelect={(v) => setFormat(v as Format)}
        options={(Object.keys(FORMATS) as Format[]).map((k) => ({ value: k, label: FORMATS[k].label }))}
      />
      <Checkbox label={t('share.showNumber')} checked={showNumber} onChange={setShowNumber} accent={color} />

      <Sourced focus={lever.factor} label={t('share.preview')}>
        <View
          ref={card}
          collapsable={false}
          style={[styles.card, { width: previewW, height: f.h * scale, padding: 80 * scale, gap: 40 * scale }]}
        >
          <View style={{ flex: 1 }} />
          {ring ? <Image source={{ uri: ring }} accessibilityIgnoresInvertColors style={{ width: 300 * scale, height: 300 * scale }} /> : null}
          <Label variant="caption" color={colors.textSecondary} style={center}>{t('share.myLever')}</Label>
          <Label variant="title" color={color} style={center}>{t(`factors.${lever.factor}.lever` as StringKey)}</Label>
          {showNumber ? (
            <Label variant="body" style={center}>{t('results.gain', { p50: num(g.p50, 1), p10: num(g.p10, 1), p90: num(g.p90, 1) })}</Label>
          ) : null}
          <Label variant="caption" color={colors.textSecondary} style={center}>{t('share.average')}</Label>
          <View style={{ flex: 1 }} />
          <Label variant="headline">Vitalic</Label>
        </View>
      </Sourced>
    </Screen>
  );
}

const center = { textAlign: 'center', fontVariant: [] } as const;

const styles = StyleSheet.create({
  card: { backgroundColor: colors.base, borderRadius: 16, alignItems: 'center', justifyContent: 'flex-start', borderWidth: 1, borderColor: colors.hairline },
});
