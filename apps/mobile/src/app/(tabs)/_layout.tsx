/**
 * The app after the quiz: Today, Estimate, Improve, Causes and Progress.
 * The web version shows only the free results pages.
 */
import { Tabs } from 'expo-router/js-tabs';
import { CelebrationHost } from '@/components/CelebrationHost';
import { TabBar } from '@/components/TabBar';
import { TRACKING } from '@/features';
import { colors } from '@/theme';

export default function TabsLayout() {
  return (
    <>
      <Tabs
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.base }, animation: 'shift' }}
      >
        <Tabs.Screen name="home" options={{ href: TRACKING ? undefined : null }} />
        <Tabs.Screen name="results" />
        <Tabs.Screen name="improve" />
        <Tabs.Screen name="causes" />
        <Tabs.Screen name="progress" options={{ href: TRACKING ? undefined : null }} />
      </Tabs>
      {TRACKING ? <CelebrationHost /> : null}
    </>
  );
}
