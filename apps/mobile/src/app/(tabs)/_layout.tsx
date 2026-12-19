/**
 * The app after the quiz: Path, Quests, League and You, one screen per
 * entry in TABS. The web version shows only the free results.
 */
import { Tabs } from 'expo-router/js-tabs';
import { CelebrationHost } from '@/components/CelebrationHost';
import { LockSheetProvider } from '@/components/journey';
import { TabBar, TABS } from '@/components/TabBar';
import { TRACKING } from '@/features';
import { colors } from '@/theme';

export default function TabsLayout() {
  return (
    <LockSheetProvider>
      <Tabs
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.canvas }, animation: 'shift' }}
      >
        {Object.entries(TABS).map(([name, tab]) => (
          <Tabs.Screen key={name} name={name} options={{ href: TRACKING || !tab.trackingOnly ? undefined : null }} />
        ))}
      </Tabs>
      {TRACKING ? <CelebrationHost /> : null}
    </LockSheetProvider>
  );
}
