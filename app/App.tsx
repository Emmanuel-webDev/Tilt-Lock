import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from './src/navigation/RootNavigator';
import { syncGuard } from './src/state/guardSync';
import { useStore } from './src/state/store';
import { View } from 'react-native';
import { color } from './src/theme/tokens';

export default function App() {
  const hydrated = useStore((s) => s.hydrated);

  // Keep the native guard in step with limits, watched apps, lockouts and overrides.
  useEffect(() => {
    if (!hydrated) return;
    syncGuard();
    return useStore.subscribe((s, p) => {
      if (s.limits !== p.limits || s.watched !== p.watched || s.lockoutUntil !== p.lockoutUntil
        || s.overrideUntil !== p.overrideUntil || s.onboarded !== p.onboarded || s.demoTripped !== p.demoTripped
        || s.sampleData !== p.sampleData || s.wallet !== p.wallet) syncGuard();
    });
  }, [hydrated]);

  if (!hydrated) return <View style={{ flex: 1, backgroundColor: color.bg }} />;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <RootNavigator />
    </SafeAreaProvider>
  );
}
