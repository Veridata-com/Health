/**
 * The quiz's progress bar. It fills fast at first and eases toward the end
 * (quiz/pace.ts), shifts from blue through green to gold as it fills, and
 * twinkles at its tip. Under it, the honest time left.
 */
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Label } from '@/components/ui';
import { t } from '@/i18n';
import { paceFill, timeLeft } from '@/quiz/pace';
import { colors, jobs, space } from '@/theme';

const HEIGHT = 16;
const STOPS = [0, 0.55, 1];
const COLORS = [jobs.drops.fill, jobs.primary.fill, jobs.points.fill];

/** One four-point sparkle that blinks on its own beat. */
function Twinkle({ delay, x, y, size, active }: { delay: number; x: number; y: number; size: number; active: boolean }) {
  const v = useSharedValue(0);
  useEffect(() => {
    if (!active) return;
    v.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 380 }), withTiming(0, { duration: 520 }), withTiming(0, { duration: 600 })), -1));
  }, [active, delay, v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ scale: 0.4 + v.value * 0.8 }, { rotate: '45deg' }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.twinkle, { right: x, top: y, width: size, height: size }, style]}>
      <View style={[styles.ray, { width: size, height: Math.max(2, size / 4), top: (size - Math.max(2, size / 4)) / 2 }]} />
      <View style={[styles.ray, { height: size, width: Math.max(2, size / 4), left: (size - Math.max(2, size / 4)) / 2 }]} />
    </Animated.View>
  );
}

export function QuizBar({ answered, total }: { answered: number; total: number }) {
  const reduce = useReducedMotion();
  const done = total > 0 ? answered / total : 0;
  const target = paceFill(done);
  const fill = useSharedValue(reduce ? target : 0);
  const shine = useSharedValue(0);
  const pop = useSharedValue(1);

  useEffect(() => {
    fill.value = reduce ? target : withSpring(target, { damping: 14, stiffness: 120 });
    if (!reduce && target > 0) pop.value = withSequence(withTiming(1.08, { duration: 120 }), withSpring(1, { damping: 8, stiffness: 260 }));
  }, [target, reduce, fill, pop]);
  useEffect(() => {
    if (reduce) return;
    shine.value = withRepeat(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }), withTiming(1, { duration: 1600 })), -1);
  }, [reduce, shine]);

  const bar = useAnimatedStyle(() => ({
    width: `${Math.max(fill.value > 0 ? 6 : 0, fill.value * 100)}%`,
    backgroundColor: interpolateColor(fill.value, STOPS, COLORS),
    transform: [{ scaleY: pop.value }],
  }));
  const sweep = useAnimatedStyle(() => ({ left: `${shine.value * 120 - 30}%`, opacity: 0.55 * (1 - Math.abs(shine.value * 2 - 1)) }));

  const remaining = Math.max(0, total - answered);
  const left = timeLeft(remaining);
  const leftText = left.kind === 'last' ? t('quiz.pace.last') : left.kind === 'underMinute' ? t('quiz.pace.underMinute') : t('quiz.pace.minutes', { n: left.minutes });

  return (
    <View style={{ gap: 4 }} accessibilityRole="progressbar" accessibilityLabel={leftText} accessibilityValue={{ min: 0, max: total, now: answered }}>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, bar]}>
          <View style={styles.clip}>
            <View style={styles.stripe} />
            <Animated.View pointerEvents="none" style={[styles.sweep, sweep]} />
          </View>
          <Twinkle delay={0} x={4} y={-6} size={10} active={!reduce} />
          <Twinkle delay={500} x={14} y={8} size={7} active={!reduce} />
          <Twinkle delay={1000} x={-4} y={2} size={8} active={!reduce} />
        </Animated.View>
      </View>
      <Label variant="caption" color={colors.textSecondary} style={{ fontWeight: '800', textAlign: 'right' }}>
        {leftText}
      </Label>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: HEIGHT, borderRadius: HEIGHT / 2, backgroundColor: colors.surface2 },
  fill: { height: HEIGHT, borderRadius: HEIGHT / 2, overflow: 'visible' },
  clip: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: HEIGHT / 2, overflow: 'hidden' },
  stripe: { position: 'absolute', top: 3, left: HEIGHT / 2, right: HEIGHT / 2, height: 4, borderRadius: 2, backgroundColor: colors.onFill, opacity: 0.35 },
  sweep: { position: 'absolute', top: 0, bottom: 0, width: '30%', borderRadius: HEIGHT / 2, backgroundColor: colors.onFill },
  twinkle: { position: 'absolute' },
  ray: { position: 'absolute', borderRadius: 2, backgroundColor: jobs.points.fill },
});
