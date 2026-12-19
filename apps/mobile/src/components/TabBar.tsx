/**
 * The tab bar: icons only on a white strip with a light top border, as in
 * a game. The active tab sits in a rounded square tinted in its color, which
 * pops in with the move spring.
 */
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GameIcon } from '@/components/GameIcon';
import { AvatarView } from '@/avatar/AvatarView';
import { useAvatar } from '@/avatar/useAvatar';
import { Icon } from '@/components/icons';
import type { IconName } from '@/components/icons';
import { useLockSheet } from '@/components/journey';
import { MAX_CONTENT, TAB_BAR_HEIGHT } from '@/components/ui';
import { TRACKING } from '@/features';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { unlockDay } from '@/journey/engine';
import type { FeatureId } from '@/journey/engine';
import { useJourney } from '@/journey/useJourney';
import { chapterColors, colors, jobs, springs, withAlpha } from '@/theme';
import type { ChapterId } from '@/theme';

export interface TabDef {
  icon: IconName;
  chapter: ChapterId;
  /** Shown only where tracking exists (not on the web results). */
  trackingOnly?: boolean;
  /** A tab that opens on a later day of the first week. */
  feature?: FeatureId;
  /** A job color instead of the chapter's, for the Plus tab. */
  color?: string;
}

/** The tabs in order; the layout makes one screen per entry, so a new tab is one line here and its route file. */
export const TABS: Record<string, TabDef> = {
  home: { icon: 'path', chapter: 'you', trackingOnly: true },
  quests: { icon: 'quests', chapter: 'substances', trackingOnly: true },
  league: { icon: 'league', chapter: 'safety', trackingOnly: true, feature: 'league' },
  results: { icon: 'you', chapter: 'sleep' },
  plus: { icon: 'star', chapter: 'you', trackingOnly: true, color: jobs.plus.fill },
};

export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const journey = useJourney();
  const showLock = useLockSheet();
  const avatar = useAvatar();
  const routes = state.routes.filter((r) => TABS[r.name] && (TRACKING || !TABS[r.name]?.trackingOnly));
  const active = routes.findIndex((r) => r.key === state.routes[state.index]?.key);

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]}>
      <View style={styles.row}>
        {routes.map((route, i) => {
          const tab = TABS[route.name] as (typeof TABS)[string];
          const focused = i === active;
          const label = t(`tabs.${route.name}` as StringKey);
          const locked = tab.feature && !journey.unlocked(tab.feature) ? tab.feature : null;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={locked ? `${label}. ${t('path.lock.opensOn', { day: unlockDay(locked) })}` : label}
              onPress={() => {
                if (locked) {
                  Haptics.selectionAsync();
                  showLock({ feature: locked, day: unlockDay(locked) });
                  return;
                }
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) {
                  Haptics.selectionAsync();
                  navigateToTab(route.key);
                }
              }}
              style={styles.item}
            >
              <TabSlot focused={focused} color={tab.color ?? chapterColors[tab.chapter]}>
                {route.name === 'results' && avatar ? (
                  <AvatarView avatar={avatar} size={30} />
                ) : (
                  <Icon name={tab.icon} color={focused ? (tab.color ?? chapterColors[tab.chapter]) : colors.textTertiary} size={28} stroke={2.6} />
                )}
                {locked ? (
                  <View style={styles.lock}>
                    <GameIcon name="lock" size={16} />
                  </View>
                ) : null}
              </TabSlot>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** The rounded square behind the active tab's icon. */
function TabSlot({ focused, color, children }: { focused: boolean; color: string; children: React.ReactNode }) {
  const pop = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    pop.value = withSpring(focused ? 1 : 0, springs.move);
  }, [focused, pop]);
  const style = useAnimatedStyle(() => ({ opacity: pop.value, transform: [{ scale: 0.8 + 0.2 * pop.value }] }));
  return (
    <View style={styles.slot}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.slotFill, { backgroundColor: withAlpha(color, 0.1), borderColor: withAlpha(color, 0.45) }, style]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.canvas,
    borderTopWidth: 2,
    borderTopColor: colors.hairline,
  },
  row: { height: TAB_BAR_HEIGHT, flexDirection: 'row', width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center', paddingHorizontal: 8 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  slot: { width: 56, height: 46, alignItems: 'center', justifyContent: 'center' },
  slotFill: { borderRadius: 12, borderWidth: 2 },
  lock: { position: 'absolute', right: 6, bottom: 4 },
});
