/**
 * Locks for the first week: a grey badge on what opens later, a sheet that
 * says when it opens and how to get there, the stand-in for a locked screen
 * and the moment a padlock breaks open. A lock never leads to a paywall:
 * the only way forward it offers is the next check-in.
 */
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { GameIcon } from '@/components/GameIcon';
import type { GameIconName } from '@/components/GameIcon';
import { Button, Card, Label, Screen } from '@/components/ui';
import { num, t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { unlockDay } from '@/journey/engine';
import type { FeatureId } from '@/journey/engine';
import { useJourney } from '@/journey/useJourney';
import { colors, jobs, radius, space, springs, withAlpha } from '@/theme';

/** Where each feature lives, the icon for its moment, and whether it is a tab. */
const FEATURES: Record<FeatureId, { href: string; icon: GameIconName; tab?: boolean }> = {
  result: { href: '/results', icon: 'star', tab: true },
  path: { href: '/home', icon: 'star', tab: true },
  quests: { href: '/quests', icon: 'check', tab: true },
  streak: { href: '/quests', icon: 'flame', tab: true },
  points: { href: '/quests', icon: 'bolt', tab: true },
  causes: { href: '/causes', icon: 'hourglass' },
  trends: { href: '/progress', icon: 'star' },
  whatIf: { href: '/what-if', icon: 'drop' },
  league: { href: '/league', icon: 'crown', tab: true },
  breakdown: { href: '/improve', icon: 'bolt' },
  chests: { href: '/quests', icon: 'chest', tab: true },
  share: { href: '/share', icon: 'star' },
  badges: { href: '/milestones', icon: 'crown' },
  recap: { href: '/recap', icon: 'star' },
  rescore: { href: '/results', icon: 'hourglass', tab: true },
};

export function featureName(feature: FeatureId): string {
  return t(`path.feature.${feature}.name` as StringKey);
}

export function featureTeaser(feature: FeatureId): string {
  return t(`path.feature.${feature}.teaser` as StringKey);
}

/** Opens a feature's screen; tabs are switched to rather than stacked. */
export function goToFeature(feature: FeatureId): void {
  const f = FEATURES[feature];
  if (f.tab) router.navigate(f.href as Href);
  else router.push(f.href as Href);
}

/** What a lock stands for: a feature, or a later day of the path. */
export interface LockTarget {
  day: number;
  feature?: FeatureId;
}

const LockSheetContext = createContext<((target: LockTarget) => void) | null>(null);

/** Holds the unlock sheet for the tabs, so any lock on them can open it. */
export function LockSheetProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<LockTarget | null>(null);
  return (
    <LockSheetContext.Provider value={setTarget}>
      {children}
      <UnlockSheet target={target} onClose={() => setTarget(null)} />
    </LockSheetContext.Provider>
  );
}

/** Shows the unlock sheet; outside the tabs it opens the locked screen instead. */
export function useLockSheet(): (target: LockTarget) => void {
  const show = useContext(LockSheetContext);
  return useCallback(
    (target: LockTarget) => {
      if (show) show(target);
      else if (target.feature) goToFeature(target.feature);
    },
    [show],
  );
}

/** Goes to a feature when it is open, or explains when it opens. */
export function useOpenFeature(): (feature: FeatureId, href?: Href) => void {
  const journey = useJourney();
  const show = useLockSheet();
  return useCallback(
    (feature: FeatureId, href?: Href) => {
      if (!journey.unlocked(feature)) show({ feature, day: unlockDay(feature) });
      else if (href) router.push(href);
      else goToFeature(feature);
    },
    [journey, show],
  );
}

/** A grey pill with a padlock and the day something opens. */
export function LockBadge({ day }: { day: number }) {
  return (
    <View style={styles.badge} accessibilityLabel={t('path.lock.opensOn', { day })}>
      <GameIcon name="lock" size={14} />
      <Label variant="micro" color={jobs.locked.on} style={styles.badgeText}>
        {t('path.lock.day', { day }).toLocaleUpperCase()}
      </Label>
    </View>
  );
}

/** A locked feature in place of its card: grey, with what it is and when it opens. */
export function LockedCard({ feature }: { feature: FeatureId }) {
  const show = useLockSheet();
  const day = unlockDay(feature);
  return (
    <Card onPress={() => show({ feature, day })} style={styles.lockedCard} accessibilityLabel={`${featureName(feature)}. ${t('path.lock.opensOn', { day })}`}>
      <View style={styles.row}>
        <View style={styles.lockDisc}>
          <GameIcon name="lock" size={26} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Label variant="headline" color={jobs.locked.text}>
            {featureName(feature)}
          </Label>
          <Label variant="caption" color={colors.textSecondary}>
            {featureTeaser(feature)}
          </Label>
        </View>
        <LockBadge day={day} />
      </View>
    </Card>
  );
}

