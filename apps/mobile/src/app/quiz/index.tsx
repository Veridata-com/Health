import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EstimateBar } from '@/components/EstimateBar';
import { ChoiceList, NotSure, NumberStepper } from '@/components/inputs';
import { ProgressRing } from '@/components/ProgressRing';
import { Button, Label } from '@/components/ui';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { liveEstimate } from '@/model/run';
import { positiveMoodScreen, quizChapters, visibleQuestions } from '@/quiz/definition';
import { useQuiz } from '@/quiz/store';
import { cmToInches, feetInches, inchesToCm, kgToPounds, poundsToKg } from '@/units';
import { useUnits } from '@/units/UnitsProvider';
import { chapterColors, colors, mixIntoBase, motion, space } from '@/theme';

export default function QuizScreen() {
  const { answers, loaded, setAnswer } = useQuiz();
  const { units } = useUnits();
  const visible = useMemo(() => visibleQuestions(answers), [answers]);
  const [index, setIndex] = useState<number | null>(null);

  // Start at the first unanswered question once saved answers are loaded.
  useEffect(() => {
    if (!loaded || index !== null) return;
    const first = visible.findIndex((q) => answers[q.id] === undefined);
    setIndex(first === -1 ? visible.length - 1 : first);
  }, [loaded, index, visible, answers]);

  const q = visible[Math.min(index ?? 0, visible.length - 1)];
  const [draft, setDraft] = useState<number | null>(null);
  useEffect(() => {
    if (q?.kind === 'number') setDraft(typeof answers[q.id] === 'number' ? (answers[q.id] as number) : q.initial);
  }, [q, answers]);

  const estimate = useMemo(() => liveEstimate(answers), [answers]);
  const chapters = quizChapters();
  const progress = chapters.map((c) => {
    const qs = visible.filter((x) => x.chapter === c);
    return qs.filter((x) => answers[x.id] !== undefined).length / qs.length;
  });

  const reduce = useReducedMotion();
  const color = q ? chapterColors[q.chapter] : colors.text;
  const glow = useSharedValue(mixIntoBase(color));
  useEffect(() => {
    glow.value = withTiming(mixIntoBase(color), { duration: reduce ? 0 : motion.sceneMs });
  }, [color, reduce, glow]);
  const glowStyle = useAnimatedStyle(() => ({ backgroundColor: glow.value }));

  if (!loaded || index === null || !q) return <View style={{ flex: 1, backgroundColor: colors.base }} />;

  const position = Math.min(index, visible.length - 1);
  const isLast = position === visible.length - 1;
  const advance = () => {
    if (isLast) router.replace(positiveMoodScreen(answers) ? '/support' : '/computing');
    else setIndex(position + 1);
  };
  const commit = () => {
    if (q.kind === 'number' && draft !== null) setAnswer(q.id, draft);
    advance();
  };
  const answered = answers[q.id] !== undefined && answers[q.id] !== 'unsure';
  const canContinue = q.kind === 'number' ? draft !== null : answered;

  return (
    <View style={{ flex: 1, backgroundColor: colors.base }}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.glow, glowStyle]} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.header}>
          <ProgressRing chapters={chapters} progress={progress} label={t('quiz.progress', { step: position + 1, total: visible.length })} />
          <View style={{ flex: 1 }}>
            <EstimateBar estimate={estimate?.lifeExpectancy ?? null} color={color} />
          </View>
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.body}>
          <Label variant="caption" color={color}>
            {`${t(`quiz.chapters.${q.chapter}` as StringKey)} · ${t('quiz.progress', { step: position + 1, total: visible.length })}`}
          </Label>
          <Label variant="title">{t(q.title)}</Label>
          {q.help ? (
            <Label variant="body" color={colors.textSecondary}>
              {t(q.help)}
            </Label>
          ) : null}
          {q.kind === 'number' && draft !== null ? (
            units === 'imperial' && q.id === 'height' ? (
              <NumberStepper
                value={cmToInches(draft)}
                min={cmToInches(q.min)}
                max={cmToInches(q.max)}
                step={1}
                unit={t('quiz.units.in')}
                display={t('quiz.units.feetInches', feetInches(cmToInches(draft)))}
                color={color}
                onChange={(v) => setDraft(inchesToCm(v))}
                label={t(q.title)}
              />
            ) : units === 'imperial' && q.id === 'weight' ? (
              <NumberStepper
                value={kgToPounds(draft)}
                min={kgToPounds(q.min)}
                max={kgToPounds(q.max)}
                step={1}
                unit={t('quiz.units.lb')}
                color={color}
                onChange={(v) => setDraft(poundsToKg(v))}
                label={t(q.title)}
              />
            ) : (
              <NumberStepper value={draft} min={q.min} max={q.max} step={q.step} unit={t(q.unit)} color={color} onChange={setDraft} label={t(q.title)} />
            )
          ) : null}
          {q.kind === 'choice' ? (
            <ChoiceList
              options={q.options.map((o) => ({ value: o.value, label: t(o.label) }))}
              selected={typeof answers[q.id] === 'string' ? (answers[q.id] as string) : undefined}
              color={color}
              onSelect={(v) => setAnswer(q.id, v)}
            />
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
        <View style={styles.footer}>
          {position > 0 ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t('quiz.back')} onPress={() => setIndex(position - 1)} style={styles.back}>
              <Label color={colors.textSecondary}>{t('quiz.back')}</Label>
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }}>
            <Button label={isLast ? t('quiz.finish') : t('quiz.next')} color={color} disabled={!canContinue} onPress={commit} />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: { height: '45%', opacity: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space(2), paddingHorizontal: space(3), paddingTop: space(1) },
  body: { paddingHorizontal: space(3), paddingTop: space(4), paddingBottom: space(3), gap: space(2) },
  footer: { flexDirection: 'row', alignItems: 'center', gap: space(2), paddingHorizontal: space(3), paddingBottom: space(2) },
  back: { paddingVertical: space(2), paddingHorizontal: space(1) },
});
