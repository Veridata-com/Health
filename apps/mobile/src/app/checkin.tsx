/**
 * The daily check-in, one question at a time, shaped like the quiz. Each
 * answer is saved when you move on. Amounts use a ruler you drag, counts use
 * squares you tap, smoke-free is two large choices. The last screen confirms
 * what was saved and how many of the last 30 days are logged.
 */
import { QuestBanner } from '@/components/QuestBanner';
import { router, useLocalSearchParams } from 'expo-router';
import { UNLOCKS } from '@/journey/engine';
import { useJourney } from '@/journey/useJourney';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInLeft, FadeInRight, FadeOut, FadeOutLeft, FadeOutRight, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { openSources } from '@/components/ChartCard';
import { Icon } from '@/components/icons';
import { ChestRow, LEVEL_COLOR, LevelBar, QuestList, STREAK_COLOR } from '@/components/retention';
import { CountGrid } from '@/components/pickers';
import { RankUpLines } from '@/components/ranks';
import { TaskProgressList, TaskQuestion, useOpenTasks } from '@/components/proof';
import type { OpenTask } from '@/components/proof';
import { collectOnce, useFlyFrom } from '@/components/RewardFlight';
import type { Measurable } from '@/components/RewardFlight';
import { dropsOnDay } from '@/retention/drops';
import { taskProof } from '@/ranks/tasks';
import { useRankList } from '@/ranks/useRanks';
import { BigSlider, BigValue } from '@/components/quizInputs';
import { StepBar } from '@/components/tracking';
import { useCountUp } from '@/components/CountUp';
import { GameIcon } from '@/components/GameIcon';
import { Button, Eyebrow, IconTile, Label, MAX_CONTENT, TextLink } from '@/components/ui';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { factorOf, isCountry } from '@/model/run';
import { useQuiz } from '@/quiz/store';
import { XP } from '@/retention/engine';
import { useRetention } from '@/retention/useRetention';
import { chapterColors, chapterGradient, colors, jobs, radius, space, springs, withAlpha } from '@/theme';
import { addDays, meetsTarget, startValue, WINDOW_DAYS } from '@/tracking/habits';
import type { Habit, HabitId } from '@/tracking/habits';
import { dateText, habitName, shownStep, shownValue, storedValue, unitText, valueText } from '@/tracking/format';
import { useTracking } from '@/tracking/TrackingProvider';
import { useUnits } from '@/units/UnitsProvider';
import { habitHeadline, useWorths, worthForHabit, worthLabel, Years } from '@/years';

/** Counts above this many squares are rare; the grid still goes to the habit's maximum. */
const PER_ROW = 10;

type Direction = 'forward' | 'back';

