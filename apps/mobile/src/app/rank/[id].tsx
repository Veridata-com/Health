/**
 * One marker's ladder: the rank you hold, the challenge to the next one with
 * your progress and what it is worth, advice and tasks for this rank, and
 * the whole ladder from Seed to Deep roots.
 */
import { router, useLocalSearchParams } from 'expo-router';
import type { Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { BackBar } from '@/components/BackBar';
import { MissingAnswers } from '@/components/MissingAnswers';
import { adviceText, challengeText, MARKER_COLOR, markerName, progressText, RankBadge, rankName, stepText } from '@/components/ranks';
import { TaskRow } from '@/components/proof';
import { Card, Eyebrow, Label, Meter, Reveal, Screen, TextLink } from '@/components/ui';
import { num, t } from '@/i18n';
import { useQuiz } from '@/quiz/store';
import { RANK_COUNT, RANK_XP, taskIds, varietyTaskIds } from '@/ranks/engine';
import type { MarkerId } from '@/ranks/engine';
import { useRanks } from '@/ranks/useRanks';
import { colors, jobs, radius, space, withAlpha } from '@/theme';
import { Years } from '@/years';

export default function RankDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { answers } = useQuiz();
  const { ranks, gains, gainsReady, ready } = useRanks();
  const r = ranks.find((x) => x.marker === id);
  if (!ready || !r) return <MissingAnswers />;
  const m = r.marker as MarkerId;
  const color = MARKER_COLOR[m];
  const challenge = challengeText(m, r, answers);
  const gain = gains[m];
  const variety = varietyTaskIds(answers);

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
        <Card style={{ gap: space(1.25) }}>
          <Label variant="headline">{t('ranks.tasksTitle')}</Label>
          <Label variant="caption" color={colors.textSecondary}>
            {t('proof.tasksHelp')}
          </Label>
          {taskIds(m, r.rank).map((tid) => (
            <TaskRow key={tid} id={tid} color={color} />
          ))}
          {m === 'diet' && variety.length > 0 ? (
            <>
              <Label variant="headline">{t('ranks.variety.title')}</Label>
              <Label variant="caption" color={colors.textSecondary}>
                {t('ranks.variety.help')}
              </Label>
              {variety.map((tid) => (
                <TaskRow key={tid} id={tid} color={color} />
              ))}
            </>
          ) : null}
          <TextLink label={t('proof.open')} onPress={() => router.push('/proof' as Href)} />
        </Card>
      </Reveal>

      <Reveal index={3}>
        <Card style={{ gap: space(1.5) }}>
          <Label variant="headline">{t('ranks.ladder')}</Label>
          {m === 'sleep' ? (
            <Label variant="caption" color={colors.textSecondary}>
              {t('ranks.sleepWhy')}
            </Label>
          ) : null}
          <View>
            {Array.from({ length: RANK_COUNT }, (_, i) => RANK_COUNT - 1 - i).map((k) => {
              const here = k === r.rank;
              const climbed = k <= r.rank;
              return (
                <View key={k} style={styles.rung}>
                  <View style={styles.rail}>
                    <View style={[styles.railPart, { backgroundColor: k === RANK_COUNT - 1 ? 'transparent' : k < r.rank ? color : colors.hairline }]} />
                    <RankBadge rank={k} size={here ? 56 : 44} dim={k > r.rank} />
                    <View style={[styles.railPart, { backgroundColor: k === 0 ? 'transparent' : climbed ? color : colors.hairline }]} />
                  </View>
                  <View style={[styles.step, here && { backgroundColor: withAlpha(color, 0.12), borderColor: color }]}>
                    <View style={styles.stepHead}>
                      <Label variant="headline" color={k > r.rank ? colors.textSecondary : colors.text} style={{ flex: 1 }}>
                        {rankName(k)}
                      </Label>
                      {here ? (
                        <View style={[styles.here, { backgroundColor: color }]}>
                          <Label variant="micro" color={colors.onFill}>
                            {t('ranks.youAreHere')}
                          </Label>
                        </View>
                      ) : null}
                    </View>
                    <Label variant="caption" color={colors.textSecondary}>
                      {stepText(m, k, answers)}
                    </Label>
                  </View>
                </View>
              );
            })}
          </View>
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
  rung: { flexDirection: 'row', alignItems: 'stretch', gap: space(1.25) },
  rail: { width: 60, alignItems: 'center' },
  railPart: { flex: 1, minHeight: space(1), width: 6, borderRadius: 3 },
  step: { flex: 1, justifyContent: 'center', gap: 2, marginVertical: space(0.5), padding: space(1.25), borderRadius: radius.inner, borderWidth: 2, borderColor: 'transparent' },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  here: { paddingHorizontal: space(1), paddingVertical: 2, borderRadius: radius.pill },
});
