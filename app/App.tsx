import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Fraunces_600SemiBold, Fraunces_700Bold } from '@expo-google-fonts/fraunces';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from '@expo-google-fonts/manrope';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from './src/navigation/RootNavigator';
import { syncGuard } from './src/state/guardSync';
import { useStore } from './src/state/store';
import { color } from './src/theme/tokens';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const hydrated = useStore((s) => s.hydrated);
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });
  const [fontTimedOut, setFontTimedOut] = useState(false);

  // Never block launch on font loading: fall back to system fonts after 2.5s.
  useEffect(() => {
    if (fontsLoaded || fontError) return;
    const id = setTimeout(() => setFontTimedOut(true), 2500);
    return () => clearTimeout(id);
  }, [fontsLoaded, fontError]);

  const fontsReady = fontsLoaded || !!fontError || fontTimedOut;

  useEffect(() => {
    if (hydrated && fontsReady) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [hydrated, fontsReady]);

  // Keep the native guard in step with limits, watched apps, lockouts and overrides.
  useEffect(() => {
    if (!hydrated) return;
    syncGuard();
    return useStore.subscribe((s, p) => {
      if (
        s.limits !== p.limits ||
        s.watched !== p.watched ||
        s.lockoutUntil !== p.lockoutUntil ||
        s.overrideUntil !== p.overrideUntil ||
        s.onboarded !== p.onboarded ||
        s.demoTripped !== p.demoTripped ||
        s.sampleData !== p.sampleData ||
        s.wallet !== p.wallet
      ) {
        syncGuard();
      }
    });
  }, [hydrated]);

  if (!hydrated || !fontsReady) {
    return <View style={{ flex: 1, backgroundColor: color.bg }} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <RootNavigator />
    </SafeAreaProvider>
  );
}
