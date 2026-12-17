/**
 * One marker's ladder: the rank you hold, the challenge to the next one with
 * your progress and what it is worth, advice and tasks for this rank, and
 * the whole ladder from Seed to Deep roots.
 */
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { BackBar } from '@/components/BackBar';
import { MissingAnswers } from '@/components/MissingAnswers';
import { adviceText, challengeText, MARKER_COLOR, markerName, progressText, RankBadge, rankName, stepText, taskText } from '@/components/ranks';
import { Card, Checkbox, Eyebrow, Label, Meter, Reveal, Screen } from '@/components/ui';
import { num, t } from '@/i18n';
import { useQuiz } from '@/quiz/store';
import { RANK_COUNT, RANK_XP, taskIds } from '@/ranks/engine';
import type { MarkerId } from '@/ranks/engine';
import { useRanks } from '@/ranks/useRanks';
import { colors, jobs, radius, space, withAlpha } from '@/theme';
import { useTracking } from '@/tracking/TrackingProvider';
import { Years } from '@/years';

export default function RankDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { answers } = useQuiz();
  const { ticks, tick } = useTracking();
  const { ranks, gains, gainsReady, ready } = useRanks();
  const r = ranks.find((x) => x.marker === id);
  if (!ready || !r) return <MissingAnswers />;
  const m = r.marker as MarkerId;
  const color = MARKER_COLOR[m];
  const challenge = challengeText(m, r, answers);
  const gain = gains[m];
  const done = new Set(ticks.map((x) => x.id));

  return (
    <Screen>
      <BackBar fallback="/ranks" />
      <Reveal index={0}>
        <View style={styles.hero}>
          <RankBadge rank={r.rank} size={120} />
          <Eyebrow label={markerName(m)} color={color} />
          <Label variant="title" style={{ textAlign: 'center' }}>
            {rankName(r.rank)}
          </Label>
          <Label variant="caption" color={colors.textSecondary}>
            {t('ranks.rankOf', { n: r.rank + 1 })}
            {r.ups.length === 0 ? `  ·  ${t('ranks.fromQuiz')}` : ''}
          </Label>
        </View>
      </Reveal>

      <Reveal index={1}>
        <Card style={{ gap: space(1.5), borderColor: withAlpha(color, 0.5) }}>
          <Eyebrow label={r.next ? t('ranks.challengeTitle') : t('ranks.top')} color={color} />
          {challenge ? <Label variant="headline">{challenge}</Label> : null}
          {r.next ? (
            <>
              <Meter value={Math.min(1, r.next.have / r.next.need)} color={color} />
              <Label variant="caption" color={colors.textSecondary}>
                {progressText(r.next)}
              </Label>
              <View style={styles.rowBetween}>
                <Label variant="caption" color={jobs.points.text} style={{ fontWeight: '800' }}>
                  {t('ranks.rankUpXp', { xp: RANK_XP.rankUp })}
                </Label>
                {gainsReady && gain ? (
                  <Years value={gain} source="ranks" headline={t('ranks.headline')} size="inline" label={t('ranks.atNext', { rank: rankName(r.rank + 1) })} />
                ) : null}
              </View>
              {gainsReady && !gain ? (
                <Label variant="caption" color={colors.textSecondary}>
                  {t('ranks.noYears')}
                </Label>
              ) : null}
            </>
          ) : null}
          <Label variant="body">{adviceText(m, r.rank)}</Label>
        </Card>
      </Reveal>

      <Reveal index={2}>
        <Card style={{ gap: space(1) }}>
          <Label variant="headline">{t('ranks.tasksTitle')}</Label>
          {taskIds(m, r.rank).map((tid) => (
            <Checkbox
              key={tid}
              checked={done.has(tid)}
              onChange={(next) => (next ? tick(tid) : undefined)}
              label={taskText(tid)}
              help={done.has(tid) ? t('ranks.taskDone') : t('ranks.taskXp', { xp: RANK_XP.task })}
              accent={color}
            />
          ))}
        </Card>
      </Reveal>

      <Reveal index={3}>
        <Card style={{ gap: space(1.25) }}>
          <Label variant="headline">{t('ranks.ladder')}</Label>
          {Array.from({ length: RANK_COUNT }, (_, i) => RANK_COUNT - 1 - i).map((k) => {
            const here = k === r.rank;
            return (
              <View key={k} style={[styles.step, here && { backgroundColor: withAlpha(color, 0.12), borderColor: color }]}>
                <RankBadge rank={k} size={44} dim={k > r.rank} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Label variant="headline" color={k > r.rank ? colors.textSecondary : colors.text}>
                    {rankName(k)}
                  </Label>
                  <Label variant="caption" color={colors.textSecondary}>
                    {stepText(m, k, answers)}
                  </Label>
                </View>
                <Label variant="caption" color={colors.textTertiary}>
                  {num(k + 1)}
                </Label>
              </View>
            );
          })}
        </Card>
      </Reveal>
      <Label variant="caption" color={colors.textSecondary}>
        {t('ranks.private')}
      </Label>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space(1), paddingTop: space(1) },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(1) },
  step: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(1), borderRadius: radius.inner, borderWidth: 2, borderColor: 'transparent' },
});
