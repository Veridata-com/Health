/**
 * The opening moment, on Night: the Nunio ring spins in, Nunio pops his
 * head out of his shell and blinks, the wordmark settles under him, and the
 * whole scene fades into the app. About 1.9 seconds; a still frame with
 * Reduce Motion on.
 */
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import { ringSvg } from '@/brand/nunio';
import { playSound } from '@/sound';
import { Nunio, nunioPalette } from '@/components/Nunio';
import { brand, displayFamily } from '@/theme';

const RING = 150;

export function BrandSplash({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotion();
  const ring = useMemo(() => ringSvg(nunioPalette), []);
  const [showNunio, setShowNunio] = useState(reduce);

  const ringScale = useSharedValue(reduce ? 0 : 0.2);
  const ringTurn = useSharedValue(0);
  const ringOpacity = useSharedValue(reduce ? 0 : 1);
  const word = useSharedValue(reduce ? 1 : 0);
  const fade = useSharedValue(1);

  useEffect(() => {
    const finish = () => onDone();
    if (reduce) {
      fade.value = withDelay(600, withTiming(0, { duration: 200 }, (ok) => ok && runOnJS(finish)()));
      return;
    }
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    playSound('tick', 0.4);
    // 0 to 0.5 s: the ring grows in and spins half a turn.
    ringScale.value = withSpring(1, { damping: 11, stiffness: 140 });
    ringTurn.value = withTiming(180, { duration: 700, easing: Easing.out(Easing.cubic) });
    // 0.6 s: the ring becomes the shell; Nunio takes its place and pops out.
    ringOpacity.value = withDelay(620, withTiming(0, { duration: 160 }));
    const t1 = setTimeout(() => setShowNunio(true), 600);
    // 1.1 s: the wordmark.
    word.value = withDelay(1100, withTiming(1, { duration: 300 }));
    // 1.9 s: fade into the app.
    fade.value = withDelay(1750, withSequence(withTiming(1, { duration: 1 }), withTiming(0, { duration: 260 }, (ok) => ok && runOnJS(finish)())));
    return () => clearTimeout(t1);
  }, [reduce, onDone, ringScale, ringTurn, ringOpacity, word, fade]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: ringOpacity.value,
    transform: [{ scale: ringScale.value }, { rotate: `${ringTurn.value}deg` }],
  }));
  const wordStyle = useAnimatedStyle(() => ({ opacity: word.value, transform: [{ translateY: (1 - word.value) * 10 }] }));
  const sceneStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.scene, sceneStyle]} pointerEvents="none">
      <View style={styles.stage}>
        <Animated.View style={[styles.ring, ringStyle]}>
          <SvgXml xml={ring} width={RING} height={RING} />
        </Animated.View>
        {showNunio ? <Nunio pose="hello" width={220} popIn={!reduce} delay={60} /> : null}
      </View>
      <Animated.View style={wordStyle}>
        <Text style={styles.word} maxFontSizeMultiplier={1.2}>
          nunio
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scene: { backgroundColor: brand.night, alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  stage: { width: 240, height: 180, alignItems: 'center', justifyContent: 'flex-end' },
  ring: { position: 'absolute', top: 15, left: 45 },
  word: { fontFamily: displayFamily(700, true), fontSize: 44, color: brand.sand, letterSpacing: -0.5, marginTop: 8 },
});