export default function CheckIn() {
  const params = useLocalSearchParams<{ date?: string; habit?: string; then?: string }>();
  const { answers } = useQuiz();
  const { units } = useUnits();
  const { today, checkIns, habits, log, clear, answerTask, taskDays } = useTracking();
  const openTasks = useOpenTasks();
  const reduce = useReducedMotion();
  const worths = useWorths();

  const day = typeof params.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params.date) && params.date <= today ? params.date : today;
  const isToday = day === today;
  const single = habits.find((h) => h.id === params.habit);
  const steps: Habit[] = single ? [single] : habits;

  const logged = useMemo(() => new Map(checkIns.filter((c) => c.day === day).map((c) => [c.habit, c.value])), [checkIns, day]);
  const prefill = (h: Habit): number | null => {
    const own = logged.get(h.id);
    if (own !== undefined) return own;
    // Smoke-free is never assumed: you pick an answer each day.
    if (h.kind === 'yesNo') return null;
    const before = [...checkIns].reverse().find((c) => c.habit === h.id && c.day <= day)?.value;
    return before ?? startValue(h.id, answers);
  };

  const [index, setIndex] = useState<number | null>(null);
  const [direction, setDirection] = useState<Direction>('forward');
  const [values, setValues] = useState<Partial<Record<HabitId, number | null>>>({});
  const [done, setDone] = useState(false);
  // Points earned in this check-in, shown as they add up.
  const [earned, setEarned] = useState(0);
  // Rank tasks this check-in asks about, fixed when it opens so a task that finishes stays on the list.
  const [asked, setAsked] = useState<OpenTask[] | null>(null);
  const [taskAnswers, setTaskAnswers] = useState<Record<string, boolean>>({});

  // Start at the first habit not logged yet, or at the start when all are.
  useEffect(() => {
    if (index !== null || steps.length === 0) return;
    const first = steps.findIndex((h) => !logged.has(h.id));
    setIndex(single || first === -1 ? 0 : first);
    setValues(Object.fromEntries(steps.map((h) => [h.id, prefill(h)])));
    const tasks = isToday && !single ? openTasks.filter((x) => taskProof(x.id).kind === 'checkin') : [];
    setAsked(tasks);
    setTaskAnswers(Object.fromEntries(tasks.filter((x) => (taskDays[x.id] ?? []).includes(day)).map((x) => [x.id, true])));
  });

  if (!isCountry(answers.country) || steps.length === 0 || index === null) {
    return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;
  }
  const country = answers.country;

  const tasks = asked ?? [];
  if (done) {
    return <Saved day={day} isToday={isToday} steps={steps} asked={tasks} />;
  }

  const close = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  if (index >= steps.length) {
    return (
      <TasksPage
        tasks={tasks}
        answers={taskAnswers}
        onAnswer={(id, yes) => setTaskAnswers((cur) => ({ ...cur, [id]: yes }))}
        day={day}
        steps={steps.length}
        onClose={close}
        onBack={() => {
          setDirection('back');
          setIndex(steps.length - 1);
        }}
        onSave={() => {
          for (const x of tasks) if (taskAnswers[x.id] !== undefined) answerTask(x.id, day, taskAnswers[x.id] as boolean);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setDone(true);
        }}
      />
    );
  }

  const h = steps[index] as Habit;
  const color = chapterColors[h.chapter];
  const gradient = chapterGradient(h.chapter);
  const value = values[h.id] ?? null;
  // With rank tasks to ask about, the last habit leads to them instead of saving.
  const isLast = index === steps.length - 1 && tasks.length === 0;
  const setValue = (v: number | null) => setValues((cur) => ({ ...cur, [h.id]: v }));

  const advance = () => {
    if (isLast) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDone(true);
      return;
    }
    setDirection('forward');
    setIndex(index + 1);
  };
  const save = () => {
    if (value !== null) {
      if (!logged.has(h.id)) setEarned((e) => e + XP.checkIn + (met && h.daily ? XP.target : 0));
      log(h.id, value, day);
    }
    advance();
  };
  const back = () => {
    setDirection('back');
    setIndex(index - 1);
  };
  const question = t(`checkin.${isToday ? 'q' : 'qPast'}.${h.id}` as StringKey);
  const help = t(`checkin.help.${h.id}` as StringKey);
  const met = value !== null && meetsTarget(h.id, value, factorOf(country, h.factor), answers);

  const entering = reduce ? FadeIn.duration(120) : (direction === 'forward' ? FadeInRight : FadeInLeft).springify().damping(springs.move.damping).stiffness(springs.move.stiffness);
  const exiting = reduce ? FadeOut.duration(120) : (direction === 'forward' ? FadeOutLeft : FadeOutRight).duration(160);

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <SafeAreaView style={styles.column}>
        <View style={styles.header}>
          <View style={styles.headRow}>
            <Pressable accessibilityRole="button" accessibilityLabel={t('checkin.close')} onPress={close} hitSlop={8} style={styles.close}>
              <Icon name="close" color={colors.textTertiary} size={24} stroke={2.8} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <StepBar segments={[...steps.map((s, i) => ({ key: s.id, color: jobs.primary.fill, done: i < index, current: i === index })), ...(tasks.length ? [{ key: 'tasks', color: jobs.primary.fill, done: false, current: false }] : [])]} />
            </View>
            <PointsChip value={earned} />
          </View>
        </View>

        <View style={{ flex: 1 }}>
          <Animated.View key={h.id} entering={entering} exiting={exiting} style={StyleSheet.absoluteFill}>
            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              <QuestBanner />
              <View style={styles.eyebrowRow}>
                <Eyebrow label={`${habitName(h.id)}  ${num(index + 1)}/${num(steps.length + (tasks.length ? 1 : 0))}`} color={color} />
                <Label variant="caption" color={colors.textTertiary} style={{ fontWeight: '800' }}>
                  {isToday ? t('checkin.today') : dateText(day)}
                </Label>
              </View>
              <Label variant="title">{question}</Label>
              <Label variant="body" color={colors.textSecondary}>
                {help}
              </Label>
              <Years value={worthForHabit(h.id, worths)} source="checkin" headline={habitHeadline(h.id)} size="inline" label={worthLabel(worthForHabit(h.id, worths))} hint />
              <View style={styles.input}>
                <HabitInput habit={h} value={value} onChange={setValue} gradient={gradient} />
              </View>
              {met ? (
                <Animated.View entering={reduce ? undefined : FadeInDown.springify().damping(springs.move.damping)} style={styles.met}>
                  <IconTile name="check" color={jobs.primary.fill} size={28} filled />
                  <Label variant="caption" color={jobs.primary.text} style={{ fontWeight: '800' }}>
                    {t('checkin.onTarget')}
                  </Label>
                  {h.daily && !logged.has(h.id) ? (
                    <Label variant="caption" color={LEVEL_COLOR} style={{ fontWeight: '800' }}>
                      {t('retention.pointsEarned', { xp: XP.target })}
                    </Label>
                  ) : null}
                </Animated.View>
              ) : null}
              {logged.has(h.id) ? (
                <TextLink
                  label={t('checkin.remove')}
                  onPress={() => {
                    clear(h.id, day);
                    if (h.kind === 'yesNo') setValue(null);
                  }}
                />
              ) : null}
            </ScrollView>
          </Animated.View>
        </View>

        <View style={styles.footer}>
          {index > 0 ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t('checkin.previous')} onPress={back} style={styles.back}>
              <Icon name="back" color={colors.textSecondary} size={24} stroke={2.8} />
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }}>
            <Button label={t('checkin.skip')} variant="outline" onPress={advance} />
          </View>
          <View style={{ flex: 1.6 }}>
            <Button label={isLast ? t('checkin.save') : t('checkin.next')} job="action" disabled={value === null} onPress={save} />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

