/**
 * Milestones: every milestone with its tier and how far the next one is,
 * the level and the streak freezes held.
 */
import { router } from 'expo-router';
import { BackBar } from '@/components/BackBar';
import { Gate } from '@/components/journey';
import { BadgeGrid, FreezeRow, LevelBar } from '@/components/retention';
import { Button, Card, Label, Reveal, Screen } from '@/components/ui';
import { t } from '@/i18n';
import { useRetention } from '@/retention/useRetention';
import { colors, space } from '@/theme';

/** Opens on a later day of the path; until then a link here shows the lock. */
export default function MilestonesRoute() {
  return (
    <Gate feature="badges">
      <Milestones />
    </Gate>
  );
}

function Milestones() {
  const retention = useRetention();
  return (
    <Screen>
      <BackBar fallback="/league" />
      <Reveal index={0} style={{ gap: space(1) }}>
        <Label variant="title">{t('retention.milestonesTitle')}</Label>
        <Label variant="body" color={colors.textSecondary}>
          {t('retention.milestonesHelp')}
        </Label>
      </Reveal>
      {retention ? (
        <>
          <Reveal index={1}>
            <Card>
              <LevelBar state={retention.state} />
              <Label variant="caption" color={colors.textSecondary}>
                {t('retention.pointsWhy')}
              </Label>
            </Card>
          </Reveal>
          <Reveal index={2}>
            <Card>
              <FreezeRow freezes={retention.state.freezes} max={retention.state.maxFreezes} />
            </Card>
          </Reveal>
          <Reveal index={3}>
            <BadgeGrid badges={retention.badges} />
          </Reveal>
        </>
      ) : (
        <>
          <Label variant="body">{t('results.missing')}</Label>
          <Button label={t('results.toQuiz')} onPress={() => router.replace('/quiz')} />
        </>
      )}
    </Screen>
  );
}
