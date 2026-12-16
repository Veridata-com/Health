/**
 * Last week in story slides: points, full days, the strongest habit, the
 * league result and the streak. Slides move on by themselves or with a tap
 * (right half forward, left half back), like stories in social apps.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, cancelAnimation } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCountUp } from '@/components/CountUp';
import { Icon } from '@/components/icons';
import { Gate } from '@/components/journey';
import { leagueColor, leagueName, STREAK_COLOR, LEVEL_COLOR } from '@/components/retention';
import { Button, Label, MAX_CONTENT } from '@/components/ui';
import { num, t } from '@/i18n';
import { addDays } from '@/tracking/habits';
import { lastWeek, promoteAt } from '@/retention/engine';
import type { RetentionState, WeekResult } from '@/retention/engine';
import { useMarkVisit, useRetention } from '@/retention/useRetention';
import { chapterColors, colors, space, springs, withAlpha } from '@/theme';
import { habitName } from '@/tracking/format';
import { useTracking } from '@/tracking/TrackingProvider';

const SLIDE_MS = 5000;
const SLIDES = 5;

/** Opens on a later day of the path; until then a link here shows the lock. */
export default function RecapRoute() {
  return (
    <Gate feature="recap">
      <Recap />
    </Gate>
  );
}

function Recap() {
  useMarkVisit('recap');
  const retention = useRetention();
  const { habits } = useTracking();
  const [index, setIndex] = useState(0);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  const week = retention ? lastWeek(retention.state) : null;
  if (!retention || !week) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.base, justifyContent: 'center', padding: space(3) }}>
        <Button label={t('retention.recap.close')} variant="outline" color={colors.text} onPress={close} />
      </View>
    );
  }
  const next = () => (index < SLIDES - 1 ? setIndex(index + 1) : close());
  const prev = () => setIndex(Math.max(0, index - 1));
  const color = slideColor(index, week, habits);

  return (
    <View style={{ flex: 1, backgroundColor: colors.base }}>
      <LinearGradient colors={[withAlpha(color, 0.45), withAlpha(color, 0.08), colors.base]} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={styles.column}>
        <View style={styles.bars}>
          {Array.from({ length: SLIDES }, (_, i) => (
            <Bar key={i} state={i < index ? 'done' : i === index ? 'active' : 'todo'} onDone={next} />
          ))}
        </View>
        <View style={styles.headRow}>
          <Label variant="caption" color={colors.textSecondary} style={{ flex: 1 }}>
            {t('retention.recap.card')}
          </Label>
          <Pressable accessibilityRole="button" accessibilityLabel={t('retention.recap.close')} onPress={close} hitSlop={8} style={styles.close}>
            <Icon name="close" color={colors.text} size={18} stroke={2} />
          </Pressable>
        </View>
        <View style={{ flex: 1 }}>
          <Animated.View key={index} entering={FadeIn.duration(200)} style={styles.slide}>
            <Slide index={index} week={week} state={retention.state} />
          </Animated.View>
          <View style={styles.tapZones}>
            <Pressable accessibilityRole="button" accessibilityLabel={t('checkin.previous')} style={{ flex: 1 }} onPress={prev} />
            <Pressable accessibilityRole="button" accessibilityLabel={t('retention.recap.tapHint')} style={{ flex: 2 }} onPress={next} />
          </View>
        </View>
        {index === SLIDES - 1 ? (
          <View style={styles.footer}>
            <View style={{ flex: 1 }}>
              <Button label={t('retention.celebrate.share')} variant="outline" color={STREAK_COLOR} onPress={() => router.replace('/share-streak' as Href)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label={t('retention.recap.close')} gradient={[STREAK_COLOR, chapterColors.money]} onPress={close} />
            </View>
          </View>
        ) : (
          <Label variant="micro" color={colors.textTertiary} style={{ textAlign: 'center', paddingBottom: space(3) }}>
            {t('retention.recap.tapHint')}
          </Label>
        )}
      </SafeAreaView>
    </View>
  );
}

function slideColor(index: number, week: WeekResult, habits: ReturnType<typeof useTracking>['habits']): string {
  switch (index) {
    case 0:
      return LEVEL_COLOR;
    case 1:
      return STREAK_COLOR;
    case 2: {
      const h = habits.find((x) => x.id === week.bestHabit);
      return h ? chapterColors[h.chapter] : chapterColors.mind;
    }
    case 3:
      return leagueColor(week.move === 'up' ? week.tier + 1 : week.move === 'down' ? week.tier - 1 : week.tier);
    default:
      return STREAK_COLOR;
  }
}

/** The thin bar for one slide; the active one fills over the slide's time. */
function Bar({ state, onDone }: { state: 'done' | 'active' | 'todo'; onDone: () => void }) {
  const w = useSharedValue(state === 'done' ? 1 : 0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (state !== 'active') {
      cancelAnimation(w);
      w.value = state === 'done' ? 1 : 0;
      return;
    }
    w.value = 0;
    w.value = withTiming(1, { duration: SLIDE_MS, easing: Easing.linear });
    const timer = setTimeout(() => done.current(), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [state, w]);
  const style = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View style={styles.bar}>
      <Animated.View style={[styles.barFill, style]} />
    </View>
  );
}

