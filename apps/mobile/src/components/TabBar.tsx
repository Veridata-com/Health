/**
 * The tab bar: a flat strip across the bottom edge with a hairline on top.
 * A short line in the active tab's color slides along that hairline to the
 * tab you pick, with the move spring.
 */
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icons';
import type { IconName } from '@/components/icons';
import { Label, MAX_CONTENT, TAB_BAR_HEIGHT } from '@/components/ui';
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

/** Width of the sliding line, as a share of one tab's width. */
const LINE_SHARE = 0.5;

export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((r) => TABS[r.name] && (TRACKING || !TRACKING_ONLY.includes(r.name)));
  const active = routes.findIndex((r) => r.key === state.routes[state.index]?.key);
  const [width, setWidth] = useState(0);
  const slot = routes.length ? width / routes.length : 0;
  const lineWidth = slot * LINE_SHARE;
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withSpring(Math.max(0, active) * slot + (slot - lineWidth) / 2, springs.move);
  }, [active, slot, lineWidth, x]);
  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const activeChapter = TABS[routes[active]?.name ?? 'home']?.chapter ?? 'you';

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]}>
      <View style={styles.row} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {slot > 0 && active >= 0 ? (
          <Animated.View style={[styles.line, { width: lineWidth, backgroundColor: chapterColors[activeChapter] }, indicator]} />
        ) : null}
        {routes.map((route, i) => {
          const tab = TABS[route.name] as (typeof TABS)[string];
          const focused = i === active;
          const label = t(`tabs.${route.name}` as StringKey);
          const color = focused ? colors.text : colors.textTertiary;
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
              <Icon name={tab.icon} color={focused ? chapterColors[tab.chapter] : colors.textTertiary} size={22} />
              <Label variant="micro" color={color} style={styles.label}>
                {label.toUpperCase()}
              </Label>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: withAlpha(colors.base, 0.96),
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  line: { position: 'absolute', top: -1, left: 0, height: 2 },
  row: { height: TAB_BAR_HEIGHT, flexDirection: 'row', width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center' },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  label: { letterSpacing: 1.1, fontWeight: '600' },
});
