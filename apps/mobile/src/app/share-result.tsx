/**
 * Share my result: a card with the age people with your answers live to,
 * the range, and your biggest risk, ready for stories or a post. The preview
 * is the image that is shared. While the causes are still closed on the
 * path, the card shows your top change instead, so the share does not
 * reveal them first.
 */
import * as Sharing from 'expo-sharing';
import { useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { BackBar } from '@/components/BackBar';
import { MissingAnswers } from '@/components/MissingAnswers';
import { ResultShareCard } from '@/components/ResultShareCard';
import type { CardTheme, ResultCardData } from '@/components/ResultShareCard';
import { Segmented } from '@/components/tracking';
import { Button, Eyebrow, Label, Screen } from '@/components/ui';
import { causeText } from '@/data/sources';
import { TRACKING } from '@/features';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { useJourney } from '@/journey/useJourney';
import { isCountry, nationalAtAge, resultsFor } from '@/model/run';
import { useQuiz } from '@/quiz/store';
import { colors, jobs, space } from '@/theme';

const FORMATS = {
  story: { w: 1080, h: 1920, label: '9:16' },
  square: { w: 1080, h: 1080, label: '1:1' },
} as const;
type Format = keyof typeof FORMATS;

export default function ShareResult() {
  const { answers, loaded } = useQuiz();
  const journey = useJourney();
  const { width } = useWindowDimensions();
  const estimate = useMemo(() => (loaded ? resultsFor(answers) : null), [loaded, answers]);
  const [format, setFormat] = useState<Format>('square');
  const [theme, setTheme] = useState<CardTheme>('ink');
  const [busy, setBusy] = useState(false);
  const card = useRef<ComponentRef<typeof View>>(null);

  if (!estimate || !isCountry(answers.country) || typeof answers.age !== 'number') return <MissingAnswers />;

  const le = estimate.result.lifeExpectancy;
  const country = answers.country;
  const national = nationalAtAge(country, answers.sex === 'female' ? 'female' : 'male', answers.age);
  const diff = le.p50 - national;
  const causesOpen = !TRACKING || journey.unlocked('causes');
  const topCause = [...estimate.result.causes].filter((c) => c.cause !== 'other').sort((a, b) => b.share.p50 - a.share.p50)[0];
  const topLever = estimate.levers.ranked[0];
  const data: ResultCardData = {
    hero: t('results.hero', { value: num(le.p50) }),
    range: t('results.range', { low: num(le.p10), high: num(le.p90) }),
    compare: diff >= 0.05 ? t('shareResult.above', { value: num(diff, 1), country: t(`countries.${country}` as StringKey) }) : null,
    detailLabel: causesOpen && topCause ? t('shareResult.biggestRisk') : t('shareResult.topChange'),
    detail: causesOpen && topCause ? causeText(topCause.cause) : topLever ? t(`factors.${topLever.factor}.lever` as StringKey) : t('shareResult.onTarget'),
  };

  const f = FORMATS[format];
  const previewW = Math.min(width - space(6), 340);
  const previewH = (f.h / f.w) * previewW;

  const share = async () => {
    if (!card.current) return;
    setBusy(true);
    try {
      if (Platform.OS === 'web') {
        const uri = await captureRef(card, { format: 'png', result: 'data-uri', width: f.w, height: f.h });
        const a = document.createElement('a');
        a.href = uri;
        a.download = `vitalic-result-${format}.png`;
        a.click();
      } else {
        const uri = await captureRef(card, { format: 'png', result: 'tmpfile', width: f.w, height: f.h });
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: t('shareResult.title') });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen footer={<Button label={t(Platform.OS === 'web' ? 'share.download' : 'share.share')} job="primary" disabled={busy} onPress={share} />}>
      <BackBar fallback="/results" />
      <View style={{ gap: space(1) }}>
        <Label variant="title">{t('shareResult.title')}</Label>
        <Label variant="body" color={colors.textSecondary}>
          {t('shareResult.help')}
        </Label>
      </View>
      <View style={{ flexDirection: 'row', gap: space(2) }}>
        <View style={{ flex: 1, gap: space(1) }}>
          <Eyebrow label={t('share.style')} color={colors.textSecondary} />
          <Segmented color={jobs.primary.text} value={theme} onChange={(v) => setTheme(v)} options={[{ value: 'ink', label: t('share.theme.ink') }, { value: 'paper', label: t('share.theme.paper') }]} />
        </View>
        <View style={{ flex: 1, gap: space(1) }}>
          <Eyebrow label={t('share.size')} color={colors.textSecondary} />
          <Segmented color={jobs.primary.text} value={format} onChange={(v) => setFormat(v)} options={(Object.keys(FORMATS) as Format[]).map((k) => ({ value: k, label: FORMATS[k].label }))} />
        </View>
      </View>
      <View style={{ alignItems: 'center' }}>
        <View style={{ borderRadius: 18, overflow: 'hidden' }}>
          <View ref={card} collapsable={false} accessibilityLabel={t('share.preview')}>
            <ResultShareCard data={data} width={previewW} height={previewH} theme={theme} />
          </View>
        </View>
      </View>
      <Label variant="caption" color={colors.textSecondary}>
        {t('share.average')}
      </Label>
      {!causesOpen ? (
        <Label variant="caption" color={colors.textSecondary}>
          {t('shareResult.causesLater')}
        </Label>
      ) : null}
    </Screen>
  );
}
