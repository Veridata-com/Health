/**
 * Right under the first result: a gold card that pulses until the first day
 * is logged. Logging it earns points and opens the causes breakdown, so the
 * first check-in feels like the key to the next thing the person wants.
 */
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { t } from '@/i18n';
import { XP } from '@/retention/engine';
import { brand, jobs, radius, space, withAlpha } from '@/theme';
import { GameIcon } from './GameIcon';
import { Label } from './ui';

const GOLD = jobs.points;

/** The check-in that unlocks the causes and then opens them. */
export const UNLOCK_CAUSES_HREF = { pathname: '/checkin', params: { then: 'causes' } } as Href;

/** The screen that says why the causes wait for the first check-in, for links that do not say so themselves. */
export const CAUSES_INTRO_HREF = '/causes-intro' as Href;

export function UnlockCausesCard() {
  const reduce = useReducedMotion();
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    pulse.value = withRepeat(withSequence(withTiming(1, { duration: 850, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 850, easing: Easing.inOut(Easing.quad) })), -1);
  }, [pulse, reduce]);
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pulse.value * 0.025 }] }));
  const ringStyle = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - pulse.value), transform: [{ scale: 1 + pulse.value * 0.06 }] }));

  return (
    <View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.ring, ringStyle]} />
      <Animated.View style={cardStyle}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('results.unlockCauses.title').replace(/\*/g, '')}. ${t('results.unlockCauses.body')}`}
          onPress={() => router.push(UNLOCK_CAUSES_HREF)}
          style={({ pressed }) => [styles.card, pressed && { transform: [{ translateY: 3 }] }]}
        >
          <View style={styles.icon}>
            <GameIcon name="chest" size={44} />
          </View>
          <View style={{ flex: 1, gap: space(0.5) }}>
            <Label variant="headline" color={GOLD.on} accent={GOLD.on}>
              {t('results.unlockCauses.title')}
            </Label>
            <Label variant="caption" color={GOLD.on}>
              {t('results.unlockCauses.body')}
            </Label>
            <View style={styles.reward}>
              <GameIcon name="bolt" size={16} />
              <Label variant="micro" color={GOLD.text} style={{ fontWeight: '900' }}>
                {t('results.unlockCauses.reward', { xp: XP.checkIn })}
              </Label>
            </View>
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { borderRadius: radius.card + 6, margin: -6, borderWidth: 4, borderColor: GOLD.fill },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    padding: space(2.5),
    borderRadius: radius.card,
    backgroundColor: GOLD.fill,
    borderBottomWidth: 5,
    borderBottomColor: GOLD.lip,
  },
  icon: { width: 64, height: 64, borderRadius: radius.inner, backgroundColor: withAlpha(brand.warmWhite, 0.35), alignItems: 'center', justifyContent: 'center' },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: brand.warmWhite, borderRadius: radius.pill, paddingHorizontal: space(1), paddingVertical: 2 },
});