function Big({ value, color }: { value: number; color: string }) {
  const n = useCountUp(value, 1100);
  return (
    <Label variant="hero" color={color} style={{ fontSize: 120, lineHeight: 128 }}>
      {num(Math.round(n))}
    </Label>
  );
}

function Slide({ index, week, state }: { index: number; week: WeekResult; state: RetentionState }) {
  const { habits } = useTracking();
  const reduce = useReducedMotion();
  const rise = (delay: number) => (reduce ? undefined : FadeInDown.delay(delay).springify().damping(springs.move.damping));
  switch (index) {
    case 0:
      return (
        <View style={styles.center}>
          <Icon name="bolt" color={LEVEL_COLOR} size={56} stroke={2} />
          <Big value={week.points} color={LEVEL_COLOR} />
          <Animated.View entering={rise(300)}>
            <Label variant="title">{t('retention.recap.points')}</Label>
          </Animated.View>
        </View>
      );
    case 1: {
      const days = Array.from({ length: 7 }, (_, i) => state.days.find((d) => d.day === addDays(week.start, i)));
      return (
        <View style={styles.center}>
          <Big value={week.full} color={STREAK_COLOR} />
          <Label variant="title">{t('retention.recap.full')}</Label>
          <View style={styles.week}>
            {days.map((d, i) => (
              <Animated.View
                key={i}
                entering={reduce ? undefined : FadeInDown.delay(200 + i * 80).springify().damping(10)}
                style={[styles.cell, d?.full ? { backgroundColor: STREAK_COLOR, borderColor: STREAK_COLOR } : d?.frozen ? { borderColor: chapterColors.mind } : null]}
              >
                {d?.full ? <Icon name="flame" color={colors.base} size={18} stroke={2.2} /> : d?.frozen ? <Icon name="freeze" color={chapterColors.mind} size={18} /> : null}
              </Animated.View>
            ))}
          </View>
          <Label variant="body" color={colors.textSecondary}>
            {t('retention.recap.fullOf', { done: week.full })}
          </Label>
        </View>
      );
    }
    case 2: {
      const h = habits.find((x) => x.id === week.bestHabit);
      const color = h ? chapterColors[h.chapter] : chapterColors.mind;
      return (
        <View style={styles.center}>
          <Label variant="caption" color={color}>
            {t('retention.recap.best').toLocaleUpperCase()}
          </Label>
          {week.bestHabit ? (
            <>
              <Animated.View entering={rise(100)}>
                <Label variant="display" color={color}>
                  {habitName(week.bestHabit)}
                </Label>
              </Animated.View>
              <Label variant="title">{t('retention.recap.bestDays', { days: week.bestHabitDays })}</Label>
            </>
          ) : (
            <Label variant="title">{t('retention.recap.bestNone')}</Label>
          )}
        </View>
      );
    }
    case 3: {
      const after = week.move === 'up' ? week.tier + 1 : week.move === 'down' ? week.tier - 1 : week.tier;
      const color = leagueColor(after);
      const key = week.move === 'up' ? 'retention.recap.leagueUp' : week.move === 'down' ? 'retention.recap.leagueDown' : 'retention.recap.leagueStay';
      return (
        <View style={styles.center}>
          <Animated.View entering={rise(0)} style={[styles.shield, { backgroundColor: color }]}>
            <Icon name="shield" color={colors.base} size={56} stroke={2.2} />
          </Animated.View>
          <Label variant="title" style={{ fontSize: 34, lineHeight: 40 }}>
            {t(key, { name: leagueName(after) })}
          </Label>
          <Label variant="body" color={colors.textSecondary}>
            {t('retention.recap.next', { points: num(promoteAt(state.league.tier)) })}
          </Label>
        </View>
      );
    }
    default:
      return (
        <View style={styles.center}>
          <Icon name="flame" color={STREAK_COLOR} size={64} stroke={2} />
          <Big value={week.streakEnd} color={STREAK_COLOR} />
          <Label variant="title">{t('retention.recap.streak')}</Label>
        </View>
      );
  }
}

const styles = StyleSheet.create({
  column: { flex: 1, width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  bars: { flexDirection: 'row', gap: 4, paddingHorizontal: space(2), paddingTop: space(1.5) },
  bar: { flex: 1, height: 3, backgroundColor: withAlpha(colors.text, 0.25), overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: colors.text },
  headRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space(3), paddingTop: space(1.5) },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  slide: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, paddingHorizontal: space(3) },
  tapZones: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row' },
  center: { flex: 1, justifyContent: 'center', gap: space(2) },
  week: { flexDirection: 'row', gap: space(1) },
  cell: { flex: 1, aspectRatio: 1, maxWidth: 44, borderWidth: 1.5, borderColor: colors.hairline, alignItems: 'center', justifyContent: 'center' },
  shield: { width: 112, height: 112, alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', gap: space(1.5), paddingHorizontal: space(3), paddingBottom: space(2) },
});
