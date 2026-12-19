/**
 * The rescue on opening the app. When a habit is behind, Nunio fills the
 * screen, greying, and asks for help. One to three quick care tasks bring
 * his colour back and pay Drops; then a card slides up over him with the
 * same habits as your own tasks for today.
 *
 * It only starts on the Today tab, after the splash, and at most as often as
 * the care rules allow (see care/engine.ts).
 */
import { router, usePathname } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown, useReducedMotion, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useCare } from '@/care/CareProvider';
import { chromaDuring } from '@/care/engine';
import type { Look } from '@/care/engine';
import { seedOf, tasksFor } from '@/care/tasks';
import type { CareTask } from '@/care/tasks';
import { GameIcon } from '@/components/GameIcon';
import { Nunio } from '@/components/Nunio';
import { NunioSays } from '@/components/NunioSays';
import { CareTaskStage } from '@/components/care/CareTaskStage';
import { Button, Label, TextLink } from '@/components/ui';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { playSound } from '@/sound';
import { CARE } from '@/care/engine';
import type { HabitId } from '@/tracking/habits';
import { useTracking } from '@/tracking/TrackingProvider';
import { brand, chapterColors, colors, jobs, radius, space, withAlpha } from '@/theme';
import { CHAPTER_OF } from '@/care/chapters';

type Phase = { kind: 'intro' } | { kind: 'task'; index: number } | { kind: 'thanks' } | { kind: 'turn' };

export function RescueHost({ blocked }: { blocked: boolean }) {
  const care = useCare();
  const path = usePathname();
  const { today } = useTracking();
  const [rescue, setRescue] = useState<{ habits: HabitId[]; tasks: CareTask[]; from: Look } | null>(null);
  const onToday = path === '/home';

  const start = useCallback(
    (habits: HabitId[]) => {
      const before = care.rescues.filter((r) => r.day === today).length;
      setRescue({ habits, tasks: tasksFor(habits, seedOf(today, before)), from: care.look === 'vivid' ? 'fading' : care.look });
    },
    [care, today],
  );

  // Asked from Home: help now, whatever the timing rules say.
  const lastAsk = useRef(care.asked);
  useEffect(() => {
    if (care.asked === lastAsk.current) return;
    lastAsk.current = care.asked;
    const habits = care.helpNow();
    if (habits && !rescue) start(habits);
  }, [care, rescue, start]);

  // Saying Later holds off the automatic rescue for the same gap as a finished one.
  const snoozed = useRef(0);
  const latest = useRef({ care, rescue, start });
  latest.current = { care, rescue, start };
  const tryStart = useCallback(() => {
    const { care: c, rescue: r, start: go } = latest.current;
    if (blocked || !onToday || r || !c.ready || Date.now() < snoozed.current) return;
    const habits = c.rescueNow();
    if (habits) go(habits);
  }, [blocked, onToday]);

  // On the first look at Today, and each time the app comes back to the front.
  useEffect(() => {
    const timer = setTimeout(tryStart, 500);
    return () => clearTimeout(timer);
  }, [tryStart, care.ready]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => st === 'active' && tryStart());
    return () => sub.remove();
  }, [tryStart]);

  const close = (finished: boolean) => {
    if (!finished) snoozed.current = Date.now() + CARE.gapHours * 3_600_000;
    setRescue(null);
  };

  if (!rescue) return null;
  return <RescueFlow key={rescue.habits.join()} {...rescue} onClose={close} />;
}

