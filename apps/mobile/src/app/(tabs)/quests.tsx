/**
 * Quests: today's three quests and the chest they fill, this week's days,
 * the monthly challenge and the level. Chests open on day 5 of the path;
 * until then the quests stand alone and the chest shows its lock.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LockedCard } from '@/components/journey';
import { LevelBar, MonthCard, QuestList, WeekStrip } from '@/components/retention';
import { RanksLinkCard } from '@/components/ranks';
import { useRankList } from '@/ranks/useRanks';
import { Button, Card, Label, Reveal, Screen } from '@/components/ui';
import { TopBar } from '@/components/TopBar';
import { PlusNudge } from '@/plus/components';
import { t } from '@/i18n';
import { useJourney } from '@/journey/useJourney';
import { resultsFor } from '@/model/run';
import { useQuiz } from '@/quiz/store';
import { useRetention } from '@/retention/useRetention';
import { colors, jobs, space } from '@/theme';
import { dateText } from '@/tracking/format';
import { useTracking } from '@/tracking/TrackingProvider';

export default function Quests() {
  const { answers } = useQuiz();
  const { habits, today } = useTracking();
  const retention = useRetention();
  const journey = useJourney();
  const top = useMemo(() => resultsFor(answers)?.levers.ranked[0]?.factor ?? null, [answers]);
  const state = retention?.state ?? null;
  const chests = journey.unlocked('chests');
  const ranks = useRankList();

  return (
    <Screen tabs>
      <Reveal index={0}>
        <View style={{ gap: space(1.5) }}>
          <TopBar state={state} />
          <View style={{ gap: 2 }}>
            <Label variant="title">{t('tabScreens.questsTitle')}</Label>
            <Label variant="caption" color={colors.textSecondary}>
              {t('tabScreens.questsHelp')}
            </Label>
          </View>
        </View>
      </Reveal>

      {state ? (
        <>
          <Reveal index={1} style={{ gap: space(1.5) }}>
            <Card>
              {/* Before chests open, the list leaves its chest out and the lock stands below. */}
              <QuestList quests={state.today.quests} habits={habits} topLever={top} chest={state.today.chest} compact={!chests} day={today} />
            </Card>
            {ranks && ranks.length > 0 ? <RanksLinkCard ranks={ranks} /> : null}
            <PlusNudge text={t('plus.nudges.quests')} source="quests" headline={t('years.headline.quest')} />
          </Reveal>
          {!chests ? (
            <Reveal index={2}>
              <LockedCard feature="chests" />
            </Reveal>
          ) : null}
          <Reveal index={3}>
            <Card>
              <WeekStrip state={state} today={today} />
              <View style={styles.rule} />
              <MonthCard state={state} />
              <View style={styles.rule} />
              <LevelBar state={state} />
            </Card>
          </Reveal>
          <Reveal index={4}>
            <Pressable accessibilityRole="button" onPress={() => router.push('/pause' as Href)} hitSlop={8} style={styles.pause}>
              <View style={styles.pauseBars}>
                <View style={styles.pauseBar} />
                <View style={styles.pauseBar} />
              </View>
              <Label variant="caption" color={jobs.drops.text} style={{ flex: 1, fontWeight: '800' }}>
                {state.activePause
                  ? state.activePause.from <= today
                    ? t('retention.pause.active', { date: dateText(state.activePause.to, 'short') })
                    : t('retention.pause.upcoming', { date: dateText(state.activePause.from, 'short') })
                  : t('retention.pause.open')}
              </Label>
            </Pressable>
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

const styles = StyleSheet.create({
  rule: { height: 2, backgroundColor: colors.hairline },
  pause: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  pauseBars: { flexDirection: 'row', gap: 3 },
  pauseBar: { width: 4, height: 12, borderRadius: 2, backgroundColor: jobs.drops.text },
});
