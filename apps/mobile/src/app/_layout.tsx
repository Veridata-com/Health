import { Fraunces_600SemiBold, Fraunces_600SemiBold_Italic, Fraunces_700Bold, Fraunces_700Bold_Italic, Fraunces_900Black, Fraunces_900Black_Italic } from '@expo-google-fonts/fraunces';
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
import { BrandSplash } from '@/components/BrandSplash';
import { CareProvider } from '@/care/CareProvider';
import { RescueHost } from '@/components/care/RescueHost';
import { useCallback, useState } from 'react';

SplashScreen.preventAutoHideAsync();

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: colors.canvas, card: colors.surface1, text: colors.text, border: colors.hairline },
};

export default function RootLayout() {
  const skiaReady = useSkiaReady();
  const [splash, setSplash] = useState(true);
  const endSplash = useCallback(() => setSplash(false), []);
  const [fontsLoaded, fontError] = useFonts({
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    Fraunces_900Black,
    Fraunces_600SemiBold_Italic,
    Fraunces_700Bold_Italic,
    Fraunces_900Black_Italic,
  });
  // A font that fails to load falls back to the system font rather than holding the app on the splash screen.
  if (!skiaReady || (!fontsLoaded && !fontError)) return null;
  return (
    <ThemeProvider value={theme}>
      <LanguageProvider>
        {(language) => (
          <UnitsProvider>
          <QuizProvider>
          <TrackingProvider>
            <CareProvider>
            <RewardFlightProvider>
            <StatusBar style={splash ? 'light' : 'dark'} />
            {/* Keyed by language so every screen redraws in the new language. */}
            <Stack key={language} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas }, animation: 'fade' }}>
              <Stack.Screen name="sources" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
              <Stack.Screen name="checkin" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', gestureEnabled: false }} />
              <Stack.Screen name="recap" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
              <Stack.Screen name="paywall" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
              <Stack.Screen name="plus-welcome" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
              <Stack.Screen name="drops" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            </Stack>
            <RescueHost blocked={splash} />
            {splash ? <BrandSplash onDone={endSplash} /> : null}
            {__DEV__ ? <DevMenu /> : null}
            </RewardFlightProvider>
            </CareProvider>
          </TrackingProvider>
          </QuizProvider>
          </UnitsProvider>
        )}
      </LanguageProvider>
    </ThemeProvider>
  );
}
