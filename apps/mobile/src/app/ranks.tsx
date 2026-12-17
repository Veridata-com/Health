/**
 * Ranks: one ladder per health marker, with the rank you hold, the
 * progress to the next one and what that rank is worth in years. Drinkers
 * and smokers also get the weekly check-in here.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { View } from 'react-native';
import { BackBar } from '@/components/BackBar';
import { MissingAnswers } from '@/components/MissingAnswers';
import { MarkerCard } from '@/components/ranks';
import { GameIcon } from '@/components/GameIcon';
import { Button, Card, Label, Reveal, Screen } from '@/components/ui';
import { t } from '@/i18n';
import { mondayOf } from '@/ranks/engine';
import { useRanks } from '@/ranks/useRanks';
import { colors, space } from '@/theme';
import { useTracking } from '@/tracking/TrackingProvider';

export default function Ranks() {
  const { ranks, gains, gainsReady, ready } = useRanks();
  const { weeks, today } = useTracking();
  if (!ready) return <MissingAnswers />;
  const weekly = ranks.some((r) => r.marker === 'alcohol' || r.marker === 'smoking');
  const logged = weeks.some((w) => w.week === mondayOf(today));

  return (
    <Screen>
      <BackBar fallback="/quests" />
      <Reveal index={0}>
        <View style={{ gap: space(1) }}>
          <Label variant="title">{t('ranks.title')}</Label>
          <Label variant="body" color={colors.textSecondary}>
            {t('ranks.help')}
          </Label>
        </View>
      </Reveal>
      {weekly ? (
        <Reveal index={1}>
          <Card style={{ gap: space(1.5) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5) }}>
              <GameIcon name="flag" size={36} />
              <View style={{ flex: 1, gap: 2 }}>
                <Label variant="headline">{logged ? t('ranks.weekly.done') : t('ranks.weekly.card')}</Label>
                <Label variant="caption" color={colors.textSecondary}>
                  {t('ranks.weekly.cardBody')}
                </Label>
              </View>
            </View>
            <Button label={t('ranks.weekly.title')} variant={logged ? 'outline' : undefined} job="primary" onPress={() => router.push('/weekly' as Href)} />
          </Card>
        </Reveal>
      ) : null}
      {ranks.map((r, i) => (
        <Reveal key={r.marker} index={i + 2}>
          <MarkerCard r={r} gain={gains[r.marker]} gainsReady={gainsReady} />
        </Reveal>
      ))}
      <Card onPress={() => router.push('/proof' as Href)} accessibilityLabel={t('proof.title')}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1.5) }}>
          <GameIcon name="star" size={36} />
          <View style={{ flex: 1, gap: 2 }}>
            <Label variant="headline">{t('proof.title')}</Label>
            <Label variant="caption" color={colors.textSecondary}>
              {t('proof.tag')}
            </Label>
          </View>
        </View>
      </Card>
      <Label variant="caption" color={colors.textSecondary}>
        {t('ranks.private')}
      </Label>
    </Screen>
  );
}
