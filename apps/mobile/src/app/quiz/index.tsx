/**
 * The quiz. A roadmap at the top fills chapter by chapter, each question
 * slides in with an input shaped to it, and the background light follows
 * the chapter color. Between chapters a checkpoint shows the road so far.
 */
import { router, useLocalSearchParams } from 'expo-router';
import type { Href } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInLeft, FadeInRight, FadeOut, FadeOutDown, FadeOutLeft, FadeOutRight, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EstimateBar } from '@/components/EstimateBar';
import { ChoiceList, NotSure } from '@/components/inputs';
import { BigSlider, DayStrip, HourDial } from '@/components/quizInputs';
import { Icon } from '@/components/icons';
import { QuizBar } from '@/components/QuizBar';
import { RoadmapFull, travelled } from '@/components/Roadmap';
import { Button, Eyebrow, Label, MAX_CONTENT, TextLink } from '@/components/ui';
import { countryOptions } from '@/data/countries';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { liveEstimate } from '@/model/run';
import { nextAfter } from '@/profile/flow';
import { useUsername } from '@/profile/useUsername';
import { DIET_QUESTIONS, initialValue, multiValues, NONE, OUTSIDE_ESTIMATE, positiveMoodScreen, quizChapters, toggleMulti, visibleOptions, visibleQuestions } from '@/quiz/definition';
import type { Answers, NumberQuestion, Question } from '@/quiz/definition';
import { useQuiz } from '@/quiz/store';
import { NunioSays } from '@/components/NunioSays';
import type { NunioPose } from '@/components/Nunio';
import { chapterColors, chapterGradient, colors, jobs, radius, space, springs } from '@/theme';
import type { ChapterId } from '@/theme';
import { cmToInches, feetInches, inchesToCm, kgToPounds, kmToMiles, milesToKm, poundsToKg } from '@/units';
import type { Units } from '@/units';
import { useUnits } from '@/units/UnitsProvider';

type Direction = 'forward' | 'back';

