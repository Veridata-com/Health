/**
 * Shown when locked causes are tapped on day 1: the causes open with the
 * first daily check-in, so the check-in that follows is clearly the way in
 * and not a wrong turn.
 */
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { BackBar } from '@/components/BackBar';
import { GameIcon } from '@/components/GameIcon';
import { IntroRow } from '@/components/IntroRow';
import { UNLOCK_CAUSES_HREF } from '@/components/UnlockCausesCard';
import { Button, Label, Screen } from '@/components/ui';
import { t } from '@/i18n';
import { XP } from '@/retention/engine';
import { colors, jobs, radius, space } from '@/theme';

export default function CausesIntro() {
  return (
    <Screen
      footer={
        <>
          <Button label={t('causesIntro.start')} job="primary" onPress={() => router.replace(UNLOCK_CAUSES_HREF)} />
          <Button label={t('causesIntro.later')} variant="outline" onPress={() => (router.canGoBack() ? router.back() : router.replace('/results'))} />
        </>
      }
    >
      <BackBar />
      <View style={styles.hero}>
        <GameIcon name="chest" size={112} />
      </View>
      <Label variant="title" style={styles.center}>
        {t('causesIntro.title')}
      </Label>
      <Label variant="body" color={colors.textSecondary} style={styles.center}>
        {t('causesIntro.body')}
      </Label>
      <View style={styles.rows}>
        <IntroRow icon="stopwatch" text={t('causesIntro.row1')} />
        <IntroRow icon="padlock" text={t('causesIntro.row2')} />
      </View>
      <View style={styles.reward}>
        <GameIcon name="bolt" size={20} />
        <Label variant="headline" color={jobs.points.text}>
          {t('results.unlockCauses.reward', { xp: XP.checkIn })}
        </Label>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: space(1) },
  center: { textAlign: 'center' },
  rows: { gap: space(2), marginVertical: space(1) },
  reward: { flexDirection: 'row', alignItems: 'center', gap: space(0.75), alignSelf: 'center', backgroundColor: jobs.points.tint, borderRadius: radius.pill, paddingHorizontal: space(1.5), paddingVertical: space(0.75) },
});
