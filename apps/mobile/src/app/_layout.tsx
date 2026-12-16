import { DarkTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { LanguageProvider } from '@/i18n/LanguageProvider';
import { QuizProvider } from '@/quiz/store';
import { TrackingProvider } from '@/tracking/TrackingProvider';
import { useSkiaReady } from '@/skia/ready';
import { UnitsProvider } from '@/units/UnitsProvider';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync();

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.base, card: colors.surface1, text: colors.text, border: colors.hairline },
};

export default function RootLayout() {
  const skiaReady = useSkiaReady();
  if (!skiaReady) return null;
  return (
    <ThemeProvider value={theme}>
      <LanguageProvider>
        {(language) => (
          <UnitsProvider>
          <QuizProvider>
          <TrackingProvider>
            <StatusBar style="light" />
            {/* Keyed by language so every screen redraws in the new language. */}
            <Stack key={language} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.base }, animation: 'fade' }}>
              <Stack.Screen name="sources" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
              <Stack.Screen name="checkin" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', gestureEnabled: false }} />
              <Stack.Screen name="recap" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
            </Stack>
          </TrackingProvider>
          </QuizProvider>
          </UnitsProvider>
        )}
      </LanguageProvider>
    </ThemeProvider>
  );
}
