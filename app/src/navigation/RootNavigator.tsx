import React from 'react';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import type { LinkingOptions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Connect from '../screens/Connect';
import Dashboard from '../screens/Dashboard';
import Limits from '../screens/Limits';
import Overlay from '../screens/Overlay';
import Park from '../screens/Park';
import Permissions from '../screens/Permissions';
import Settings from '../screens/Settings';
import Trades from '../screens/Trades';
import WatchedApps from '../screens/WatchedApps';
import { useStore } from '../state/store';
import { color } from '../theme/tokens';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

// The guard service opens tiltlock://overlay on top of a watched trading app.
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['tiltlock://'],
  config: { screens: { Overlay: 'overlay' } },
};

const theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: color.bg,
    card: color.surface,
    text: color.text,
    primary: color.accent,
    border: color.line,
  },
};

export function RootNavigator() {
  const signedIn = useStore((s) => s.demoMode || !!s.wallet);
  const onboarded = useStore((s) => s.onboarded);

  return (
    <NavigationContainer linking={linking} theme={theme}>
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }}>
        {!signedIn ? (
          <Stack.Screen name="Connect" component={Connect} />
        ) : (
          <>
            {onboarded ? <Stack.Screen name="Dashboard" component={Dashboard} /> : null}
            <Stack.Screen name="Permissions" component={Permissions} />
            <Stack.Screen name="WatchedApps" component={WatchedApps} />
            <Stack.Screen name="Limits" component={Limits} />
            {!onboarded ? <Stack.Screen name="Dashboard" component={Dashboard} /> : null}
            <Stack.Screen name="Trades" component={Trades} />
            <Stack.Screen name="Settings" component={Settings} />
            <Stack.Screen name="Park" component={Park} options={{ presentation: 'modal' }} />
            <Stack.Screen name="Overlay" component={Overlay} options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
