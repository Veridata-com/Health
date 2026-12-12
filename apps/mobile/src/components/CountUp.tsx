/**
 * A number that counts up to its value with tabular digits. With Reduce
 * Motion it shows the final value at once.
 */
import { useEffect, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { motion } from '@/theme';

export function useCountUp(target: number, duration = motion.sceneMs * 2): number {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(reduce ? target : 0);
  useEffect(() => {
    if (reduce) {
      setValue(target);
      return;
    }
    const start = Date.now();
    let frame = 0;
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / duration);
      setValue(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, reduce]);
  return value;
}
