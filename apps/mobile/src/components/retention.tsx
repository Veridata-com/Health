/**
 * Pieces for the daily loop: the streak and level chips, the level bar, the
 * week strip, today's quests, the next habit about to count, milestones and
 * the celebration shown when something new is earned.
 */
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useCountUp } from '@/components/CountUp';
import { GameIcon } from '@/components/GameIcon';
import { LeagueBadge } from '@/components/leagueBadge/LeagueBadge';
import { Nunio } from '@/components/Nunio';
import { playSound } from '@/sound';
import { NunioSays } from '@/components/NunioSays';
import { Icon } from '@/components/icons';
import type { IconName } from '@/components/icons';
import { Button, Eyebrow, IconTile, Label, shade } from '@/components/ui';
import { language, num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { compactCount } from '@/retention/compact';
import { DROPS } from '@/retention/drops';
import { useFlyFrom } from '@/components/RewardFlight';
import type { Measurable } from '@/components/RewardFlight';
import { LEAGUES, MASTERY, MAX_FREEZES, XP } from '@/retention/engine';
import type { BadgeState, Celebration, Chest, HabitMastery, QuestProgress, RetentionState } from '@/retention/engine';
import { chapterColors, chapterGradient, chapterOrder, colors, jobs, radius, space, springs, withAlpha } from '@/theme';
import type { ChapterId } from '@/theme';
import { MIN_DAYS, parseDay, SMOKE_FREE_DAYS } from '@/tracking/habits';
import type { Habit, HabitStatus } from '@/tracking/habits';
import { habitName } from '@/tracking/format';
import { questHeadline, useWorths, worthForQuest, worthLabel, Years } from '@/years';

/** The streak color: warm, the color of a flame (the text tone, so it reads on white). */
export const STREAK_COLOR = jobs.streak.text;
/** Points and levels. */
export const LEVEL_COLOR = jobs.points.text;
/** Freezes. */
export const FREEZE_COLOR = jobs.freeze.text;

/** A pulse that draws the eye while something waits for today. */
function usePulse(on: boolean) {
  const reduce = useReducedMotion();
  const v = useSharedValue(1);
  useEffect(() => {
    if (!on || reduce) {
      v.value = 1;
      return;
    }
    v.value = withRepeat(withSequence(withTiming(1.12, { duration: 700 }), withTiming(1, { duration: 700 })), -1);
  }, [on, reduce, v]);
  return useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }));
}

/** A lit flame sways a little, like a real one. */
function useFlicker(on: boolean) {
  const reduce = useReducedMotion();
  const r = useSharedValue(0);
  useEffect(() => {
    if (!on || reduce) {
      r.value = 0;
      return;
    }
    r.value = withRepeat(withSequence(withTiming(-7, { duration: 380 }), withTiming(5, { duration: 420 }), withTiming(0, { duration: 360 })), -1);
  }, [on, reduce, r]);
  return useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
}

