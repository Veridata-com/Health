/**
 * Entry: people who have not given consent go through onboarding first.
 * People who finished the quiz land on Today, or on their results on the web.
 */
import { Redirect } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { visibleQuestions } from '@/quiz/definition';
import { useQuiz } from '@/quiz/store';
import { hasValidConsent } from '@/storage/consent';
import { TRACKING } from '@/features';
import { colors } from '@/theme';

export default function Entry() {
  const { answers, loaded } = useQuiz();
  const [ready, setReady] = useState<boolean | null>(null);
  useEffect(() => {
    hasValidConsent().then((ok) => {
      setReady(ok);
      SplashScreen.hideAsync();
    });
  }, []);
  if (ready === null || !loaded) return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;
  if (!ready) return <Redirect href="/onboarding" />;
  const finished = visibleQuestions(answers).every((q) => answers[q.id] !== undefined);
  return <Redirect href={finished ? (TRACKING ? '/home' : '/results') : '/quiz'} />;
}
