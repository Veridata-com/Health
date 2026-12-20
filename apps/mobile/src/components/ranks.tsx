/**
 * Pieces for the rank screens: names and texts per marker and rank, the
 * badge (the league's tree-of-life badge, one stage per rank), a card per
 * marker and the rank-up line on the check-in screen.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { LeagueBadge } from '@/components/leagueBadge/LeagueBadge';
import { Icon } from '@/components/icons';
import { Card, Label, Meter } from '@/components/ui';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import type { Answers } from '@/quiz/definition';
import { MARKER_DEFS, RANK_IDS, RANK_XP, ROOTED, SLEEP_BEST, stepValue, TOP_STEP } from '@/ranks/engine';
import type { MarkerId, MarkerRank, Progress } from '@/ranks/engine';
import { chapterColors, colors, jobs, space } from '@/theme';
import type { Percentiles } from '@vitalic/engine';
import { Years } from '@/years';

/** The chapter color each marker borrows. */
export const MARKER_COLOR: Record<MarkerId, string> = {
  sleep: chapterColors.sleep,
  movement: chapterColors.movement,
  fitness: chapterColors.fitness,
  diet: chapterColors.food,
  alcohol: chapterColors.substances,
  smoking: chapterColors.substances,
};

export function markerName(m: MarkerId): string {
  return t(`ranks.markers.${m}` as StringKey);
}

export function rankName(rank: number): string {
  return t(`ranks.names.${RANK_IDS[Math.max(0, Math.min(ROOTED, rank))]}` as StringKey);
}

export function adviceText(m: MarkerId, rank: number): string {
  return t(`ranks.advice.${m}.r${rank}` as StringKey);
}

export function taskText(id: string): string {
  const [m, r, n] = id.split('.');
  if (r === 'v') return t(`ranks.variety.${n}` as StringKey);
  return t(`ranks.tasks.${m}.r${r}.t${n}` as StringKey);
}

/** What a rank asks for, for the ladder. */
export function stepText(m: MarkerId, rank: number, a: Answers): string {
  if (rank === 0) return t('ranks.steps.start');
  if (rank === ROOTED) {
    if (m === 'smoking') return t('ranks.steps.rootSmoking');
    if (m === 'fitness') return t('ranks.steps.rootFitness');
    return MARKER_DEFS[m].cadence === 'weekly' ? t('ranks.steps.rootWeekly') : t('ranks.steps.rootDaily');
  }
  const v = stepValue(m, rank, a);
  if (m === 'sleep') {
    // Seven hours is the top step from either side, so long sleepers climb down and short sleepers climb up.
    if (rank === TOP_STEP) return t('ranks.steps.sleepBest', { value: num(SLEEP_BEST) });
    const long = typeof a.sleepHours === 'number' && Math.round(a.sleepHours) > SLEEP_BEST;
    return t(long ? 'ranks.steps.sleepDown' : 'ranks.steps.sleepUp', { value: v === null ? '?' : num(v) });
  }
  if (m === 'diet' && v === 1) return t('ranks.steps.dietOne');
  return t(`ranks.steps.${m}` as StringKey, { value: v === null ? '?' : num(v) });
}

/** The challenge that moves you to the next rank. */
export function challengeText(m: MarkerId, r: MarkerRank, a: Answers): string | null {
  if (!r.next) return null;
  const k = r.rank + 1;
  const { need, window } = r.next;
  if (k === ROOTED) {
    if (m === 'smoking') return t('ranks.challenge.rootSmoking', { need: num(need) });
    if (m === 'fitness') return t('ranks.challenge.rootFitness');
    const key = MARKER_DEFS[m].cadence === 'weekly' ? 'ranks.challenge.rootWeekly' : 'ranks.challenge.rootDaily';
    return t(key, { need: num(need), window: num(window) });
  }
  const v = stepValue(m, k, a);
  if (m === 'diet' && v === 1) return t('ranks.challenge.dietOne', { need: num(need), window: num(window) });
  return t(`ranks.challenge.${m}` as StringKey, { value: v === null ? '?' : num(v), need: num(need), window: num(window) });
}