export default function QuizScreen() {
  const { answers, loaded, setAnswer } = useQuiz();
  const { units, chooseUnits } = useUnits();
  const { name } = useUsername();
  const reduce = useReducedMotion();
  // focus=diet asks only the diet questions, for a quiz finished before they came, then goes back.
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const only = focus === 'diet' ? DIET_QUESTIONS : null;
  const visible = useMemo(() => visibleQuestions(answers).filter((x) => !only || only.includes(x.id)), [answers, only]);
  const [index, setIndex] = useState<number | null>(null);
  const [direction, setDirection] = useState<Direction>('forward');
  const [checkpoint, setCheckpoint] = useState<{ chapter: number } | null>(null);
  const [mapOpen, setMapOpen] = useState(false);

  // Start at the first unanswered question once saved answers are loaded.
  useEffect(() => {
    if (!loaded || index !== null) return;
    const first = visible.findIndex((q) => answers[q.id] === undefined);
    setIndex(first === -1 ? visible.length - 1 : first);
  }, [loaded, index, visible, answers]);

  const q = visible[Math.min(index ?? 0, visible.length - 1)];
  const [draft, setDraft] = useState<number | null>(null);
  useEffect(() => {
    if (q?.kind === 'number') setDraft(typeof answers[q.id] === 'number' ? (answers[q.id] as number) : initialValue(q, answers));
  }, [q, answers]);

  const estimate = useMemo(() => liveEstimate(answers), [answers]);
  const chapters = quizChapters();
  const counts = chapters.map((c) => {
    const qs = visible.filter((x) => x.chapter === c);
    return { answered: qs.filter((x) => answers[x.id] !== undefined).length, total: qs.length };
  });
  const progress = counts.map((c) => (c.total ? c.answered / c.total : 1));
  const answeredCount = counts.reduce((sum, c) => sum + c.answered, 0);
  const totalCount = counts.reduce((sum, c) => sum + c.total, 0);

  if (!loaded || index === null || !q) return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;

  const position = Math.min(index, visible.length - 1);
  const isLast = position === visible.length - 1;
  const gradient = chapterGradient(q.chapter);
  const color = chapterColors[q.chapter];
  const inChapter = visible.filter((x) => x.chapter === q.chapter);
  const chapterPos = inChapter.findIndex((x) => x.id === q.id) + 1;

  const advance = () => {
    if (isLast && only) {
      if (router.canGoBack()) router.back();
      else router.replace('/results' as Href);
      return;
    }
    if (isLast) {
      router.replace(nextAfter('quiz', { needsSupport: positiveMoodScreen(answers), hasName: name !== null }));
      return;
    }
    const next = visible[position + 1] as Question;
    setDirection('forward');
    if (next.chapter !== q.chapter) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setCheckpoint({ chapter: chapters.indexOf(next.chapter) });
    }
    setIndex(position + 1);
  };
  const commit = () => {
    if (q.kind === 'number' && draft !== null) setAnswer(q.id, draft);
    advance();
  };
  const back = () => {
    setDirection('back');
    setIndex(position - 1);
  };
  const multi = q.kind === 'choice' && q.multi === true;
  const answered = multi ? answers[q.id] === NONE || multiValues(answers[q.id]).length > 0 : answers[q.id] !== undefined && answers[q.id] !== 'unsure';
  const canContinue = q.kind === 'number' ? draft !== null : answered;
  const outside = OUTSIDE_ESTIMATE[q.id];

  const entering = reduce ? FadeIn.duration(120) : (direction === 'forward' ? FadeInRight : FadeInLeft).springify().damping(springs.move.damping).stiffness(springs.move.stiffness);
  const exiting = reduce ? FadeOut.duration(120) : (direction === 'forward' ? FadeOutLeft : FadeOutRight).duration(180);

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <SafeAreaView style={{ flex: 1, width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' }}>
        <View style={styles.header}>
          {/* The lesson bar: the whole quiz, filling with each answer. A tap opens the map. */}
          <Pressable accessibilityRole="button" accessibilityLabel={t('quiz.roadmap.title')} onPress={() => setMapOpen(true)} hitSlop={8} style={styles.lesson}>
            <Icon name="path" color={colors.textTertiary} size={24} stroke={2.4} />
            <View style={{ flex: 1 }}>
              <QuizBar answered={answeredCount} total={totalCount} />
            </View>
          </Pressable>
          <EstimateBar estimate={estimate?.lifeExpectancy ?? null} color={color} />
        </View>
        <View style={{ flex: 1 }}>
          <Animated.View key={q.id} entering={entering} exiting={exiting} style={StyleSheet.absoluteFill}>
            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              <Eyebrow label={`${t(`quiz.chapters.${q.chapter}` as StringKey)}  ${chapterPos}/${inChapter.length}`} color={color} />
              <Label variant="title">{t(q.title)}</Label>
              {q.help ? (
                <Label variant="body" color={colors.textSecondary}>
                  {t(q.help)}
                </Label>
              ) : null}
              <View style={styles.input}>
                {q.kind === 'number' && draft !== null ? (
                  <NumberInput q={q} value={draft} units={units} gradient={gradient} onChange={setDraft} />
                ) : null}
                {q.kind === 'choice' ? (
                  <ChoiceList
                    options={
                      q.id === 'country'
                        ? countryOptions()
                        : visibleOptions(q, answers).map((o) => ({
                            value: o.value,
                            label: t(o.label),
                            meter: q.input === 'scale' ? Number(o.value) : undefined,
                          }))
                    }
                    selected={typeof answers[q.id] === 'string' ? (answers[q.id] as string) : undefined}
                    color={color}
                    gradient={gradient}
                    columns={q.input === 'grid' ? 2 : 1}
                    multi={multi}
                    onSelect={(v) => {
                      if (multi) {
                        setAnswer(q.id, toggleMulti(answers[q.id], v, visibleOptions(q, answers).map((o) => o.value)));
                        return;
                      }
                      setAnswer(q.id, v);
                      // Height and weight come next; people in the US expect feet and pounds.
                      if (q.id === 'country' && v === 'US') chooseUnits('imperial');
                    }}
                  />
                ) : null}
              </View>
              {outside ? (
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={`${t(outside.note)} ${t('quiz.outside.why')}`}
                  onPress={() => router.push({ pathname: '/sources', params: { focus: outside.focus } } as Href)}
                  style={styles.outside}
                >
                  <Label variant="caption" color={colors.textSecondary}>
                    {t(outside.note)}
                  </Label>
                  <Label variant="caption" color={colors.text} style={{ fontWeight: '800', textDecorationLine: 'underline' }}>
                    {t('quiz.outside.why')}
                  </Label>
                </Pressable>
              ) : null}
              {q.allowUnsure ? (
                <NotSure
                  active={answers[q.id] === 'unsure'}
                  onPress={() => {
                    setAnswer(q.id, 'unsure');
                    advance();
                  }}
                />
              ) : null}
            </ScrollView>
          </Animated.View>
        </View>
        <View style={styles.footer}>
          {position > 0 ? (
            <TextLink center label={t('common.back')} onPress={back} />
          ) : null}
          <View style={{ flex: 1 }}>
            <Button label={isLast ? (only ? t('common.continue') : t('quiz.finish')) : t('quiz.next')} disabled={!canContinue} onPress={commit} />
          </View>
        </View>
      </SafeAreaView>
      {checkpoint ? (
        <Checkpoint
          chapters={chapters}
          progress={progress}
          counts={counts}
          chapter={checkpoint.chapter}
          onDone={() => setCheckpoint(null)}
        />
      ) : null}
      {mapOpen ? <MapSheet chapters={chapters} progress={progress} counts={counts} onClose={() => setMapOpen(false)} /> : null}
    </View>
  );
}