/** The check-in's last step: did you do your rank tasks today. */
function TasksPage({
  tasks,
  answers,
  onAnswer,
  day,
  steps,
  onClose,
  onBack,
  onSave,
}: {
  tasks: OpenTask[];
  answers: Record<string, boolean>;
  onAnswer: (id: string, yes: boolean) => void;
  day: string;
  steps: number;
  onClose: () => void;
  onBack: () => void;
  onSave: () => void;
}) {
  const reduce = useReducedMotion();
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <SafeAreaView style={styles.column}>
        <View style={styles.header}>
          <View style={styles.headRow}>
            <Pressable accessibilityRole="button" accessibilityLabel={t('checkin.close')} onPress={onClose} hitSlop={8} style={styles.close}>
              <Icon name="close" color={colors.textTertiary} size={24} stroke={2.8} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <StepBar segments={[...Array.from({ length: steps }, (_, i) => ({ key: String(i), color: jobs.primary.fill, done: true, current: false })), { key: 'tasks', color: jobs.primary.fill, done: false, current: true }]} />
            </View>
          </View>
        </View>
        <Animated.View entering={reduce ? FadeIn.duration(120) : FadeInRight.springify().damping(springs.move.damping).stiffness(springs.move.stiffness)} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.body}>
            <View style={styles.eyebrowRow}>
              <Eyebrow label={`${t('proof.eyebrow')}  ${num(steps + 1)}/${num(steps + 1)}`} color={jobs.drops.text} />
              <Label variant="caption" color={colors.textTertiary} style={{ fontWeight: '800' }}>
                {t('checkin.today')}
              </Label>
            </View>
            <Label variant="title">{t('proof.question')}</Label>
            <Label variant="body" color={colors.textSecondary}>
              {t('proof.questionHelp')}
            </Label>
            {tasks.map((x) => (
              <TaskQuestion key={x.id} task={x} yes={answers[x.id] ?? null} onChange={(yes) => onAnswer(x.id, yes)} day={day} />
            ))}
          </ScrollView>
        </Animated.View>
        <View style={styles.footer}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('checkin.previous')} onPress={onBack} style={styles.back}>
            <Icon name="back" color={colors.textSecondary} size={24} stroke={2.8} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Button label={t('checkin.save')} job="action" onPress={onSave} />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

