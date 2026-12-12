/**
 * The computing screen. Each line appears when its step has really finished.
 * The dots are the ages at death that the runs drew, shown in run order.
 */
import type { Estimate, ModelResult, ProgressEvent } from '@vitalic/engine';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { DeathDots } from '@/components/DeathDots';
import { Button, Label, Screen } from '@/components/ui';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { FULL_RUNS, fullEstimateStepwise, isCountry } from '@/model/run';
import { hasCore } from '@/quiz/profile';
import { useQuiz } from '@/quiz/store';
import { chapterColors, colors, motion, space } from '@/theme';

type Steps = Partial<Record<ProgressEvent['step'], ProgressEvent>>;
const ORDER: ProgressEvent['step'][] = ['lifeTable', 'factors', 'simulations', 'levers'];
const MAX_AGE = 110;

function stepText(e: ProgressEvent, country: string): string {
  switch (e.step) {
    case 'lifeTable':
      return t('computing.lifeTable', { rows: num(e.rows), country });
    case 'factors':
      return t('computing.factors', { applied: e.applied, total: e.total });
    case 'simulations':
      return t('computing.simulations', { total: num(e.total) });
    case 'levers':
      return t('computing.levers', { done: e.done, total: e.total });
  }
}

export default function Computing() {
  const { answers, loaded } = useQuiz();
  const [steps, setSteps] = useState<Steps>({});
  const [simulated, setSimulated] = useState<ModelResult | null>(null);
  const [result, setResult] = useState<Estimate | null>(null);
  const [shown, setShown] = useState(0);
  const started = useRef(false);
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  const ready = loaded && hasCore(answers) && isCountry(answers.country);

  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    fullEstimateStepwise(answers, (e) => setSteps((s) => ({ ...s, [e.step]: e })), setSimulated).then(setResult);
  }, [ready, answers]);

  // Count the drawn runs up over the signature duration once they exist.
  useEffect(() => {
    if (!simulated) return;
    if (reduce) {
      setShown(FULL_RUNS);
      return;
    }
    const start = Date.now();
    const duration = motion.signatureMs.min;
    let frame = 0;
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / duration);
      setShown(Math.round(FULL_RUNS * (1 - Math.pow(1 - p, 2))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [simulated, reduce]);

  if (loaded && !ready) return <Redirect href="/quiz" />;

  const country = isCountry(answers.country) ? t(`countries.${answers.country}` as StringKey) : '';
  const age = typeof answers.age === 'number' ? answers.age : 18;
  const chartWidth = width - space(6);
  const done = result !== null && shown >= FULL_RUNS;
  const accent = chapterColors.you;

  return (
    <Screen chapter="you" corner="sleep" footer={<Button label={t('computing.continue')} disabled={!done} gradient={[chapterColors.you, chapterColors.sleep]} onPress={() => router.replace('/results')} />}>
      <Label variant="title">{t('computing.title')}</Label>
      <View style={styles.steps} accessibilityLiveRegion="polite">
        {ORDER.map((id) => {
          const e = steps[id];
          return (
            <View key={id} style={styles.step}>
              <View style={[styles.dot, { backgroundColor: e ? accent : colors.surface2 }]} />
              <Label variant="body" color={e ? colors.text : colors.textTertiary} style={{ flex: 1 }}>
                {e ? stepText(e, country) : t('computing.waiting')}
              </Label>
            </View>
          );
        })}
      </View>
      {simulated ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('computing.dots')}
          onPress={() => router.push({ pathname: '/sources', params: { focus: 'method' } })}
          style={styles.chart}
        >
          <Label variant="caption" color={colors.textSecondary}>
            {t('computing.counter', { count: num(shown), total: num(FULL_RUNS) })}
          </Label>
          <DeathDots
            deaths={simulated.sampledDeaths}
            shown={shown}
            fromAge={age}
            toAge={MAX_AGE}
            width={chartWidth}
            height={180}
            color={accent}
          />
          <View style={styles.axis}>
            <Label variant="micro" color={colors.textTertiary}>
              {num(age)}
            </Label>
            <Label variant="micro" color={colors.textTertiary}>
              {num(MAX_AGE)}
            </Label>
          </View>
          <Label variant="caption" color={colors.textSecondary}>
            {t('computing.dots')}
          </Label>
        </Pressable>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  steps: { gap: space(1.5) },
  step: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  dot: { width: 10, height: 10, borderRadius: 5 },
  chart: { gap: space(1) },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
});
