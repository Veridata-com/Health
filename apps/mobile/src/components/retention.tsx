/**
 * Pieces for the daily loop: the streak and level chips, the level bar, the
 * week strip, today's quests, the next habit about to count, milestones and
 * the celebration shown when something new is earned.
 */
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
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
import { Icon } from '@/components/icons';
import type { IconName } from '@/components/icons';
import { Button, Eyebrow, Label } from '@/components/ui';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { MAX_FREEZES, XP } from '@/retention/engine';
import type { BadgeState, Celebration, QuestProgress, RetentionState } from '@/retention/engine';
import { chapterColors, chapterGradient, colors, space, springs, withAlpha } from '@/theme';
import { MIN_DAYS, parseDay, SMOKE_FREE_DAYS } from '@/tracking/habits';
import type { Habit, HabitStatus } from '@/tracking/habits';
import { habitName } from '@/tracking/format';

/** The streak color: warm, the color of a flame. */
export const STREAK_COLOR = chapterColors.substances;
/** Points and levels. */
export const LEVEL_COLOR = chapterColors.safety;
/** Freezes. */
export const FREEZE_COLOR = chapterColors.mind;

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

/** The streak in the header: lit once today is full, waiting before that. */
export function StreakChip({ state, onPress }: { state: RetentionState; onPress?: () => void }) {
  const lit = state.today.full;
  const color = lit ? STREAK_COLOR : state.streak > 0 ? withAlpha(STREAK_COLOR, 0.7) : colors.textTertiary;
  const pulse = usePulse(state.atRisk);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={state.streak > 0 ? streakText(state.streak) : t('retention.streakNone')}
      onPress={onPress}
      hitSlop={6}
      style={[styles.chip, lit && { borderColor: withAlpha(STREAK_COLOR, 0.6), backgroundColor: withAlpha(STREAK_COLOR, 0.12) }]}
    >
      <Animated.View style={pulse}>
        <Icon name="flame" color={color} size={18} stroke={2} />
      </Animated.View>
      <Label variant="headline" color={lit ? colors.text : colors.textSecondary} style={styles.chipNum}>
        {num(state.streak)}
      </Label>
      {state.freezes > 0 ? (
        <View style={styles.freezeDots}>
          {Array.from({ length: state.freezes }, (_, i) => (
            <View key={i} style={[styles.freezeDot, { backgroundColor: FREEZE_COLOR }]} />
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

/** The level in the header. */
export function LevelChip({ state, onPress }: { state: RetentionState; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('retention.level', { level: state.level.level })} onPress={onPress} hitSlop={6} style={styles.chip}>
      <Icon name="bolt" color={LEVEL_COLOR} size={16} stroke={2} />
      <Label variant="headline" color={colors.text} style={styles.chipNum}>
        {num(state.level.level)}
      </Label>
    </Pressable>
  );
}

/** A thin bar that fills with a spring. */
export function FillBar({ value, colors: fill, height = 6, delay = 0 }: { value: number; colors: readonly [string, string]; height?: number; delay?: number }) {
  const reduce = useReducedMotion();
  const w = useSharedValue(reduce ? value : 0);
  useEffect(() => {
    w.value = reduce ? value : withDelay(delay, withSpring(value, springs.data));
  }, [value, reduce, w, delay]);
  const style = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, w.value)) * 100}%` }));
  return (
    <View style={[styles.track, { height }]}>
      <Animated.View style={[{ height: '100%', overflow: 'hidden' }, style]}>
        <LinearGradient colors={[fill[0], fill[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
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
        <Icon name="bolt" color={LEVEL_COLOR} size={18} />
        <Label variant="headline" style={{ flex: 1 }}>
          {t('retention.level', { level })}
        </Label>
        <Label variant="caption" color={colors.textSecondary}>
          {t('retention.points', { into: num(into), span: num(span), next: level + 1 })}
        </Label>
      </View>
      <FillBar value={span > 0 ? into / span : 0} colors={[LEVEL_COLOR, chapterColors.substances]} delay={delay} />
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
        {state.week.days.map((d) => {
          const isToday = d.day === today;
          const letter = letters[(parseDay(d.day).getDay() + 6) % 7] as string;
          return (
            <View key={d.day} style={styles.weekCol}>
              <WeekCell full={d.full} frozen={d.frozen} today={isToday} future={d.future} />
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

function WeekCell({ full, frozen, today, future }: { full: boolean; frozen: boolean; today: boolean; future: boolean }) {
  const reduce = useReducedMotion();
  const pulse = usePulse(today && !full);
  const scale = useSharedValue(full && !reduce ? 0.6 : 1);
  useEffect(() => {
    if (full && !reduce) scale.value = withSpring(1, { damping: 9, stiffness: 240 });
  }, [full, reduce, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  if (full) {
    return (
      <Animated.View style={[styles.cell, { backgroundColor: STREAK_COLOR, borderColor: STREAK_COLOR }, pop]}>
        <Icon name="flame" color={colors.base} size={16} stroke={2.2} />
      </Animated.View>
    );
  }
  if (frozen) {
    return (
      <View style={[styles.cell, { backgroundColor: withAlpha(FREEZE_COLOR, 0.18), borderColor: FREEZE_COLOR }]} accessibilityLabel={t('retention.weekFrozen')}>
        <Icon name="freeze" color={FREEZE_COLOR} size={16} stroke={1.8} />
      </View>
    );
  }
  return <Animated.View style={[styles.cell, { borderColor: today ? withAlpha(STREAK_COLOR, 0.8) : colors.hairline, backgroundColor: future ? 'transparent' : colors.surface2 }, pulse]} />;
}

const QUEST_ICON: Record<QuestProgress['kind'], IconName> = {
  logAll: 'check',
  target: 'target',
  twoTargets: 'target',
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
  if (q.kind === 'twoTargets') return chapterColors.movement;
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
function questHref(q: QuestProgress, topLever: string | null): Href | null {
  switch (q.kind) {
    case 'logAll':
    case 'twoTargets':
    case 'morningSleep':
      return '/checkin' as Href;
    case 'target':
      return { pathname: '/checkin', params: { habit: q.habit } } as Href;
    case 'explore':
      switch (q.action) {
        case 'lever':
          return topLever ? ({ pathname: '/lever/[id]', params: { id: topLever } } as Href) : ('/improve' as Href);
        case 'whatIf':
          return '/what-if' as Href;
        case 'causes':
          return '/causes' as Href;
        case 'sources':
          return '/library' as Href;
        case 'progress':
          return '/progress' as Href;
        default:
          return null;
      }
  }
}

/** Today's three quests, each a tap away from where it is done. */
export function QuestList({ quests, habits, topLever, compact = false }: { quests: QuestProgress[]; habits: Habit[]; topLever: string | null; compact?: boolean }) {
  const reduce = useReducedMotion();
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
        return (
          <Animated.View key={q.id} entering={reduce || compact ? undefined : FadeInDown.delay(i * 60).springify().damping(springs.move.damping)}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ checked: q.done }}
              accessibilityLabel={`${questText(q)}. ${num(q.progress)} / ${num(q.goal)}`}
              disabled={!href || q.done}
              onPress={() => href && router.push(href)}
              style={[styles.quest, q.done && { borderColor: withAlpha(color, 0.5), backgroundColor: withAlpha(color, 0.08) }]}
            >
              <View style={[styles.questIcon, { borderColor: color, backgroundColor: q.done ? color : 'transparent' }]}>
                <Icon name={q.done ? 'check' : QUEST_ICON[q.kind]} color={q.done ? colors.base : color} size={16} stroke={2.2} />
              </View>
              <View style={{ flex: 1, gap: space(0.75) }}>
                <Label variant="body" color={q.done ? colors.textSecondary : colors.text} style={q.done ? styles.struck : undefined}>
                  {questText(q)}
                </Label>
                {q.goal > 1 && !q.done ? <FillBar value={q.progress / q.goal} colors={[color, color]} height={4} /> : null}
              </View>
              <Label variant="caption" color={q.done ? color : LEVEL_COLOR}>
                {t('retention.pointsEarned', { xp: XP.quest })}
              </Label>
            </Pressable>
          </Animated.View>
        );
      })}
      {!compact ? (
        <View style={[styles.bonus, all && { borderColor: LEVEL_COLOR, backgroundColor: withAlpha(LEVEL_COLOR, 0.1) }]}>
          <Icon name="chest" color={all ? LEVEL_COLOR : colors.textTertiary} size={20} stroke={1.8} />
          <Label variant="caption" color={all ? colors.text : colors.textSecondary} style={{ flex: 1 }}>
            {all ? t('retention.questsAll', { xp: XP.allQuests }) : t('retention.questsBonus', { xp: XP.allQuests })}
          </Label>
        </View>
      ) : null}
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
    <View style={[styles.upNext, { borderColor: withAlpha(color, 0.45) }]}>
      <Eyebrow label={t('retention.upNextTitle')} color={color} />
      <Label variant="body">{text}</Label>
      <View style={styles.dots}>
        {Array.from({ length: Math.min(total, 30) }, (_, i) => (
          <View key={i} style={[styles.dayDot, { backgroundColor: i < total - next.days ? color : colors.surface2 }]} />
        ))}
      </View>
    </View>
  );
}

/** One milestone: its tier, and how far to the next. */
export function BadgeTile({ badge }: { badge: BadgeState }) {
  const color = chapterColors[badge.def.chapter];
  const total = badge.def.tiers.length;
  const earned = badge.tier > 0;
  const prev = badge.tier > 0 ? (badge.def.tiers[badge.tier - 1] as number) : 0;
  const progress = badge.next === null ? 1 : (badge.value - prev) / (badge.next - prev);
  return (
    <View style={[styles.badge, earned && { borderColor: withAlpha(color, 0.55) }]}>
      <View style={styles.rowHead}>
        <View style={[styles.badgeIcon, { borderColor: earned ? color : colors.hairline, backgroundColor: earned ? withAlpha(color, 0.16) : 'transparent' }]}>
          <Icon name="medal" color={earned ? color : colors.textTertiary} size={20} stroke={1.8} />
        </View>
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
      <FillBar value={progress} colors={[color, color]} height={4} />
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
export function FreezeRow({ freezes }: { freezes: number }) {
  return (
    <View style={{ gap: space(1) }}>
      <View style={styles.rowHead}>
        <Icon name="freeze" color={FREEZE_COLOR} size={18} stroke={1.8} />
        <Label variant="headline" style={{ flex: 1 }}>
          {t('retention.freezes')}
        </Label>
        <Label variant="caption" color={colors.textSecondary}>
          {t('retention.freezeCount', { count: freezes, max: MAX_FREEZES })}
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
export function CelebrationModal({ item, onClose, onShare }: { item: Celebration | null; onClose: () => void; onShare: () => void }) {
  const reduce = useReducedMotion();
  const scale = useSharedValue(0.3);
  const spin = useSharedValue(-20);
  useEffect(() => {
    if (!item) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
  const { color, icon, title, body, gradient } = celebrationContent(item);
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <LinearGradient colors={[withAlpha(color, 0.35), withAlpha(colors.base, 0.96), colors.base]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <View style={styles.celebrate}>
          <View style={styles.markWrap}>
            <Rays color={color} />
            <Animated.View style={[styles.bigMark, { backgroundColor: color }, markStyle]}>
              <Icon name={icon} color={colors.base} size={64} stroke={2.4} />
            </Animated.View>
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
          {item.kind === 'streak' ? <Button label={t('retention.celebrate.share')} variant="outline" color={color} onPress={onShare} /> : null}
          <Button label={t('retention.celebrate.continue')} gradient={gradient} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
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
        <View key={i} style={[styles.ray, { backgroundColor: withAlpha(color, i % 2 ? 0.025 : 0.05), transform: [{ rotate: `${i * 15}deg` }] }]} />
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
        title: t('retention.celebrate.streakTitle', { days: item.days }),
        body: t('retention.celebrate.streakBody', { days: item.days }),
        gradient: chapterGradient('substances'),
      };
    case 'level':
      return {
        color: LEVEL_COLOR,
        icon: 'bolt',
        title: t('retention.celebrate.levelTitle', { level: item.level }),
        body: t('retention.celebrate.levelBody'),
        gradient: chapterGradient('safety'),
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
  chip: { flexDirection: 'row', alignItems: 'center', gap: space(0.75), height: 44, paddingHorizontal: space(1.25), borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surface1 },
  chipNum: { fontVariant: ['tabular-nums'] },
  freezeDots: { gap: 3, marginLeft: 2 },
  freezeDot: { width: 4, height: 4 },
  track: { backgroundColor: colors.surface2, overflow: 'hidden' },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  week: { flexDirection: 'row', justifyContent: 'space-between', gap: space(0.75) },
  weekCol: { flex: 1, alignItems: 'center', gap: space(0.75) },
  cell: { width: '100%', maxWidth: 40, aspectRatio: 1, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  quest: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(1.5), borderWidth: 1, borderColor: colors.hairline, backgroundColor: withAlpha(colors.surface2, 0.5) },
  questIcon: { width: 30, height: 30, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  struck: { textDecorationLine: 'line-through' },
  bonus: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), padding: space(1.5), borderWidth: 1, borderStyle: 'dashed', borderColor: colors.hairline },
  upNext: { borderWidth: 1, padding: space(2.5), gap: space(1.25), backgroundColor: withAlpha(colors.surface1, 0.9) },
  dots: { flexDirection: 'row', gap: 4, flexWrap: 'wrap' },
  dayDot: { width: 18, height: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -space(0.75) },
  gridItem: { width: '50%', padding: space(0.75) },
  badge: { borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surface1, padding: space(2), gap: space(0.75), minHeight: 168 },
  badgeIcon: { width: 36, height: 36, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tiers: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 3 },
  tierMark: { width: 10, height: 10 },
  overlay: { flex: 1, backgroundColor: colors.base, justifyContent: 'space-between' },
  celebrate: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(4), gap: space(3) },
  bigMark: { width: 128, height: 128, alignItems: 'center', justifyContent: 'center' },
  celebrateFooter: { paddingHorizontal: space(3), paddingBottom: space(5), gap: space(1.5), width: '100%', maxWidth: 640, alignSelf: 'center' },
  markWrap: { alignItems: 'center', justifyContent: 'center' },
  rays: { position: 'absolute', top: '50%', left: '50%', width: 0, height: 0 },
  ray: { position: 'absolute', left: -360, top: -10, width: 720, height: 20 },
});
