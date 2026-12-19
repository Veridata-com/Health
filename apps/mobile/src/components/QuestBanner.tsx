/**
 * The quest you came here for, at the top of the page it sent you to: what
 * finishes it, and once it is done, its Drops popping out and flying to the
 * counter. Shows nothing when the page was not opened from a quest.
 */
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import type { ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { GameIcon } from '@/components/GameIcon';
import { useFlyFrom } from '@/components/RewardFlight';
import type { Measurable } from '@/components/RewardFlight';
import { questText } from '@/components/retention';
import { Eyebrow, Label } from '@/components/ui';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { DROPS } from '@/retention/drops';
import type { QuestProgress } from '@/retention/engine';
import { useRetention } from '@/retention/useRetention';
import { colors, jobs, radius, space, withAlpha } from '@/theme';

/** What finishes a quest, in plain words. */
export function questGoal(q: QuestProgress): string {
  if (q.kind === 'target' || q.kind === 'weighIn') return t(`retention.questGoal.${q.habit}` as StringKey);
  if (q.kind === 'explore') return t(`retention.questGoal.explore.${q.action}` as StringKey);
  return t(`retention.questGoal.${q.kind}` as StringKey);
}

export function QuestBanner() {
  const { quest } = useLocalSearchParams<{ quest?: string }>();
  const retention = useRetention();
  const flyFrom = useFlyFrom();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const q = quest ? retention?.state.today.quests.find((x) => x.id === quest) : undefined;
  const day = retention?.state.today.day;
  const done = !!q?.done;
  useEffect(() => {
    if (!done || !q || !day) return;
    const timer = setTimeout(() => flyFrom(ref.current as Measurable, `${day}|${q.id}`, DROPS.quest), 350);
    return () => clearTimeout(timer);
  }, [done, q, day, flyFrom]);
  if (!q) return null;
  const color = done ? jobs.primary.fill : jobs.drops.fill;
  return (
    <View style={[styles.card, { borderColor: withAlpha(color, 0.5), backgroundColor: done ? jobs.primary.tint : jobs.drops.tint }]}>
      <View style={{ flex: 1, gap: 4 }}>
        <Eyebrow label={done ? t('retention.questDone') : t('retention.questEyebrow')} color={done ? jobs.primary.text : jobs.drops.text} />
        <Label variant="headline">{questText(q)}</Label>
        <Label variant="caption" color={colors.textSecondary}>
          {questGoal(q)}
        </Label>
      </View>
      <View ref={ref} collapsable={false} style={styles.reward}>
        {done ? <GameIcon name="check" size={28} /> : <GameIcon name="drop" size={28} />}
        <Label variant="headline" color={done ? jobs.primary.text : jobs.drops.text}>{`+${num(DROPS.quest)}`}</Label>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(1.75), borderRadius: radius.card, borderWidth: 2 },
  reward: { alignItems: 'center', gap: 2, minWidth: 48 },
});
