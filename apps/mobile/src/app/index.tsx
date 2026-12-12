/**
 * Entry: people who have not given consent go through onboarding first.
 */
import { Redirect } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { hasValidConsent } from '@/storage/consent';
import { colors } from '@/theme';

export default function Entry() {
  const [ready, setReady] = useState<boolean | null>(null);
  useEffect(() => {
    hasValidConsent().then((ok) => {
      setReady(ok);
      SplashScreen.hideAsync();
    });
  }, []);
  if (ready === null) return <View style={{ flex: 1, backgroundColor: colors.base }} />;
  return <Redirect href={ready ? '/quiz' : '/onboarding'} />;
}