/** Points earned so far in this check-in; it pops each time it grows. */
function PointsChip({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const scale = useSharedValue(1);
  useEffect(() => {
    if (reduce || value === 0) return;
    scale.value = 1.35;
    scale.value = withSpring(1, { damping: 7, stiffness: 260 });
  }, [value, reduce, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  if (value === 0) return null;
  return (
    <Animated.View style={[styles.points, style]} accessibilityLabel={t('retention.pointsToday', { xp: value })}>
      <GameIcon name="bolt" size={18} />
      <Label variant="caption" color={LEVEL_COLOR} style={{ fontWeight: '800' }}>
        {t('retention.pointsEarned', { xp: value })}
      </Label>
    </Animated.View>
  );
}

/** The input for one habit: two choices, a grid of squares or a ruler. */
function HabitInput({ habit, value, onChange, gradient }: { habit: Habit; value: number | null; onChange: (v: number | null) => void; gradient: readonly [string, string] }) {
  const { answers } = useQuiz();
  const { units } = useUnits();
  const name = habitName(habit.id);
  if (habit.kind === 'yesNo') {
    return (
      <View style={styles.choices} accessibilityRole="radiogroup">
        {[1, 0].map((v) => {
          const chosen = value === v;
          const c = v === 1 ? gradient[0] : colors.risk;
          return (
            <Pressable
              key={v}
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen }}
              accessibilityLabel={valueText(habit, v, units)}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onChange(v);
              }}
              style={[styles.choice, { borderColor: chosen ? c : colors.hairline, backgroundColor: chosen ? withAlpha(c, 0.08) : colors.base }]}
            >
              <View style={[styles.choiceMark, { borderColor: chosen ? c : colors.hairline, backgroundColor: chosen ? c : 'transparent' }]}>
                {chosen ? <Icon name="check" color={colors.onFill} size={16} stroke={3.4} /> : null}
              </View>
              <Label variant="headline" color={chosen ? c : colors.text}>
                {valueText(habit, v, units)}
              </Label>
            </Pressable>
          );
        })}
      </View>
    );
  }
  const v = value ?? startValue(habit.id, answers);
  const text = valueText(habit, v, units);
  const unit = unitText(habit, units);
  if (habit.id === 'fruitVeg' || habit.id === 'alcohol') {
    return (
      <View style={{ gap: space(3) }}>
        <BigValue text={text} unit={unit} color={gradient[0]} />
        <CountGrid
          value={v}
          max={habit.max}
          perRow={PER_ROW}
          label={name}
          valueText={`${text} ${unit}`}
          noneLabel={t('checkin.none')}
          gradient={gradient}
          onChange={onChange}
        />
      </View>
    );
  }
  const step = shownStep(habit, units);
  return (
    <BigSlider
      value={shownValue(habit, v, units)}
      min={shownValue(habit, habit.min, units)}
      max={shownValue(habit, habit.max, units)}
      step={step}
      display={text}
      unit={unit}
      gradient={gradient}
      label={name}
      onChange={(shown) => onChange(storedValue(habit, shown, units))}
    />
  );
}

/**
 * The end of the check-in: what was saved, and how many of the last 30 days
 * have a check-in. Missing a day is shown as normal, because it is.
 */