/** The streak in the top bar: lit once today is full, grey and waiting before that. */
export function StreakChip({ state, onPress }: { state: RetentionState; onPress?: () => void }) {
  const lit = state.today.full;
  const pulse = usePulse(state.atRisk);
  const flicker = useFlicker(lit);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={state.streak > 0 ? streakText(state.streak) : t('retention.streakNone')}
      onPress={onPress}
      hitSlop={6}
      style={styles.chip}
    >
      <Animated.View style={[pulse, flicker]}>
        <GameIcon name="flame" size={26} muted={!lit && state.streak === 0} />
      </Animated.View>
      <Label variant="headline" color={lit || state.streak > 0 ? jobs.streak.text : colors.textTertiary} style={styles.chipNum}>
        {num(state.streak)}
      </Label>
      {state.freezes > 0 ? (
        <View style={styles.freezeDots}>
          {Array.from({ length: state.freezes }, (_, i) => (
            <View key={i} style={[styles.freezeDot, { backgroundColor: jobs.freeze.fill }]} />
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

/** Points in the top bar, with the level read out for screen readers. */
export function LevelChip({ state, onPress }: { state: RetentionState; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('retention.level', { level: state.level.level })} onPress={onPress} hitSlop={6} style={styles.chip}>
      <GameIcon name="bolt" size={24} />
      <Label variant="headline" color={LEVEL_COLOR} style={styles.chipNum}>
        {compactCount(state.xp, language() === 'nl' ? ',' : '.')}
      </Label>
    </Pressable>
  );
}

/** A thin bar that fills with a spring. */
export function FillBar({ value, colors: fill, height = 12, delay = 0 }: { value: number; colors: readonly [string, string]; height?: number; delay?: number }) {
  const reduce = useReducedMotion();
  const w = useSharedValue(reduce ? value : 0);
  const sweep = useSharedValue(-1);
  useEffect(() => {
    w.value = reduce ? value : withDelay(delay, withSpring(value, springs.data));
  }, [value, reduce, w, delay]);
  // A light band runs along the filled part now and then, so progress feels alive.
  useEffect(() => {
    if (reduce || value <= 0) return;
    sweep.value = -1;
    sweep.value = withDelay(delay + 700, withRepeat(withSequence(withTiming(2, { duration: 1400, easing: Easing.inOut(Easing.quad) }), withTiming(2, { duration: 2600 })), -1));
  }, [reduce, value, delay, sweep]);
  const style = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, w.value)) * 100}%` }));
  const shine = useAnimatedStyle(() => ({ left: `${sweep.value * 50}%` }));
  const stripe = Math.max(2, Math.round(height * 0.24));
  return (
    <View style={[styles.track, { height }]}>
      <Animated.View style={[{ height: '100%', overflow: 'hidden', borderRadius: height / 2, minWidth: value > 0 ? height : 0 }, style]}>
        <LinearGradient colors={[fill[0], fill[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        {height >= 8 ? <View pointerEvents="none" style={[styles.stripe, { top: Math.round(height * 0.2), height: stripe, left: height / 2, right: height / 2 }]} /> : null}
        {!reduce ? (
          <Animated.View style={[styles.shine, shine]} pointerEvents="none">
            <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          </Animated.View>
        ) : null}
      </Animated.View>
    </View>
  );
}

/** The level, points into it and a bar to the next. */
export function LevelBar({ state, delay = 0 }: { state: RetentionState; delay?: number }) {
  const { level, into, span } = state.level;
  return (
    <View style={{ gap: space(1) }}>
      <View style={styles.rowHead}>
        <GameIcon name="bolt" size={24} />
        <Label variant="headline" style={{ flex: 1 }}>
          {t('retention.levelRank', { level, rank: t(`retention.rank.${state.rank}` as StringKey) })}
        </Label>
        <Label variant="caption" color={colors.textSecondary}>
          {t('retention.points', { into: num(into), span: num(span), next: level + 1 })}
        </Label>
      </View>
      <FillBar value={span > 0 ? into / span : 0} colors={[jobs.points.fill, jobs.points.fill]} delay={delay} />
    </View>
  );
}

/** Monday to Sunday: full days lit, frozen days marked, today waiting. */
export function WeekStrip({ state, today }: { state: RetentionState; today: string }) {
  const letters = t('quiz.days.letters').split(' ');
  const met = state.week.full >= state.week.goal;
  return (
    <View style={{ gap: space(1.5) }}>
      <View style={styles.rowHead}>
        <Label variant="headline" style={{ flex: 1 }}>
          {t('retention.weekTitle')}
        </Label>
        <Label variant="caption" color={met ? STREAK_COLOR : colors.textSecondary}>
          {met ? t('retention.weekGoalMet', { xp: XP.weekGoal }) : t('retention.weekGoal', { done: state.week.full, goal: state.week.goal })}
        </Label>
      </View>
      <View style={styles.week}>
        {state.week.days.map((d, i) => {
          const isToday = d.day === today;
          const letter = letters[(parseDay(d.day).getDay() + 6) % 7] as string;
          return (
            <View key={d.day} style={styles.weekCol}>
              <WeekCell full={d.full} frozen={d.frozen} paused={d.paused} today={isToday} future={d.future} index={i} />
              <Label variant="micro" color={isToday ? colors.text : colors.textTertiary}>
                {letter}
              </Label>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function WeekCell({ full, frozen, paused, today, future, index }: { full: boolean; frozen: boolean; paused: boolean; today: boolean; future: boolean; index: number }) {
  const reduce = useReducedMotion();
  const pulse = usePulse(today && !full);
  const scale = useSharedValue(full && !reduce ? 0.4 : 1);
  useEffect(() => {
    if (full && !reduce) scale.value = withDelay(index * 70, withSpring(1, { damping: 8, stiffness: 240 }));
  }, [full, reduce, scale, index]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  if (full) {
    return (
      <Animated.View style={[styles.cell, { backgroundColor: jobs.streak.fill, borderColor: jobs.streak.lip, borderBottomWidth: 4 }, pop]}>
        <Icon name="flame" color={jobs.streak.on} size={18} stroke={2.6} />
      </Animated.View>
    );
  }
  if (frozen) {
    return (
      <View style={[styles.cell, { backgroundColor: jobs.freeze.tint, borderColor: jobs.freeze.fill, borderBottomWidth: 4 }]} accessibilityLabel={t('retention.weekFrozen')}>
        <Icon name="freeze" color={FREEZE_COLOR} size={18} stroke={2.4} />
      </View>
    );
  }
  if (paused) {
    return (
      <View style={[styles.cell, { borderColor: colors.textTertiary, borderStyle: 'dashed' }]} accessibilityLabel={t('retention.pause.pausedToday')}>
        <View style={styles.pauseBars}>
          <View style={styles.pauseBar} />
          <View style={styles.pauseBar} />
        </View>
      </View>
    );
  }
  return <Animated.View style={[styles.cell, { borderColor: today ? jobs.streak.fill : colors.hairline, backgroundColor: future ? colors.base : colors.surface2 }, pulse]} />;
}

const QUEST_ICON: Record<QuestProgress['kind'], IconName> = {
  logAll: 'check',
  target: 'target',
  twoTargets: 'target',
  perfect: 'target',
  weighIn: 'today',
  morningSleep: 'sun',
  explore: 'compass',
};

function questColor(q: QuestProgress, habits: Habit[]): string {
  if (q.habit) {
    const h = habits.find((x) => x.id === q.habit);
    if (h) return chapterColors[h.chapter];
  }
  if (q.kind === 'morningSleep') return chapterColors.sleep;
  if (q.kind === 'explore') return chapterColors.mind;
  if (q.kind === 'twoTargets' || q.kind === 'perfect') return chapterColors.movement;
  return chapterColors.you;
}

export function questText(q: QuestProgress): string {
  switch (q.kind) {
    case 'target':
      return t('retention.quest.target', { habit: q.habit ? habitName(q.habit).toLocaleLowerCase() : '' });
    case 'explore':
      return t(`retention.quest.explore.${q.action}` as StringKey);
    default:
      return t(`retention.quest.${q.kind}` as StringKey);
  }
}

/** Where a quest is done. */
export function questHref(q: QuestProgress, topLever: string | null): Href | null {
  const base = questPath(q, topLever);
  if (!base) return null;
  return (typeof base === 'string' ? { pathname: base, params: { quest: q.id } } : { ...base, params: { ...base.params, quest: q.id } }) as Href;
}

function questPath(q: QuestProgress, topLever: string | null): string | { pathname: string; params: Record<string, string> } | null {
  switch (q.kind) {
    case 'logAll':
    case 'twoTargets':
    case 'perfect':
    case 'morningSleep':
      return '/checkin';
    case 'weighIn':
    case 'target':
      return { pathname: '/checkin', params: { habit: q.habit ?? '' } };
    case 'explore':
      switch (q.action) {
        case 'lever':
          return topLever ? { pathname: '/lever/[id]', params: { id: topLever } } : '/improve';
        case 'whatIf':
          return '/what-if';
        case 'causes':
          return '/causes';
        case 'sources':
          return '/library';
        case 'progress':
          return '/progress';
        default:
          return null;
      }
  }
}

/** Today's three quests, each a tap away from where it is done. */
export function QuestList({
  quests,
  habits,
  topLever,
  chest = null,
  compact = false,
  day,
}: {
  quests: QuestProgress[];
  habits: Habit[];
  topLever: string | null;
  chest?: Chest | null;
  compact?: boolean;
  /** The quests' day: done quests not yet collected fly their Drops to the counter. */
  day?: string;
}) {
  const reduce = useReducedMotion();
  const flyFrom = useFlyFrom();
  const pills = useRef<Record<string, Measurable>>({});
  const doneKey = quests.filter((q) => q.done).map((q) => q.id).join(',');
  useEffect(() => {
    if (!day) return;
    // Wait for the rows to settle so the drops start from the right place.
    const timer = setTimeout(() => {
      quests.filter((q) => q.done).forEach((q, i) => setTimeout(() => flyFrom(pills.current[q.id] ?? null, `${day}|${q.id}`, DROPS.quest), i * 250));
    }, 450);
    return () => clearTimeout(timer);
    // The done list stands for the quests.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, doneKey, flyFrom]);
  const worths = useWorths();
  // Heights of the worth chips, so each row leaves room for the chip laid over it.
  const [worthHeights, setWorthHeights] = useState<Record<string, number>>({});
  const done = quests.filter((q) => q.done).length;
  const all = quests.length > 0 && done === quests.length;
  return (
    <View style={{ gap: compact ? space(1) : space(1.5) }}>
      {!compact ? (
        <View style={styles.rowHead}>
          <Eyebrow label={t('retention.questsTitle')} color={chapterColors.safety} />
          <View style={{ flex: 1 }} />
          <Label variant="caption" color={colors.textSecondary}>
            {t('retention.questsLeft', { done, total: quests.length })}
          </Label>
        </View>
      ) : null}
      {quests.map((q, i) => {
        const color = questColor(q, habits);
        const href = questHref(q, topLever);
        const worth = worthForQuest(q, worths);
        return (
          <Animated.View key={q.id} entering={reduce || compact ? undefined : FadeInDown.delay(i * 60).springify().damping(springs.move.damping)}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ checked: q.done }}
              accessibilityLabel={`${questText(q)}. ${num(q.progress)} / ${num(q.goal)}`}
              disabled={!href || q.done}
              onPress={() => href && router.push(href)}
              style={[styles.quest, q.done && { borderColor: withAlpha(jobs.primary.fill, 0.4), backgroundColor: jobs.primary.tint }]}
            >
              {q.done ? <IconTile name="check" color={jobs.primary.fill} filled /> : <IconTile name={QUEST_ICON[q.kind]} color={color} />}
              <View style={{ flex: 1, gap: space(0.75) }}>
                <Label variant="body" color={q.done ? colors.textSecondary : colors.text} style={q.done ? styles.struck : undefined}>
                  {questText(q)}
                </Label>
                {q.goal > 1 && !q.done ? <FillBar value={q.progress / q.goal} colors={[jobs.primary.fill, jobs.primary.fill]} height={10} /> : null}
                {worth ? <View style={{ height: worthHeights[q.id] ?? 28 }} /> : null}
              </View>
              <View
                ref={(r) => {
                  pills.current[q.id] = r as Measurable;
                }}
                collapsable={false}
                style={[styles.pill, { backgroundColor: q.done ? withAlpha(jobs.primary.fill, 0.14) : jobs.drops.tint }]}
              >
                <GameIcon name="drop" size={16} muted={q.done} />
                <Label variant="caption" color={q.done ? jobs.primary.text : jobs.drops.text} style={styles.pillText}>
                  {`+${num(DROPS.quest)}`}
                </Label>
              </View>
            </Pressable>
            {/* A sibling over the row, since a button cannot sit inside another. */}
            {worth ? (
              <View
                style={styles.questWorth}
                onLayout={(e) => {
                  const h = Math.ceil(e.nativeEvent.layout.height);
                  setWorthHeights((prev) => (prev[q.id] === h ? prev : { ...prev, [q.id]: h }));
                }}
              >
                <Years value={worth} source="quest" headline={questHeadline(q)} label={worthLabel(worth)} />
              </View>
            ) : null}
          </Animated.View>
        );
      })}
      {!compact ? <ChestRow chest={all ? chest : null} /> : null}
    </View>
  );
}

/** Today's reward chest: closed until all quests are done, then it pops open. */
export function ChestRow({ chest }: { chest: Chest | null }) {
  const reduce = useReducedMotion();
  const scale = useSharedValue(1);
  const tilt = useSharedValue(0);
  const open = chest !== null;
  useEffect(() => {
    if (!open || reduce) return;
    scale.value = withSequence(withTiming(1.25, { duration: 160 }), withSpring(1, { damping: 6, stiffness: 220 }));
    tilt.value = withSequence(withTiming(-12, { duration: 80 }), withTiming(12, { duration: 80 }), withTiming(-8, { duration: 80 }), withSpring(0, springs.move));
  }, [open, reduce, scale, tilt]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }, { rotate: `${tilt.value}deg` }] }));
  return (
    <View style={[styles.bonus, open && { borderStyle: 'solid', borderColor: jobs.points.fill, backgroundColor: jobs.points.tint }]}>
      <Animated.View style={style}>
        <GameIcon name="chest" size={32} muted={!open} />
      </Animated.View>
      <Label variant="caption" color={open ? colors.text : colors.textSecondary} style={{ flex: 1 }}>
        {chest ? (chest.freeze ? t('retention.chest.freeze', { xp: chest.points }) : t('retention.chest.opened', { xp: chest.points })) : t('retention.chest.closed')}
      </Label>
      {chest?.freeze ? <GameIcon name="freeze" size={24} /> : null}
    </View>
  );
}

export function leagueName(tier: number): string {
  const l = LEAGUES[Math.max(0, Math.min(LEAGUES.length - 1, tier))] as (typeof LEAGUES)[number];
  return t(`retention.league.name.${l.id}` as StringKey);
}

export function leagueColor(tier: number): string {
  const l = LEAGUES[Math.max(0, Math.min(LEAGUES.length - 1, tier))] as (typeof LEAGUES)[number];
  return chapterColors[l.chapter];
}

/**
 * The weekly league: a ladder of seven leagues against your own past weeks.
 * Shows where you are, points this week, and what moves you up or down.
 */
export function LeagueCard({ state, today }: { state: RetentionState; today: string }) {
  const { tier, points, promoteAt, demoteBelow } = state.league;
  const top = tier >= LEAGUES.length - 1;
  const color = leagueColor(tier);
  const daysLeft = 6 - ((parseDay(today).getDay() + 6) % 7);
  const goal = top ? demoteBelow : promoteAt;
  const line = top
    ? t('retention.league.top', { floor: num(demoteBelow) })
    : points >= promoteAt
      ? t('retention.league.promoted', { next: leagueName(tier + 1) })
      : t('retention.league.toPromote', { points: num(promoteAt - points), next: leagueName(tier + 1) });
  const danger = tier > 0 && points < demoteBelow && daysLeft <= 2;
  return (
    <View style={[styles.league, { borderColor: withAlpha(color, 0.3), backgroundColor: withAlpha(color, 0.05) }]}>
      <Eyebrow label={t('retention.league.title')} color={color} />
      <View style={styles.rowHead}>
        <LeagueBadge tier={tier} size={64} />
        <View style={{ flex: 1, gap: 2 }}>
          <Label variant="headline">{t('retention.league.suffix', { name: leagueName(tier) })}</Label>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Label variant="headline" color={color} style={styles.chipNum}>
            {num(points)}
          </Label>
          <Label variant="micro" color={colors.textTertiary}>
            {t('retention.league.daysLeft', { days: daysLeft })}
          </Label>
        </View>
      </View>
      <FillBar value={goal > 0 ? points / goal : 1} colors={[color, color]} />
      <Label variant="caption" color={danger ? STREAK_COLOR : colors.textSecondary}>
        {danger ? t('retention.league.danger', { floor: num(demoteBelow) }) : line}
      </Label>
      <View style={styles.ladder} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {LEAGUES.map((l, i) => (
          <Rung key={l.id} index={i} tier={i} reached={i <= tier} current={i === tier} />
        ))}
      </View>
    </View>
  );
}

/** One step of the league ladder: each league's badge, rising in turn; the current one is bigger and breathes. */
function Rung({ index, tier, reached, current }: { index: number; tier: number; reached: boolean; current: boolean }) {
  const reduce = useReducedMotion();
  const pop = useSharedValue(reduce ? 1 : 0);
  const glow = useSharedValue(1);
  useEffect(() => {
    if (reduce) return;
    pop.value = withDelay(150 + index * 80, withSpring(1, { damping: 10, stiffness: 200 }));
    if (current) glow.value = withDelay(900, withRepeat(withSequence(withTiming(1.08, { duration: 800 }), withTiming(1, { duration: 800 })), -1));
  }, [reduce, pop, glow, index, current]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value * glow.value }] }));
  return (
    <View style={styles.rung}>
      <Animated.View style={style}>
        <LeagueBadge tier={tier} size={current ? 44 : 32} dim={!reached} />
      </Animated.View>
    </View>
  );
}

/** The monthly challenge: full days this month toward the goal. */
export function MonthCard({ state }: { state: RetentionState }) {
  const { full, goal, daysLeft } = state.month;
  const met = full >= goal;
  const color = chapterColors.sleep;
  return (
    <View style={{ gap: space(1) }}>
      <View style={styles.rowHead}>
        <IconTile name="medal" color={color} size={32} />
        <Label variant="headline" style={{ flex: 1 }}>
          {t('retention.month.title')}
        </Label>
        <Label variant="caption" color={colors.textSecondary}>
          {t('retention.month.left', { days: daysLeft })}
        </Label>
      </View>
      <FillBar value={full / goal} colors={[color, color]} />
      <Label variant="caption" color={met ? color : colors.textSecondary}>
        {met ? t('retention.month.met', { xp: XP.monthGoal }) : t('retention.month.goal', { done: full, goal })}
      </Label>
    </View>
  );
}

/** One row per habit: its mastery level, days to the next and the run on target. */
export function MasteryList({ mastery, habits }: { mastery: HabitMastery[]; habits: Habit[] }) {
  const rows = mastery.filter((m) => habits.some((h) => h.id === m.habit && h.daily));
  return (
    <View style={{ gap: space(2) }}>
      {rows.map((m) => {
        const h = habits.find((x) => x.id === m.habit) as Habit;
        const color = chapterColors[h.chapter];
        const prev = m.level > 0 ? (MASTERY[m.level - 1] as number) : 0;
        const progress = m.next === null ? 1 : (m.days - prev) / (m.next - prev);
        return (
          <View key={m.habit} style={{ gap: space(0.75) }}>
            <View style={styles.rowHead}>
              <View style={[styles.levelBox, m.level > 0 ? { backgroundColor: color, borderColor: shade(color) } : null]}>
                <Label variant="caption" color={m.level > 0 ? colors.onFill : colors.textTertiary} style={styles.levelNum}>
                  {num(m.level)}
                </Label>
              </View>
              <Label variant="body" style={{ flex: 1 }}>
                {habitName(m.habit)}
              </Label>
              {m.streak > 0 ? (
                <View style={styles.rowHead}>
                  <GameIcon name="flame" size={18} />
                  <Label variant="caption" color={jobs.streak.text} style={{ fontWeight: '800' }}>
                    {num(m.streak)}
                  </Label>
                </View>
              ) : null}
            </View>
            <FillBar value={progress} colors={[color, color]} height={10} />
            <Label variant="micro" color={colors.textTertiary}>
              {m.next === null ? t('retention.mastery.top') : t('retention.mastery.next', { days: num(m.days), next: num(m.next) })}
              {m.streak > 1 ? `  ·  ${t('retention.mastery.run', { days: m.streak })}` : ''}
            </Label>
          </View>
        );
      })}
    </View>
  );
}

/** After a break: a warm welcome and the bonus waiting for today. */
export function ComebackCard({ onStart }: { onStart: () => void }) {
  const color = chapterColors.you;
  return (
    <View style={[styles.upNext, { borderColor: withAlpha(color, 0.35), backgroundColor: withAlpha(color, 0.05), gap: space(1.5) }]}>
      <Eyebrow label={t('retention.comeback.title')} color={color} />
      <NunioSays line={t('nunio.welcomeBack')} pose="hello" width={120} />
      <Label variant="headline">{t('retention.comeback.body', { xp: XP.comeback })}</Label>
      <Button label={t('home.checkinGo')} job="action" onPress={onStart} />
    </View>
  );
}

/** The habit closest to counting in the estimate, as something to look forward to. */
export function upNext(habits: Habit[], status: HabitStatus[]): { habit: Habit; days: number; smoke: boolean } | null {
  let best: { habit: Habit; days: number; smoke: boolean } | null = null;
  for (const s of status) {
    const h = habits.find((x) => x.id === s.habit);
    if (!h || !h.daily || s.counts) continue;
    const smoke = h.id === 'smokeFree';
    const left = smoke ? SMOKE_FREE_DAYS - (s.streak ?? 0) : MIN_DAYS - s.days;
    if (left <= 0) continue;
    if (!best || left < best.days) best = { habit: h, days: left, smoke };
  }
  return best;
}

export function UpNextCard({ next }: { next: { habit: Habit; days: number; smoke: boolean } }) {
  const color = chapterColors[next.habit.chapter];
  const total = next.smoke ? SMOKE_FREE_DAYS : MIN_DAYS;
  const name = habitName(next.habit.id).toLocaleLowerCase();
  const text = next.smoke
    ? t('retention.upNextSmoke', { days: next.days })
    : next.days === 1
      ? t('retention.upNextOne', { habit: name })
      : t('retention.upNext', { days: next.days, habit: name });
  return (
    <View style={[styles.upNext, { borderColor: withAlpha(color, 0.35), backgroundColor: withAlpha(color, 0.05) }]}>
      <Eyebrow label={t('retention.upNextTitle')} color={color} />
      <Label variant="body">{text}</Label>
      <View style={styles.dots}>
        {Array.from({ length: Math.min(total, 30) }, (_, i) => (
          <DayDot key={i} index={i} on={i < total - next.days} color={color} />
        ))}
      </View>
    </View>
  );
}

function DayDot({ index, on, color }: { index: number; on: boolean; color: string }) {
  const reduce = useReducedMotion();
  const s = useSharedValue(on && !reduce ? 0 : 1);
  useEffect(() => {
    if (on && !reduce) s.value = withDelay(index * 45, withSpring(1, { damping: 9, stiffness: 260 }));
  }, [on, reduce, s, index]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: s.value }] }));
  return <Animated.View style={[styles.dayDot, { backgroundColor: on ? color : colors.surface2 }, style]} />;
}

/** One milestone: its tier, and how far to the next. */
export function BadgeTile({ badge }: { badge: BadgeState }) {
  const color = chapterColors[badge.def.chapter];
  const total = badge.def.tiers.length;
  const earned = badge.tier > 0;
  const prev = badge.tier > 0 ? (badge.def.tiers[badge.tier - 1] as number) : 0;
  const progress = badge.next === null ? 1 : (badge.value - prev) / (badge.next - prev);
  return (
    <View style={[styles.badge, earned && { borderColor: withAlpha(color, 0.35), backgroundColor: withAlpha(color, 0.05) }]}>
      <View style={styles.rowHead}>
        <IconTile name="medal" color={earned ? color : jobs.locked.text} filled={earned} size={40} />
        <View style={styles.tiers}>
          {badge.def.tiers.map((n, i) => (
            <View key={n} style={[styles.tierMark, { backgroundColor: i < badge.tier ? color : colors.surface2 }]} />
          ))}
        </View>
      </View>
      <Label variant="headline">{t(`retention.badge.${badge.def.id}.name` as StringKey)}</Label>
      <Label variant="micro" color={colors.textSecondary}>
        {earned ? t('retention.tier', { tier: badge.tier, total }) : t('retention.tierNone')}
      </Label>
      <FillBar value={progress} colors={[color, color]} height={10} />
      <Label variant="micro" color={colors.textTertiary}>
        {badge.next === null ? t('retention.tierTop') : `${t('retention.tierNext', { value: num(badge.value), next: num(badge.next) })} ${t(`retention.badge.${badge.def.id}.unit` as StringKey)}`}
      </Label>
    </View>
  );
}

export function BadgeGrid({ badges }: { badges: BadgeState[] }) {
  return (
    <View style={styles.grid}>
      {badges.map((b) => (
        <View key={b.def.id} style={styles.gridItem}>
          <BadgeTile badge={b} />
        </View>
      ))}
    </View>
  );
}

/** Streak freezes held, out of the most you can hold. */
export function FreezeRow({ freezes, max = MAX_FREEZES }: { freezes: number; max?: number }) {
  return (
    <View style={{ gap: space(1) }}>
      <View style={styles.rowHead}>
        <GameIcon name="freeze" size={26} />
        <Label variant="headline" style={{ flex: 1 }}>
          {t('retention.freezes')}
        </Label>
        <Label variant="caption" color={colors.textSecondary}>
          {t('retention.freezeCount', { count: freezes, max })}
        </Label>
      </View>
      <Label variant="caption" color={colors.textSecondary}>
        {t('retention.freezesHelp')}
      </Label>
    </View>
  );
}

/**
 * The full-screen moment for something new: a streak milestone, a level or
 * a milestone tier. One at a time, each with a success tap.
 */
export function CelebrationModal({ item, onClose, onShare }: { item: Celebration | null; onClose: () => void; onShare?: () => void }) {
  const reduce = useReducedMotion();
  const scale = useSharedValue(0.3);
  const spin = useSharedValue(-20);
  useEffect(() => {
    if (!item) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    playSound('chime', 0.5);
    if (reduce) {
      scale.value = 1;
      spin.value = 0;
      return;
    }
    scale.value = 0.3;
    spin.value = -20;
    scale.value = withSpring(1, { damping: 8, stiffness: 180 });
    spin.value = withSpring(0, { damping: 10, stiffness: 120 });
  }, [item, reduce, scale, spin]);
  const markStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }, { rotate: `${spin.value}deg` }] }));

  if (!item) return null;
  const { color, icon, title, body } = celebrationContent(item);
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <LinearGradient colors={[withAlpha(color, 0.12), colors.canvas]} locations={[0, 0.6]} style={StyleSheet.absoluteFill} />
        <Confetti />
        <View style={styles.celebrate}>
          <View style={styles.markWrap}>
            <Rays color={color} />
            {item.kind === 'league' ? (
              <Animated.View style={markStyle}>
                <LeagueBadge tier={item.tier} size={144} />
              </Animated.View>
            ) : item.kind === 'streak' ? (
              <Nunio pose="proud" width={200} popIn />
            ) : item.kind === 'level' && item.newRank ? (
              <Nunio pose="curious" width={200} popIn />
            ) : (
              <Animated.View style={[styles.bigMark, { backgroundColor: color, borderColor: shade(color) }, markStyle]}>
                <Icon name={icon} color={colors.onFill} size={64} stroke={2.8} />
              </Animated.View>
            )}
          </View>
          {item.kind === 'streak' ? <BigCount value={item.days} color={color} /> : null}
          <Animated.View entering={reduce ? FadeIn : FadeInDown.delay(200).springify().damping(springs.move.damping)} style={{ gap: space(1), alignItems: 'center' }}>
            <Label variant="title" style={{ fontSize: 34, lineHeight: 40, textAlign: 'center' }}>
              {title}
            </Label>
            <Label variant="body" color={colors.textSecondary} style={{ textAlign: 'center' }}>
              {body}
            </Label>
          </Animated.View>
        </View>
        <View style={styles.celebrateFooter}>
          {item.kind === 'streak' && onShare ? <Button label={t('retention.celebrate.share')} variant="outline" job="drops" onPress={onShare} /> : null}
          <Button label={t('retention.celebrate.continue')} job="action" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

/** Rounded confetti in the chapter colors, falling once behind the moment. */
function Confetti() {
  const reduce = useReducedMotion();
  const pieces = useMemo(
    () =>
      Array.from({ length: 56 }, (_, i) => ({
        x: ((i * 37) % 100) / 100,
        delay: (i % 14) * 90,
        size: 8 + (i % 4) * 3,
        spin: (i % 2 ? 1 : -1) * (180 + (i % 5) * 90),
        drift: ((i % 7) - 3) * 14,
        color: chapterColors[chapterOrder[i % chapterOrder.length] as ChapterId],
      })),
    [],
  );
  if (reduce) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => (
        <Piece key={i} {...p} />
      ))}
    </View>
  );
}

function Piece({ x, delay, size, spin, drift, color }: { x: number; delay: number; size: number; spin: number; drift: number; color: string }) {
  const { height } = useWindowDimensions();
  const y = useSharedValue(-40);
  const r = useSharedValue(0);
  const o = useSharedValue(1);
  useEffect(() => {
    const fall = 3000 + (delay % 7) * 160;
    y.value = withDelay(delay, withTiming(height + 40, { duration: fall, easing: Easing.bezier(0.25, 0.1, 0.45, 1) }));
    r.value = withDelay(delay, withTiming(spin * 2, { duration: fall }));
    o.value = withDelay(delay + fall - 600, withTiming(0, { duration: 600 }));
  }, [delay, height, spin, y, r, o]);
  const style = useAnimatedStyle(() => ({
    opacity: o.value,
    transform: [{ translateY: y.value }, { translateX: (y.value / Math.max(1, height)) * drift }, { rotate: `${r.value}deg` }],
  }));
  return <Animated.View style={[{ position: 'absolute', top: 0, left: `${x * 100}%`, width: size, height: size * 0.6, borderRadius: size * 0.3, backgroundColor: color }, style]} />;
}

function BigCount({ value, color }: { value: number; color: string }) {
  const n = useCountUp(value, 900);
  return (
    <Label variant="hero" color={color}>
      {num(Math.round(n))}
    </Label>
  );
}

/** Thin lines turning slowly behind the mark. */
function Rays({ color }: { color: string }) {
  const reduce = useReducedMotion();
  const r = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    r.value = withRepeat(withTiming(360, { duration: 24000 }), -1);
  }, [reduce, r]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.rays, style]}>
      {Array.from({ length: 12 }, (_, i) => (
        <View key={i} style={[styles.ray, { backgroundColor: withAlpha(color, i % 2 ? 0.04 : 0.07), transform: [{ rotate: `${i * 15}deg` }] }]} />
      ))}
    </Animated.View>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/** The streak as words, with one day said as one day. */
export function streakText(count: number): string {
  return count === 1 ? t('retention.streakOne') : t('retention.streak', { count });
}

function celebrationContent(item: Celebration): { color: string; icon: IconName; title: string; body: string; gradient: readonly [string, string] } {
  switch (item.kind) {
    case 'streak':
      return {
        color: STREAK_COLOR,
        icon: 'flame',
        // Day 7 is where habits stick: it makes you a member of the 7-day Society.
        title: item.days === 7 ? t('retention.celebrate.societyTitle') : t('retention.celebrate.streakTitle', { days: item.days }),
        body: item.days === 7 ? t('retention.celebrate.societyBody') : t('retention.celebrate.streakBody', { days: item.days }),
        gradient: chapterGradient('substances'),
      };
    case 'level':
      return {
        color: LEVEL_COLOR,
        icon: 'bolt',
        title: t('retention.celebrate.levelTitle', { level: item.level }),
        body: item.newRank ? t('retention.rankCelebrate', { rank: t(`retention.rank.${item.rank}` as StringKey) }) : t('retention.celebrate.levelBody'),
        gradient: chapterGradient('safety'),
      };
    case 'league': {
      const l = LEAGUES[Math.min(LEAGUES.length - 1, item.tier)] as (typeof LEAGUES)[number];
      return {
        color: chapterColors[l.chapter],
        icon: 'shield',
        title: t('retention.leagueCelebrate.title', { name: leagueName(item.tier) }),
        body: t('retention.leagueCelebrate.body'),
        gradient: chapterGradient(l.chapter),
      };
    }
    case 'mastery':
      return {
        color: LEVEL_COLOR,
        icon: 'target',
        title: t('retention.masteryCelebrate.title', { habit: habitName(item.habit), level: item.level }),
        body: t('retention.masteryCelebrate.body', { days: num(MASTERY[item.level - 1] ?? 0) }),
        gradient: chapterGradient('movement'),
      };
    case 'badge': {
      const b = item.badge;
      return {
        color: chapterColors[b.def.chapter],
        icon: 'medal',
        title: t('retention.celebrate.badgeTitle', { name: t(`retention.badge.${b.def.id}.name` as StringKey), tier: b.tier }),
        body: t('retention.celebrate.badgeBody', { value: num(b.def.tiers[b.tier - 1] ?? b.value), unit: capitalize(t(`retention.badge.${b.def.id}.unit` as StringKey)) }),
        gradient: chapterGradient(b.def.chapter),
      };
    }
  }
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: space(0.5), height: 44, paddingHorizontal: space(0.75) },
  chipNum: { fontVariant: ['tabular-nums'] },
  levelNum: { fontVariant: ['tabular-nums'], fontWeight: '900' },
  freezeDots: { gap: 3, marginLeft: 2 },
  freezeDot: { width: 5, height: 5, borderRadius: 3 },
  track: { backgroundColor: colors.surface2, overflow: 'hidden', borderRadius: radius.pill },
  stripe: { position: 'absolute', borderRadius: radius.pill, backgroundColor: colors.highlight },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  week: { flexDirection: 'row', justifyContent: 'space-between', gap: space(0.75) },
  weekCol: { flex: 1, alignItems: 'center', gap: space(0.75) },
  cell: { width: '100%', maxWidth: 40, aspectRatio: 1, borderWidth: 2, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  quest: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(1.5), overflow: 'hidden', borderWidth: 2, borderBottomWidth: 4, borderRadius: radius.control, borderColor: colors.hairline, backgroundColor: colors.base },
  // The worth chip sits under the quest text: padding, icon and gap from the row's left edge.
  questWorth: { position: 'absolute', left: space(1.5) + 2 + 40 + space(1.5), right: space(12), bottom: space(1.5) + 4 },
  struck: { textDecorationLine: 'line-through' },
  bonus: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(1.5), borderWidth: 2, borderRadius: radius.control, borderStyle: 'dashed', borderColor: colors.hairline },
  upNext: { borderWidth: 2, borderRadius: radius.card, padding: space(2.5), gap: space(1.25), backgroundColor: colors.base },
  dots: { flexDirection: 'row', gap: 4, flexWrap: 'wrap' },
  dayDot: { width: 18, height: 10, borderRadius: radius.pill },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -space(0.75) },
  gridItem: { width: '50%', padding: space(0.75) },
  badge: { borderWidth: 2, borderRadius: radius.card, borderColor: colors.hairline, backgroundColor: colors.base, padding: space(2), gap: space(0.75), minHeight: 168, overflow: 'hidden' },
  tiers: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 3 },
  tierMark: { width: 10, height: 10, borderRadius: 5 },
  shine: { position: 'absolute', top: 0, bottom: 0, width: '50%' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: space(0.75), paddingRight: space(1.25), paddingVertical: 3, borderRadius: radius.pill },
  pillText: { fontWeight: '800' },
  pauseBars: { flexDirection: 'row', gap: 3 },
  pauseBar: { width: 4, height: 12, borderRadius: 2, backgroundColor: colors.textTertiary },
  league: { borderWidth: 2, borderRadius: radius.card, padding: space(2.5), gap: space(1.5), overflow: 'hidden' },
  ladder: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  rung: { alignItems: 'center', justifyContent: 'flex-end', height: 48 },
  levelBox: { width: 32, height: 32, borderRadius: 10, borderWidth: 2, borderBottomWidth: 3, borderColor: colors.hairline, backgroundColor: colors.surface1, alignItems: 'center', justifyContent: 'center' },
  overlay: { flex: 1, backgroundColor: colors.canvas, justifyContent: 'space-between' },
  celebrate: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(4), gap: space(3) },
  bigMark: { width: 128, height: 128, borderRadius: 40, borderBottomWidth: 8, alignItems: 'center', justifyContent: 'center' },
  celebrateFooter: { paddingHorizontal: space(3), paddingBottom: space(5), gap: space(1.5), width: '100%', maxWidth: 640, alignSelf: 'center' },
  markWrap: { alignItems: 'center', justifyContent: 'center' },
  rays: { position: 'absolute', top: '50%', left: '50%', width: 0, height: 0 },
  ray: { position: 'absolute', left: -360, top: -12, width: 720, height: 24, borderRadius: 12 },
});
