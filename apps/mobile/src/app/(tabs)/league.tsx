/**
 * League: this week's league against your own past weeks, the weeks before
 * and the milestones. Opens on day 4 of the path; milestones on day 6.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Icon } from '@/components/icons';
import { Gate, Locked } from '@/components/journey';
import { LeagueBadge } from '@/components/leagueBadge/LeagueBadge';
import { BadgeTile, LeagueCard, leagueName } from '@/components/retention';
import { Button, Card, Label, Reveal, Screen } from '@/components/ui';
import { TopBar } from '@/components/TopBar';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import type { BadgeState, WeekResult } from '@/retention/engine';
import { useRetention } from '@/retention/useRetention';
import { colors, jobs, space } from '@/theme';
import { dateText } from '@/tracking/format';
import { useTracking } from '@/tracking/TrackingProvider';

/** Past weeks shown. */
const HISTORY_WEEKS = 8;

export default function LeagueRoute() {
  return (
    <Gate feature="league" tabs>
      <League />
    </Gate>
  );
}

function League() {
  const { today } = useTracking();
  const retention = useRetention();
  const state = retention?.state ?? null;
  const past = state ? state.league.history.filter((w) => w.move !== null).reverse().slice(0, HISTORY_WEEKS) : [];

  return (
    <Screen tabs>
      <Reveal index={0}>
        <View style={{ gap: space(1.5) }}>
          <TopBar state={state} />
          <View style={{ gap: 2 }}>
            <Label variant="title">{t('tabScreens.leagueTitle')}</Label>
            <Label variant="caption" color={colors.textSecondary}>
              {t('tabScreens.leagueHelp')}
            </Label>
          </View>
        </View>
      </Reveal>

      {state && retention ? (
        <>
          <Reveal index={1}>
            <LeagueCard state={state} today={today} />
          </Reveal>
          <Reveal index={2}>
            <Card>
              <Label variant="headline">{t('tabScreens.historyTitle')}</Label>
              {past.length > 0 ? past.map((w) => <WeekRow key={w.start} week={w} />) : (
                <Label variant="caption" color={colors.textSecondary}>
                  {t('tabScreens.historyEmpty')}
                </Label>
              )}
            </Card>
          </Reveal>
          <Reveal index={3}>
            <Locked feature="badges">
              <Milestones badges={retention.badges} />
            </Locked>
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

function WeekRow({ week }: { week: WeekResult }) {
  const move = week.move ?? 'stay';
  return (
    <View style={styles.week}>
      <LeagueBadge tier={week.tier} size={32} />
      <View style={{ flex: 1, gap: 2 }}>
        <Label variant="body">{t('tabScreens.weekOf', { date: dateText(week.start, 'short') })}</Label>
        <Label variant="caption" color={colors.textSecondary}>
          {`${leagueName(week.tier)} · ${t('tabScreens.weekPoints', { points: num(week.points) })}`}
        </Label>
      </View>
      <Label variant="caption" color={move === 'up' ? jobs.primary.text : move === 'down' ? jobs.streak.text : colors.textSecondary} style={{ fontWeight: '800' }}>
        {t(`tabScreens.move.${move}` as StringKey)}
      </Label>
    </View>
  );
}

/** The two milestones closest to their next tier, and the way to all of them. */
function Milestones({ badges }: { badges: BadgeState[] }) {
  const progress = (b: BadgeState) => {
    const floor = b.def.tiers[b.tier - 1] ?? 0;
    return (b.value - floor) / ((b.next as number) - floor);
  };
  const closest = badges.filter((b) => b.next !== null).sort((a, b) => progress(b) - progress(a)).slice(0, 2);
  return (
    <View style={{ gap: space(1.5) }}>
      <Card onPress={() => router.push('/milestones' as Href)} accessibilityLabel={t('retention.milestonesAll')}>
        <View style={styles.week}>
          <View style={{ flex: 1, gap: 2 }}>
            <Label variant="headline">{t('retention.milestonesTitle')}</Label>
            <Label variant="caption" color={colors.textSecondary}>
              {t('tabScreens.badgesHelp')}
            </Label>
          </View>
          <Icon name="chevron" color={colors.textTertiary} size={18} />
        </View>
      </Card>
      <View style={styles.twoUp}>
        {closest.map((b) => (
          <View key={b.def.id} style={{ flex: 1 }}>
            <BadgeTile badge={b} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  twoUp: { flexDirection: 'row', gap: space(2) },
});