function Saved({ day, isToday, steps, asked }: { day: string; isToday: boolean; steps: Habit[]; asked: OpenTask[] }) {
  const params = useLocalSearchParams<{ then?: string }>();
  const journey = useJourney();
  const { celebrated, setCelebrated } = useTracking();
  // Going straight to the causes is the unlock moment, so the later "Causes is open" card is not shown again.
  const openCauses = () => {
    const seen = celebrated ?? { level: 1, streak: 0, badges: {} };
    setCelebrated({ ...seen, journey: Math.max(seen.journey ?? 1, journey.day, UNLOCKS.causes) });
    router.replace('/causes');
  };
  const { answers } = useQuiz();
  const { units } = useUnits();
  const { today, checkIns, habits } = useTracking();
  const retention = useRetention();
  const reduce = useReducedMotion();
  const scale = useSharedValue(reduce ? 1 : 0.4);
  const opacity = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    scale.value = withSpring(1, { damping: 11, stiffness: 260 });
    opacity.value = withDelay(40, withSpring(1, springs.move));
  }, [reduce, scale, opacity]);
  const markStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }], opacity: opacity.value }));

  const from = addDays(today, -(WINDOW_DAYS - 1));
  const daysLogged = new Set(checkIns.filter((c) => c.day >= from && c.day <= today).map((c) => c.day)).size;
  const saved = checkIns.filter((c) => c.day === day);
  const country = isCountry(answers.country) ? answers.country : null;
  const worths = useWorths();
  const photoTasks = useOpenTasks().filter((x) => taskProof(x.id).kind === 'photo');

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <SafeAreaView style={styles.column}>
        <ScrollView contentContainerStyle={styles.savedBody}>
          <Animated.View style={[styles.savedMark, markStyle]}>
            <Icon name="check" color={colors.onFill} size={40} stroke={3.4} />
          </Animated.View>
          <Animated.View entering={reduce ? undefined : FadeInDown.delay(120).springify().damping(springs.move.damping)} style={{ gap: space(1) }}>
            <Label variant="title" style={{ fontSize: 36, lineHeight: 42 }}>
              {t('checkin.savedTitle')}
            </Label>
            <Label variant="body" color={colors.textSecondary}>
              {isToday ? t('checkin.savedToday') : t('checkin.savedDay', { date: dateText(day) })}
            </Label>
          </Animated.View>
          <QuestBanner />

          <Animated.View entering={reduce ? undefined : FadeInDown.delay(200).springify().damping(springs.move.damping)} style={styles.savedList}>
            {steps.map((h) => {
              const c = saved.find((x) => x.habit === h.id);
              const color = chapterColors[h.chapter];
              const met = c && country ? meetsTarget(h.id, c.value, factorOf(country, h.factor), answers) : false;
              return (
                <View key={h.id} style={styles.savedRow}>
                  <IconTile name={c ? 'check' : 'minus'} color={c ? color : jobs.locked.text} size={32} />
                  <Label variant="body" style={{ flex: 1 }}>
                    {habitName(h.id)}
                  </Label>
                  <Years value={worthForHabit(h.id, worths)} source="checkin" headline={habitHeadline(h.id)} />
                  <Label variant="body" color={c ? colors.text : colors.textTertiary}>
                    {c ? (h.kind === 'yesNo' ? valueText(h, c.value, units) : `${valueText(h, c.value, units)} ${unitText(h, units)}`) : t('checkin.skipped')}
                  </Label>
                  {met ? <GameIcon name="check" size={20} /> : <View style={{ width: 20 }} />}
                </View>
              );
            })}
          </Animated.View>

          {retention && isToday ? <DropsBurst day={day} state={retention.state} /> : null}

          {isToday ? <TaskProgressList tasks={asked} photoTasks={photoTasks} /> : null}

          {retention ? <Rewards day={day} isToday={isToday} retention={retention} habits={habits} /> : null}

          <Animated.View entering={reduce ? undefined : FadeInDown.delay(280).springify().damping(springs.move.damping)} style={styles.consistency}>
            <View style={styles.daysBadge}>
              <Label variant="title" color={jobs.primary.text}>
                {num(daysLogged)}
              </Label>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Label variant="body">{t('checkin.consistency', { total: WINDOW_DAYS })}</Label>
              <Label variant="caption" color={colors.textSecondary}>
                {t('checkin.missOk')}
              </Label>
              <TextLink label={t('checkin.why')} onPress={() => openSources('tracking')} />
            </View>
          </Animated.View>
        </ScrollView>
        <View style={styles.footer}>
          <View style={{ flex: 1 }}>
            <Button
              label={params.then === 'causes' ? t('causesPage.open') : t('checkin.done')}
              job="action"
              onPress={() => (params.then === 'causes' ? openCauses() : router.canGoBack() ? router.back() : router.replace('/home'))}
            />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

