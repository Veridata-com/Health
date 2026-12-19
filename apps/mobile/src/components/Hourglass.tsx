/**
 * The hourglass that turns over when your number appears: it flips, then
 * the sand runs down while the number counts up. Still with Reduce Motion.
 */
import { useEffect, useMemo, useState } from 'react';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import { hourglassSvg } from '@/brand/nunio';
import { nunioPalette } from '@/components/Nunio';
import { playSound } from '@/sound';

const STEPS = 8;

export function Hourglass({ size = 36, duration = 1400 }: { size?: number; duration?: number }) {
  const reduce = useReducedMotion();
  const frames = useMemo(() => Array.from({ length: STEPS + 1 }, (_, i) => hourglassSvg(nunioPalette, i / STEPS)), []);
  const [step, setStep] = useState(reduce ? STEPS : 0);
  const turn = useSharedValue(reduce ? 0 : 180);
  useEffect(() => {
    if (reduce) return;
    playSound('pour', 0.35);
    turn.value = withTiming(0, { duration: 380, easing: Easing.out(Easing.back(1.6)) });
    let i = 0;
    const id = setInterval(() => {
      i++;
      setStep(Math.min(STEPS, i));
      if (i >= STEPS) clearInterval(id);
    }, duration / STEPS);
    return () => clearInterval(id);
  }, [reduce, duration, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return (
    <Animated.View style={style} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <SvgXml xml={frames[step] as string} width={size} height={(size * 80) / 60} />
    </Animated.View>
  );
}