/** Picks the number input that fits the question. */
function NumberInput({
  q,
  value,
  units,
  gradient,
  onChange,
}: {
  q: NumberQuestion;
  value: number;
  units: Units;
  gradient: readonly [string, string];
  onChange: (v: number) => void;
}) {
  const label = t(q.title);
  const unit = t(q.unit);
  const decimals = q.step < 1 ? 1 : 0;
  if (q.input === 'days') {
    return (
      <DayStrip
        value={value}
        days={t('quiz.days.letters').split(' ')}
        noneLabel={t('quiz.days.none')}
        display={num(value)}
        unit={unit}
        gradient={gradient}
        label={label}
        onChange={onChange}
      />
    );
  }
  if (q.input === 'dial') {
    return <HourDial value={value} min={q.min} max={q.max} step={q.step} display={num(value, value % 1 ? 1 : 0)} unit={unit} gradient={gradient} label={label} onChange={onChange} />;
  }
  if (units === 'imperial' && q.id === 'height') {
    const inches = cmToInches(value);
    return (
      <BigSlider
        value={inches}
        min={cmToInches(q.min)}
        max={cmToInches(q.max)}
        step={1}
        display={t('quiz.units.feetInches', feetInches(inches))}
        unit={t('quiz.units.in')}
        gradient={gradient}
        label={label}
        format={(v) => t('quiz.units.feetInches', feetInches(v))}
        major={12}
        onChange={(v) => onChange(inchesToCm(v))}
      />
    );
  }
  if (units === 'imperial' && q.unit === 'quiz.units.kmWeek') {
    const miles = kmToMiles(value);
    return (
      <BigSlider
        value={miles}
        min={kmToMiles(q.min)}
        max={kmToMiles(q.max)}
        step={5}
        display={num(miles)}
        unit={t('quiz.units.milesWeek')}
        gradient={gradient}
        label={label}
        onChange={(v) => onChange(milesToKm(v))}
      />
    );
  }
  if (units === 'imperial' && q.id === 'weight') {
    const lb = kgToPounds(value);
    return (
      <BigSlider
        value={lb}
        min={kgToPounds(q.min)}
        max={kgToPounds(q.max)}
        step={1}
        display={num(lb)}
        unit={t('quiz.units.lb')}
        gradient={gradient}
        label={label}
        onChange={(v) => onChange(poundsToKg(v))}
      />
    );
  }
  return (
    <BigSlider
      value={value}
      min={q.min}
      max={q.max}
      step={q.step}
      display={num(value, decimals)}
      unit={unit}
      gradient={gradient}
      label={label}
      onChange={onChange}
    />
  );
}

/** Nunio's mood for each chapter he introduces. */
const CHAPTER_POSE: Partial<Record<ChapterId, NunioPose>> = {
  sleep: 'asleep',
  mind: 'curious',
  movement: 'hello',
  food: 'proud',
  safety: 'curious',
  substances: 'gentle',
};

/**
 * Between chapters: the road so far, with the finished chapter filling in,
 * and the next chapter's name. It moves on by itself; a tap skips it.
 */