export function RescueFlow({ habits, tasks, from, onClose }: { habits: HabitId[]; tasks: CareTask[]; from: Look; onClose: (finished: boolean) => void }) {
  const care = useCare();
  const reduce = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const [phase, setPhase] = useState<Phase>({ kind: 'intro' });
  const [done, setDone] = useState(0);
  const [drops, setDrops] = useState(0);
  const paid = useRef(false);

  const stageW = Math.min(screenW, 460) - space(6);
  const stageH = Math.max(280, Math.min(380, screenH * 0.44));
  const chroma = chromaDuring(from, done, tasks.length);
  const task = phase.kind === 'task' ? tasks[phase.index] : undefined;

  const finishTask = useCallback(() => {
    if (phase.kind !== 'task') return;
    const next = phase.index + 1;
    setDone(next);
    setDrops((d) => d + CARE.taskDrops);
    playSound('chime', 0.5);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (next < tasks.length) setPhase({ kind: 'task', index: next });
    else {
      setDrops((d) => d + CARE.bonusDrops);
      setPhase({ kind: 'thanks' });
    }
  }, [phase, tasks.length]);

  // Pays once, as soon as the last task is done, even if the card is dismissed.
  useEffect(() => {
    if (phase.kind !== 'thanks' || paid.current) return;
    paid.current = true;
    care.finish(habits);
  }, [phase, care, habits]);
  // A moment to see Nunio bright, then the card with your own tasks.
  useEffect(() => {
    if (phase.kind !== 'thanks') return;
    const timer = setTimeout(() => setPhase({ kind: 'turn' }), reduce ? 400 : 1500);
    return () => clearTimeout(timer);
  }, [phase.kind, reduce]);

  const close = () => onClose(paid.current);
  const logFirst = () => {
    onClose(true);
    router.push({ pathname: '/checkin', params: { habit: habits[0] } });
  };

  const line =
    phase.kind === 'intro'
      ? t('care.intro')
      : phase.kind === 'task' && task
        ? t(`care.need.${task.habit}` as StringKey)
        : t('care.thanks');
  const pose = phase.kind === 'intro' ? (from === 'grey' ? 'tired' : 'gentle') : 'proud';

  return (
    <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(180)} style={[StyleSheet.absoluteFill, styles.screen]}>
      <LinearGradient colors={[withAlpha(brand.sand, 0.16 * Math.min(1, chroma)), colors.canvas]} locations={[0, 0.55]} style={StyleSheet.absoluteFill} />
      <View style={[styles.top, { paddingTop: insets.top + space(1.5) }]}>
        {phase.kind === 'turn' ? <View style={{ width: 60 }} /> : <TextLink label={t('care.later')} onPress={close} />}
        <View style={styles.dots} accessibilityLabel={t('care.step', { n: Math.min(done + 1, tasks.length), total: tasks.length })}>
          {tasks.map((tk, i) => (
            <View key={i} style={[styles.dot, { backgroundColor: i < done ? chapterColors[CHAPTER_OF[tk.habit]] : colors.hairline, width: i === done && phase.kind === 'task' ? 28 : 12 }]} />
          ))}
        </View>
        <View style={styles.drops}>
          <GameIcon name="drop" size={22} />
          <Label variant="headline" color={jobs.drops.text} style={{ fontWeight: '900' }}>
            {`+${drops}`}
          </Label>
        </View>
      </View>

      <View style={styles.body}>
        {phase.kind === 'task' && task ? (
          <>
            <Animated.View key={`say-${phase.index}`} entering={reduce ? FadeIn : ZoomIn.springify().damping(13)} style={styles.bubble}>
              <Label variant="headline" color={brand.night} style={{ textAlign: 'center', fontWeight: '800' }}>
                {line}
              </Label>
            </Animated.View>
            <CareTaskStage key={`task-${phase.index}`} task={task} width={stageW} height={stageH} chroma={chroma} onStep={() => {}} onDone={finishTask} />
            <Label variant="body" color={colors.textSecondary} style={{ textAlign: 'center' }}>
              {t(`care.how.${task.habit}.${task.mechanic}` as StringKey)}
            </Label>
          </>
        ) : (
          <View style={{ alignItems: 'center', gap: space(3) }}>
            <NunioSays key={phase.kind} line={line} pose={pose} width={Math.min(240, stageW * 0.7)} chroma={phase.kind === 'intro' ? chroma : 1.15} popIn={phase.kind === 'intro'} />
            {phase.kind === 'thanks' || phase.kind === 'turn' ? <Sparkles /> : null}
          </View>
        )}
      </View>

      {phase.kind === 'intro' ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + space(2) }]}>
          <Button label={t('care.help')} job="action" onPress={() => setPhase({ kind: 'task', index: 0 })} />
        </View>
      ) : null}

      {phase.kind === 'turn' ? <TurnCard habits={habits} onGo={logFirst} onLater={close} bottom={insets.bottom} /> : null}
    </Animated.View>
  );
}

