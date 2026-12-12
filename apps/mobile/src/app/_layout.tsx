import { DarkTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { QuizProvider } from '@/quiz/store';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync();

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.base, card: colors.surface1, text: colors.text, border: colors.hairline },
};

export default function RootLayout() {
  return (
    <ThemeProvider value={theme}>
      <QuizProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.base }, animation: 'fade' }}>
          <Stack.Screen name="sources" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        </Stack>
      </QuizProvider>
    </ThemeProvider>
  );
}