/** Shows children once the feature is open, and the locked card before that. */
export function Locked({ feature, children }: { feature: FeatureId; children: ReactNode }) {
  const journey = useJourney();
  return journey.unlocked(feature) ? <>{children}</> : <LockedCard feature={feature} />;
}

/** The facts of a lock: what it is, when it opens and how many check-ins that takes. */
function LockFacts({ target }: { target: LockTarget }) {
  const journey = useJourney();
  const toGo = Math.max(0, target.day - journey.day);
  return (
    <View style={styles.facts}>
      <View style={styles.bigDisc}>
        <GameIcon name="lock" size={56} />
      </View>
      <Label variant="title" style={styles.center}>
        {target.feature ? featureName(target.feature) : t('path.lock.day', { day: target.day })}
      </Label>
      <Label variant="body" color={colors.textSecondary} style={styles.center}>
        {target.feature ? featureTeaser(target.feature) : t('path.lock.dayTeaser')}
      </Label>
      <View style={styles.factRow}>
        <LockBadge day={target.day} />
        <Label variant="caption" color={colors.textSecondary}>
          {t('path.lock.opensOn', { day: target.day })}
        </Label>
      </View>
      <Label variant="headline" color={jobs.primary.text} style={styles.center}>
        {toGo === 1 ? t('path.lock.toGoOne') : t('path.lock.toGo', { count: num(toGo) })}
      </Label>
    </View>
  );
}

/** The next step from a lock: check in now, or come back tomorrow when today is done. */
function LockActions({ onClose, closeLabel }: { onClose: () => void; closeLabel: string }) {
  const journey = useJourney();
  return (
    <View style={{ gap: space(1.5) }}>
      {journey.doneToday ? (
        <Button label={t('path.lock.tomorrow')} job="action" onPress={onClose} />
      ) : (
        <Button
          label={t('path.lock.checkInNow')}
          job="action"
          onPress={() => {
            onClose();
            router.push('/checkin' as Href);
          }}
        />
      )}
      {!journey.doneToday ? <Button label={closeLabel} variant="outline" onPress={onClose} /> : null}
    </View>
  );
}

/** The sheet a lock opens. */
export function UnlockSheet({ target, onClose }: { target: LockTarget | null; onClose: () => void }) {
  if (!target) return null;
  return (
    <Modal transparent visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable accessibilityRole="button" accessibilityLabel={t('path.lock.notNow')} style={styles.scrim} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.grabber} />
        <LockFacts target={target} />
        <LockActions onClose={onClose} closeLabel={t('path.lock.notNow')} />
      </View>
    </Modal>
  );
}

/**
 * What a locked route shows instead of its screen, for links straight to it.
 * On a tab the actions sit in the content, clear of the tab bar, and
 * closing goes to the path.
 */
export function LockedScreen({ feature, tabs = false }: { feature: FeatureId; tabs?: boolean }) {
  const back = () => (tabs ? router.navigate('/home' as Href) : router.canGoBack() ? router.back() : router.replace('/home' as Href));
  const actions = <LockActions onClose={back} closeLabel={tabs ? t('path.lock.notNow') : t('common.back')} />;
  return (
    <Screen tabs={tabs} footer={tabs ? undefined : actions}>
      <View style={styles.lockedScreen}>
        <LockFacts target={{ feature, day: unlockDay(feature) }} />
      </View>
      {tabs ? actions : null}
    </Screen>
  );
}

/** A route that opens on a later day: the screen once open, the lock before. */
export function Gate({ feature, tabs = false, children }: { feature: FeatureId; tabs?: boolean; children: ReactNode }) {
  const journey = useJourney();
  if (!journey.loaded) return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;
  return journey.unlocked(feature) ? <>{children}</> : <LockedScreen feature={feature} tabs={tabs} />;
}

/**
 * The moment a feature opens: the padlock shakes and breaks open, the
 * feature's icon pops in, and one button goes straight to it.
 */
