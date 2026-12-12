/**
 * The floating tab bar. The active tab sits on a gradient pill in its own
 * color, which slides to the next tab with the move spring.
 */
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icons';
import type { IconName } from '@/components/icons';
import { Label, TAB_BAR_HEIGHT } from '@/components/ui';
import { TRACKING } from '@/features';
import { t } from '@/i18n';
import type { StringKey } from '@/i18n';
import { chapterGradient, colors, radius, space, springs, withAlpha } from '@/theme';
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
  const [width, setWidth] = useState(0);
  const slot = routes.length ? width / routes.length : 0;
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withSpring(Math.max(0, active) * slot, springs.move);
  }, [active, slot, x]);
  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const activeChapter = TABS[routes[active]?.name ?? 'home']?.chapter ?? 'you';

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, space(1.5)) }]}>
      <View style={styles.bar} onLayout={(e) => setWidth(e.nativeEvent.layout.width - space(1))}>
        {slot > 0 && active >= 0 ? (
          <Animated.View style={[styles.indicator, { width: slot }, indicator]}>
            <LinearGradient
              colors={chapterGradient(activeChapter)}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[StyleSheet.absoluteFill, { borderRadius: radius.pill, opacity: 0.22 }]}
            />
          </Animated.View>
        ) : null}
        {routes.map((route, i) => {
          const tab = TABS[route.name] as (typeof TABS)[string];
          const focused = i === active;
          const label = t(`tabs.${route.name}` as StringKey);
          const color = focused ? (chapterGradient(tab.chapter)[0] as string) : colors.textTertiary;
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
              <Icon name={tab.icon} color={color} size={22} />
              <Label variant="micro" color={focused ? colors.text : colors.textTertiary}>
                {label}
              </Label>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space(2) },
  bar: {
    height: TAB_BAR_HEIGHT,
    flexDirection: 'row',
    padding: space(0.5),
    borderRadius: radius.pill,
    backgroundColor: withAlpha(colors.surface1, 0.97),
    borderWidth: 1,
    borderColor: withAlpha(colors.hairline, 0.9),
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  indicator: { position: 'absolute', top: space(0.5), bottom: space(0.5), left: space(0.5), borderRadius: radius.pill },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
});
