import { Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black, useFonts } from '@expo-google-fonts/nunito';
import { DefaultTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { LanguageProvider } from '@/i18n/LanguageProvider';
import { QuizProvider } from '@/quiz/store';
import { TrackingProvider } from '@/tracking/TrackingProvider';
import { useSkiaReady } from '@/skia/ready';
import { UnitsProvider } from '@/units/UnitsProvider';
import { colors } from '@/theme';
import { DevMenu } from '@/dev/DevMenu';
import { RewardFlightProvider } from '@/components/RewardFlight';

SplashScreen.preventAutoHideAsync();

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: colors.base, card: colors.surface1, text: colors.text, border: colors.hairline },
};

export default function RootLayout() {
  const skiaReady = useSkiaReady();
  const [fontsLoaded, fontError] = useFonts({ Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black });
  // A font that fails to load falls back to the system font rather than holding the app on the splash screen.
  if (!skiaReady || (!fontsLoaded && !fontError)) return null;
  return (
    <ThemeProvider value={theme}>
      <LanguageProvider>
        {(language) => (
          <UnitsProvider>
          <QuizProvider>
          <TrackingProvider>
            <RewardFlightProvider>
            <StatusBar style="dark" />
            {/* Keyed by language so every screen redraws in the new language. */}
            <Stack key={language} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.base }, animation: 'fade' }}>
              <Stack.Screen name="sources" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
              <Stack.Screen name="checkin" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', gestureEnabled: false }} />
              <Stack.Screen name="recap" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
              <Stack.Screen name="paywall" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
              <Stack.Screen name="plus-welcome" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
              <Stack.Screen name="drops" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            </Stack>
            {__DEV__ ? <DevMenu /> : null}
            </RewardFlightProvider>
          </TrackingProvider>
          </QuizProvider>
          </UnitsProvider>
        )}
      </LanguageProvider>
    </ThemeProvider>
  );
}
