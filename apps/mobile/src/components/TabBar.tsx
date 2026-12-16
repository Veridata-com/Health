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
import { Icon } from '@/components/icons';
import type { IconName } from '@/components/icons';
import { MAX_CONTENT, TAB_BAR_HEIGHT } from '@/components/ui';
import { TRACKING } from '@/features';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { chapterColors, colors, springs, withAlpha } from '@/theme';
import type { ChapterId } from '@/theme';

export const TABS: Record<string, { icon: IconName; chapter: ChapterId }> = {
  home: { icon: 'today', chapter: 'you' },
  results: { icon: 'estimate', chapter: 'sleep' },
  improve: { icon: 'improve', chapter: 'movement' },
  causes: { icon: 'causes', chapter: 'safety' },
  progress: { icon: 'progress', chapter: 'mind' },
};

/** Tabs that exist only where tracking does. */
const TRACKING_ONLY = ['home', 'progress'];

export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((r) => TABS[r.name] && (TRACKING || !TRACKING_ONLY.includes(r.name)));
  const active = routes.findIndex((r) => r.key === state.routes[state.index]?.key);

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]}>
      <View style={styles.row}>
        {routes.map((route, i) => {
          const tab = TABS[route.name] as (typeof TABS)[string];
          const focused = i === active;
          const label = t(`tabs.${route.name}` as StringKey);
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) {
                  Haptics.selectionAsync();
                  navigateToTab(route.key);
                }
              }}
              style={styles.item}
            >
              <TabSlot focused={focused} color={chapterColors[tab.chapter]}>
                <Icon name={tab.icon} color={focused ? chapterColors[tab.chapter] : colors.textTertiary} size={28} stroke={2.6} />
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
    backgroundColor: colors.base,
    borderTopWidth: 2,
    borderTopColor: colors.hairline,
  },
  row: { height: TAB_BAR_HEIGHT, flexDirection: 'row', width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center', paddingHorizontal: 8 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  slot: { width: 56, height: 46, alignItems: 'center', justifyContent: 'center' },
  slotFill: { borderRadius: 12, borderWidth: 2 },
});