function Checkpoint({
  chapters,
  progress,
  counts,
  chapter,
  onDone,
}: {
  chapters: ChapterId[];
  progress: number[];
  counts: { answered: number; total: number }[];
  chapter: number;
  onDone: () => void;
}) {
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  const next = chapters[chapter] as ChapterId;
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };
  useEffect(() => {
    const id = setTimeout(finish, reduce ? 2200 : 3400);
    return () => clearTimeout(id);
  });
  // The finished chapters are complete on the map even if the last answer is still saving.
  const shown = progress.map((p, i) => (i < chapter ? 1 : p));
  const total = counts[chapter]?.total ?? 0;
  return (
    <Animated.View entering={FadeIn.duration(reduce ? 0 : 220)} exiting={FadeOut.duration(reduce ? 0 : 260)} style={StyleSheet.absoluteFill}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('quiz.next')} onPress={finish} style={{ flex: 1 }}>
        <SafeAreaView style={styles.checkpoint}>
          <Animated.View entering={reduce ? undefined : FadeInDown.delay(120).springify().damping(springs.move.damping)} style={{ gap: space(1) }}>
            <Label variant="caption" color={colors.textSecondary}>
              {t('quiz.roadmap.next')}
            </Label>
            <Label variant="display" color={chapterColors[next]}>
              {t(`quiz.chapters.${next}` as StringKey)}
            </Label>
            <Label variant="body" color={colors.textSecondary}>
              {`${t('quiz.roadmap.chapterOf', { n: chapter + 1, total: chapters.length })} · ${total === 1 ? t('quiz.roadmap.question') : t('quiz.roadmap.questions', { count: total })}`}
            </Label>
          </Animated.View>
          <NunioSays line={t(`nunio.chapter.${next}` as StringKey)} pose={CHAPTER_POSE[next] ?? 'hello'} width={110} side />
          <RoadmapFull chapters={chapters} progress={shown} counts={counts} width={Math.min(width, 480) - space(6)} from={travelled(shown) - 1} delayMs={reduce ? 0 : 250} />
        </SafeAreaView>
      </Pressable>
    </Animated.View>
  );
}

/** The full map, opened from the roadmap at the top. */
function MapSheet({
  chapters,
  progress,
  counts,
  onClose,
}: {
  chapters: ChapterId[];
  progress: number[];
  counts: { answered: number; total: number }[];
  onClose: () => void;
}) {
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  return (
    <Animated.View
      entering={reduce ? FadeIn.duration(120) : FadeInDown.springify().damping(springs.move.damping)}
      exiting={reduce ? FadeOut.duration(120) : FadeOutDown.duration(200)}
      style={[StyleSheet.absoluteFill, styles.sheet]}
    >
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.sheetBody}>
          <Label variant="title">{t('quiz.roadmap.title')}</Label>
          <RoadmapFull chapters={chapters} progress={progress} counts={counts} width={Math.min(width, 480) - space(6)} />
        </ScrollView>
        <View style={styles.footer}>
          <View style={{ flex: 1 }}>
            <Button label={t('quiz.roadmap.close')} onPress={onClose} />
          </View>
        </View>
      </SafeAreaView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: { gap: space(1), paddingHorizontal: space(3), paddingTop: space(1.5) },
  lesson: { flexDirection: 'row', alignItems: 'center', gap: space(1.5), minHeight: 44 },
  body: { paddingHorizontal: space(3), paddingTop: space(3), paddingBottom: space(3), gap: space(2) },
  input: { paddingTop: space(2), paddingBottom: space(1) },
  outside: { flexDirection: 'row', flexWrap: 'wrap', gap: space(1), alignItems: 'center' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: space(2), paddingHorizontal: space(3), paddingBottom: space(2), paddingTop: space(1) },
  back: {
    width: 56,
    height: 56,
    borderRadius: radius.control,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: colors.hairline,
    backgroundColor: colors.base,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: radius.lip - 4,
  },
  checkpoint: { flex: 1, backgroundColor: colors.canvas, paddingHorizontal: space(3), paddingTop: space(5), gap: space(3) },
  sheet: { backgroundColor: colors.canvas },
  sheetBody: { padding: space(3), gap: space(3) },
});

export type { Answers };