/**
 * Every Drop the day earned, in one burst: the count rolls up, then the
 * Drops pop out and rush to the counter. It bursts again only when the day
 * earned more since.
 */
function DropsBurst({ day, state }: { day: string; state: NonNullable<ReturnType<typeof useRetention>>['state'] }) {
  const { ticks } = useTracking();
  const reduce = useReducedMotion();
  const flyFrom = useFlyFrom();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const amount = dropsOnDay(state, day, ticks.filter((x) => x.day === day).length);
  const shown = useCountUp(amount, 900);
  const result = state.days.find((d) => d.day === day);
  useEffect(() => {
    if (amount <= 0) return;
    // The quests are part of this burst, so their own flights are marked as collected.
    for (const q of result?.quests ?? []) if (q.done) collectOnce(`${day}|${q.id}`);
    const timer = setTimeout(() => flyFrom(ref.current as Measurable, `${day}|checkin|${amount}`, amount), 900);
    return () => clearTimeout(timer);
  }, [amount, day, flyFrom, result]);
  if (amount <= 0) return null;
  return (
    <Animated.View entering={reduce ? undefined : FadeInDown.delay(160).springify().damping(springs.move.damping)}>
      <View ref={ref} style={styles.burst}>
        <GameIcon name="drop" size={48} />
        <View style={{ flex: 1, gap: 2 }}>
          <Label variant="display" color={jobs.drops.text}>
            {`+${num(Math.round(shown))}`}
          </Label>
          <Label variant="caption" color={colors.textSecondary}>
            {t('proof.dropsToday')}
          </Label>
        </View>
      </View>
    </Animated.View>
  );
}

/**
 * What the check-in earned: points for the day counting up, the streak, the
 * quests done and the level bar filling toward the next level.
 */