export function progressText(p: Progress): string {
  return t(`ranks.progress.${p.unit}` as StringKey, { have: num(p.have), need: num(p.need), window: num(p.window) });
}

export function RankBadge({ rank, size = 56, dim = false }: { rank: number; size?: number; dim?: boolean }) {
  return <LeagueBadge tier={Math.max(0, Math.min(ROOTED, rank))} size={size} dim={dim} />;
}

/** One marker on the overview: badge, rank, progress to the next rank and what it is worth. */
export function MarkerCard({ r, gain, gainsReady }: { r: MarkerRank; gain: Percentiles | undefined; gainsReady: boolean }) {
  const color = MARKER_COLOR[r.marker];
  const progress = r.next ? Math.min(1, r.next.have / r.next.need) : 1;
  return (
    <Card
      accessibilityLabel={`${markerName(r.marker)}. ${rankName(r.rank)}. ${t('ranks.rankOf', { n: r.rank + 1 })}`}
      onPress={() => router.push({ pathname: '/rank/[id]', params: { id: r.marker } } as unknown as Href)}
    >
      <View style={styles.row}>
        <RankBadge rank={r.rank} size={64} />
        <View style={{ flex: 1, gap: 2 }}>
          <Label variant="caption" color={color} style={{ fontWeight: '800' }}>
            {markerName(r.marker).toUpperCase()}
          </Label>
          <Label variant="headline">{rankName(r.rank)}</Label>
          <Label variant="caption" color={colors.textSecondary}>
            {r.next ? t('ranks.next', { rank: rankName(r.rank + 1) }) : t('ranks.top')}
          </Label>
        </View>
        <Icon name="chevron" color={colors.textTertiary} size={18} stroke={2.6} />
      </View>
      <Meter value={progress} color={color} height={12} />
      <View style={styles.row}>
        <Label variant="caption" color={colors.textSecondary} style={{ flex: 1 }}>
          {r.next ? progressText(r.next) : t('ranks.top')}
        </Label>
        {gainsReady && gain && r.next ? (
          <Years value={gain} source="ranks" headline={t('ranks.headline')} size="inline" pressable={false} label={t('ranks.atNext', { rank: rankName(r.rank + 1) })} />
        ) : null}
      </View>
    </Card>
  );
}

/** The link to the ranks from other screens. */
export function RanksLinkCard({ ranks }: { ranks: MarkerRank[] }) {
  return (
    <Card onPress={() => router.push('/ranks' as Href)} accessibilityLabel={t('ranks.open')}>
      <View style={styles.row}>
        <View style={styles.stack}>
          {ranks.slice(0, 4).map((r, i) => (
            <View key={r.marker} style={{ marginLeft: i === 0 ? 0 : -14 }}>
              <RankBadge rank={r.rank} size={40} />
            </View>
          ))}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Label variant="headline">{t('ranks.open')}</Label>
          <Label variant="caption" color={colors.textSecondary}>
            {t('ranks.openHelp')}
          </Label>
        </View>
        <Icon name="chevron" color={colors.textTertiary} size={18} stroke={2.6} />
      </View>
    </Card>
  );
}

/** Rank-ups earned on a day, for the check-in's saved screen. */
export function RankUpLines({ ranks, day }: { ranks: MarkerRank[]; day: string }) {
  const ups = ranks.flatMap((r) => r.ups.filter((u) => u.day === day).map((u) => ({ marker: r.marker, rank: u.rank })));
  if (ups.length === 0) return null;
  return (
    <View style={{ gap: space(1) }}>
      {ups.map((u) => (
        <View key={`${u.marker}-${u.rank}`} style={styles.row}>
          <RankBadge rank={u.rank} size={36} />
          <Label variant="body" color={jobs.points.text} style={{ flex: 1, fontWeight: '800' }}>
            {t('ranks.rankUp', { marker: markerName(u.marker), rank: rankName(u.rank) })}
          </Label>
          <Label variant="caption" color={jobs.points.text} style={{ fontWeight: '800' }}>
            {`+${num(RANK_XP.rankUp)}`}
          </Label>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  stack: { flexDirection: 'row', alignItems: 'center' },
});