export function UnlockCelebration({ feature, onClose }: { feature: FeatureId | null; onClose: () => void }) {
  const reduce = useReducedMotion();
  const lockScale = useSharedValue(1);
  const lockTilt = useSharedValue(0);
  const lockFade = useSharedValue(1);
  const iconScale = useSharedValue(0);

  useEffect(() => {
    if (!feature) return;
    if (reduce) {
      lockFade.value = 0;
      iconScale.value = 1;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }
    lockScale.value = 1;
    lockTilt.value = 0;
    lockFade.value = 1;
    iconScale.value = 0;
    lockTilt.value = withSequence(withTiming(-14, { duration: 90 }), withTiming(14, { duration: 90 }), withTiming(-10, { duration: 90 }), withTiming(24, { duration: 160 }));
    lockScale.value = withDelay(430, withTiming(1.5, { duration: 220 }));
    lockFade.value = withDelay(430, withTiming(0, { duration: 220 }));
    iconScale.value = withDelay(520, withSpring(1, { damping: 7, stiffness: 180 }));
    const crack = setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 430);
    const done = setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success), 620);
    return () => {
      clearTimeout(crack);
      clearTimeout(done);
    };
  }, [feature, reduce, lockScale, lockTilt, lockFade, iconScale]);

  const lockStyle = useAnimatedStyle(() => ({ opacity: lockFade.value, transform: [{ scale: lockScale.value }, { rotate: `${lockTilt.value}deg` }] }));
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: iconScale.value }] }));
  const info = useMemo(() => (feature ? FEATURES[feature] : null), [feature]);
  if (!feature || !info) return null;
  const go = () => {
    onClose();
    goToFeature(feature);
  };
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <LinearGradient colors={[jobs.primary.tint, colors.canvas]} locations={[0, 0.6]} style={StyleSheet.absoluteFill} />
        <View style={styles.moment}>
          <View style={styles.markWrap}>
            <Animated.View style={[styles.mark, iconStyle]}>
              <GameIcon name={info.icon} size={88} />
            </Animated.View>
            <Animated.View style={[styles.mark, styles.markLock, lockStyle]}>
              <GameIcon name="lock" size={96} />
            </Animated.View>
          </View>
          <Animated.View entering={reduce ? FadeIn : FadeInDown.delay(600).springify().damping(springs.move.damping)} style={{ gap: space(1), alignItems: 'center' }}>
            <Label variant="caption" color={jobs.primary.text} style={styles.eyebrow}>
              {t('path.open.eyebrow', { day: unlockDay(feature) }).toLocaleUpperCase()}
            </Label>
            <Label variant="title" style={{ ...styles.center, fontSize: 32, lineHeight: 38 }}>
              {t('path.open.title', { name: featureName(feature) })}
            </Label>
            <Label variant="body" color={colors.textSecondary} style={styles.center}>
              {featureTeaser(feature)}
            </Label>
          </Animated.View>
        </View>
        <View style={styles.footer}>
          <Button label={t('path.open.go')} job="action" onPress={go} />
          <Button label={t('path.open.later')} variant="outline" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  center: { textAlign: 'center' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: jobs.locked.fill, borderRadius: radius.pill, paddingHorizontal: space(1), paddingVertical: 3 },
  badgeText: { fontWeight: '800', letterSpacing: 0.8 },
  lockedCard: { backgroundColor: jobs.locked.tint, borderColor: jobs.locked.fill },
  lockDisc: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: jobs.locked.fill, alignItems: 'center', justifyContent: 'center' },
  facts: { alignItems: 'center', gap: space(1.5) },
  factRow: { flexDirection: 'row', alignItems: 'center', gap: space(1) },
  bigDisc: { width: 104, height: 104, borderRadius: radius.pill, backgroundColor: jobs.locked.fill, borderBottomWidth: 6, borderBottomColor: jobs.locked.lip, alignItems: 'center', justifyContent: 'center' },
  scrim: { flex: 1, backgroundColor: withAlpha(colors.text, 0.4) },
  sheet: { backgroundColor: colors.base, borderTopLeftRadius: radius.hero, borderTopRightRadius: radius.hero, padding: space(3), paddingBottom: space(5), gap: space(3), width: '100%', maxWidth: 640, alignSelf: 'center' },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: radius.pill, backgroundColor: colors.hairline },
  lockedScreen: { flex: 1, justifyContent: 'center', paddingVertical: space(6) },
  overlay: { flex: 1, backgroundColor: colors.canvas, justifyContent: 'space-between' },
  moment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space(4), gap: space(4) },
  markWrap: { width: 160, height: 160, alignItems: 'center', justifyContent: 'center' },
  mark: { position: 'absolute', width: 160, height: 160, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: jobs.primary.tint },
  markLock: { backgroundColor: jobs.locked.fill },
  eyebrow: { fontWeight: '800', letterSpacing: 1.2 },
  footer: { paddingHorizontal: space(3), paddingBottom: space(5), gap: space(1.5), width: '100%', maxWidth: 640, alignSelf: 'center' },
});