function Rewards({ day, isToday, retention, habits }: { day: string; isToday: boolean; retention: NonNullable<ReturnType<typeof useRetention>>; habits: Habit[] }) {
  const reduce = useReducedMotion();
  const { state } = retention;
  const ranks = useRankList();
  const result = state.days.find((d) => d.day === day);
  const points = useCountUp(result?.xp ?? 0, 900);
  const flame = useSharedValue(reduce ? 1 : 0.2);
  useEffect(() => {
    if (reduce) return;
    flame.value = withDelay(350, withSpring(1, { damping: 6, stiffness: 200 }));
  }, [reduce, flame]);
  const flameStyle = useAnimatedStyle(() => ({ transform: [{ scale: flame.value }] }));
  if (!result) return null;
  const done = result.quests.filter((q) => q.done);
  return (
    <Animated.View entering={reduce ? undefined : FadeInDown.delay(240).springify().damping(springs.move.damping)} style={styles.rewards}>
      <View style={styles.rewardRow}>
        <View style={{ flex: 1, gap: 2 }}>
          <Label variant="display" color={LEVEL_COLOR}>
            {`+${num(Math.round(points))}`}
          </Label>
          <Label variant="caption" color={colors.textSecondary}>
            {t('retention.pointsWhy')}
          </Label>
        </View>
        {isToday && state.today.full ? (
          <View style={styles.flameBox}>
            <Animated.View style={flameStyle}>
              <GameIcon name="flame" size={48} />
            </Animated.View>
            <Label variant="headline" color={STREAK_COLOR}>
              {num(state.streak)}
            </Label>
          </View>
        ) : null}
      </View>
      {isToday && state.today.full ? (
        <Label variant="body" color={STREAK_COLOR}>
          {state.streak === 1 ? t('retention.saved.streakUpOne') : t('retention.saved.streakUp', { count: state.streak })}
        </Label>
      ) : null}
      {result.perfect ? (
        <View style={styles.bonusLine}>
          <IconTile name="target" color={chapterColors.movement} size={32} />
          <Label variant="body" color={chapterColors.movement} style={{ flex: 1 }}>
            {t('retention.perfect', { xp: XP.perfect })}
          </Label>
        </View>
      ) : null}
      {result.comeback ? (
        <View style={styles.bonusLine}>
          <IconTile name="arrow" color={chapterColors.you} size={32} />
          <Label variant="body" color={chapterColors.you} style={{ flex: 1 }}>
            {t('retention.comeback.earned', { xp: XP.comeback })}
          </Label>
        </View>
      ) : null}
      {result.masteryUps.map((m) => (
        <View key={m.habit} style={styles.bonusLine}>
          <IconTile name="medal" color={LEVEL_COLOR} size={32} />
          <Label variant="body" color={LEVEL_COLOR} style={{ flex: 1 }}>
            {t('retention.masteryCelebrate.title', { habit: habitName(m.habit), level: m.level })}
          </Label>
        </View>
      ))}
      {ranks ? <RankUpLines ranks={ranks} day={day} /> : null}
      {done.length > 0 ? <QuestList quests={done} habits={habits} topLever={null} compact /> : null}
      {result.chest ? <ChestRow chest={result.chest} /> : null}
      <LevelBar state={state} delay={500} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  points: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: space(0.75), paddingRight: space(1.25), height: 30, borderRadius: radius.pill, backgroundColor: jobs.points.tint },
  burst: { flexDirection: 'row', alignItems: 'center', gap: space(2), borderWidth: 2, borderRadius: radius.card, borderColor: withAlpha(jobs.drops.fill, 0.6), backgroundColor: jobs.drops.tint, padding: space(2.5) },
  rewards: { overflow: 'hidden', gap: space(2), borderWidth: 2, borderRadius: radius.card, borderColor: withAlpha(jobs.points.fill, 0.6), backgroundColor: jobs.points.tint, padding: space(2.5) },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(1) },
  daysBadge: { minWidth: 64, height: 64, paddingHorizontal: space(1), borderRadius: 20, backgroundColor: jobs.primary.tint, alignItems: 'center', justifyContent: 'center' },
  bonusLine: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  rewardRow: { flexDirection: 'row', alignItems: 'center', gap: space(2) },
  flameBox: { alignItems: 'center', gap: 2 },
  column: { flex: 1, width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  header: { gap: space(1.5), paddingHorizontal: space(3), paddingTop: space(1.5) },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  close: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: space(3), paddingTop: space(4), paddingBottom: space(3), gap: space(2) },
  input: { paddingTop: space(3), paddingBottom: space(1) },
  met: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  choices: { gap: space(1.5) },
  choice: { minHeight: 72, borderWidth: 2, borderBottomWidth: 4, borderRadius: radius.control, flexDirection: 'row', alignItems: 'center', gap: space(2), paddingHorizontal: space(2.5) },
  choiceMark: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), paddingHorizontal: space(3), paddingBottom: space(2), paddingTop: space(1) },
  back: { width: 56, height: 56, borderRadius: radius.control, borderWidth: 2, borderBottomWidth: 6, borderColor: colors.hairline, backgroundColor: colors.base, alignItems: 'center', justifyContent: 'center' },
  savedBody: { padding: space(3), paddingTop: space(8), gap: space(4) },
  savedMark: { width: 80, height: 80, borderRadius: 28, borderBottomWidth: 6, borderColor: jobs.primary.lip, backgroundColor: jobs.primary.fill, alignItems: 'center', justifyContent: 'center' },
  savedList: { borderWidth: 2, borderColor: colors.hairline, borderRadius: radius.card, paddingHorizontal: space(2), paddingVertical: space(0.5) },
  savedRow: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), paddingVertical: space(1.25) },
  consistency: { flexDirection: 'row', alignItems: 'flex-start', gap: space(2) },
});