/** "Now it's your turn": a card over part of the screen, with the same habits as your tasks. */
export function TurnCard({ habits, onGo, onLater, bottom }: { habits: HabitId[]; onGo: () => void; onLater: () => void; bottom: number }) {
  const reduce = useReducedMotion();
  return (
    <>
      <Animated.View entering={FadeIn.duration(200)} style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(brand.night, 0.3) }]}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={t('care.turn.later')} onPress={onLater} />
      </Animated.View>
      <Animated.View entering={reduce ? FadeIn : SlideInDown.springify().damping(16)} exiting={SlideOutDown} style={[styles.card, { paddingBottom: bottom + space(3) }]}>
        <View style={styles.cardNunio}>
          <Nunio pose="hello" width={120} chroma={1.15} />
        </View>
        <Label variant="title" style={{ textAlign: 'center' }}>
          {t('care.turn.title')}
        </Label>
        <Label variant="body" color={colors.textSecondary} style={{ textAlign: 'center' }}>
          {t('care.turn.body')}
        </Label>
        <View style={{ gap: space(1) }}>
          {habits.map((h) => (
            <View key={h} style={[styles.turnRow, { borderColor: withAlpha(chapterColors[CHAPTER_OF[h]], 0.5) }]}>
              <View style={[styles.turnDot, { backgroundColor: chapterColors[CHAPTER_OF[h]] }]} />
              <Label variant="headline" style={{ flex: 1 }}>
                {t(`care.turn.item.${h}` as StringKey)}
              </Label>
            </View>
          ))}
        </View>
        <Button label={t('care.turn.go')} job="action" onPress={onGo} />
        <View style={{ alignItems: 'center' }}>
          <TextLink label={t('care.turn.later')} onPress={onLater} />
        </View>
      </Animated.View>
    </>
  );
}

/** A few sand sparkles around the bright Nunio. */
function Sparkles() {
  const spots = useMemo(() => [[-110, -150], [100, -170], [-140, -40], [130, -60]] as const, []);
  return (
    <View pointerEvents="none" style={styles.sparkles}>
      {spots.map(([x, y], i) => (
        <Animated.View key={i} entering={ZoomIn.delay(120 * i).springify()} style={[styles.sparkle, { transform: [{ translateX: x }, { translateY: y }, { rotate: '45deg' }] }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.canvas, zIndex: 50 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space(3) },
  dots: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  dot: { height: 12, borderRadius: 6 },
  drops: { flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 60, justifyContent: 'flex-end' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space(2), paddingHorizontal: space(3) },
  bubble: {
    backgroundColor: colors.base,
    borderWidth: 3,
    borderColor: brand.night,
    borderRadius: 20,
    paddingHorizontal: space(2.5),
    paddingVertical: space(1.5),
    maxWidth: 340,
  },
  footer: { paddingHorizontal: space(3), width: '100%', maxWidth: 520, alignSelf: 'center' },
  card: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignSelf: 'center',
    maxWidth: 560,
    marginHorizontal: 'auto',
    backgroundColor: colors.base,
    borderTopLeftRadius: radius.hero,
    borderTopRightRadius: radius.hero,
    borderWidth: 2,
    borderBottomWidth: 0,
    borderColor: colors.hairline,
    paddingHorizontal: space(3),
    paddingTop: space(6),
    gap: space(1.5),
  },
  cardNunio: { position: 'absolute', top: -62, alignSelf: 'center' },
  turnRow: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), borderWidth: 2, borderRadius: radius.control, paddingHorizontal: space(2), paddingVertical: space(1.5), backgroundColor: colors.base },
  turnDot: { width: 14, height: 14, borderRadius: 7 },
  sparkles: { position: 'absolute', top: '50%', left: '50%' },
  sparkle: { position: 'absolute', width: 14, height: 14, borderRadius: 3, backgroundColor: brand.sand },
});
