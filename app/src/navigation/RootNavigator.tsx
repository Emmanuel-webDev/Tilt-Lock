import React from 'react';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import type { LinkingOptions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Svg, { Path, Rect } from 'react-native-svg';
import Connect from '../screens/Connect';
import Dashboard from '../screens/Dashboard';
import Guard from '../screens/Guard';
import Limits from '../screens/Limits';
import Overlay from '../screens/Overlay';
import Park from '../screens/Park';
import Permissions from '../screens/Permissions';
import Settings from '../screens/Settings';
import Trades from '../screens/Trades';
import WatchedApps from '../screens/WatchedApps';
import { useStore } from '../state/store';
import { color, font } from '../theme/tokens';
import type { MainTabParamList, RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['tiltlock://'],
  config: {
    screens: {
      MainTabs: {
        screens: {
          Home: 'home',
          Trades: 'trades',
          Guard: 'guard',
          Settings: 'settings',
        },
      },
      Park: 'park',
      Overlay: 'overlay',
    },
  },
};

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: color.bg,
    card: color.surface,
    text: color.text,
    primary: color.glow,
    border: color.line,
  },
};

function TabIcon({ name, stroke }: { name: keyof MainTabParamList; stroke: string }) {
  switch (name) {
    case 'Home':
      return (
        <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 10.5L12 4L20 10.5V19.5C20 20.05 19.55 20.5 19 20.5H5C4.45 20.5 4 20.05 4 19.5V10.5Z"
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <Path d="M9.5 20.5V14.5H14.5V20.5" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </Svg>
      );
    case 'Trades':
      return (
        <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 17L9.5 11.5L13.5 15.5L20 8"
            stroke={stroke}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path d="M15.5 8H20V12.5" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
    case 'Guard':
      return (
        <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 3L5 6V11.5C5 16.2 8 20 12 21.5C16 20 19 16.2 19 11.5V6L12 3Z"
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'Settings':
      return (
        <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
          <Path d="M4 7H14M18 7H20M4 17H8M12 17H20" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          <Rect x="14" y="4.5" width="4" height="5" rx="2" stroke={stroke} strokeWidth="2" />
          <Rect x="8" y="14.5" width="4" height="5" rx="2" stroke={stroke} strokeWidth="2" />
        </Svg>
      );
  }
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: color.moon,
        tabBarInactiveTintColor: color.muted,
        tabBarStyle: {
          backgroundColor: color.surface,
          borderTopColor: color.line,
          borderTopWidth: 1,
          minHeight: 64,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: {
          fontFamily: font.semibold,
          fontSize: 12,
        },
        tabBarItemStyle: {
          minHeight: 48,
        },
        tabBarIcon: ({ color: tint }) => <TabIcon name={route.name} stroke={tint} />,
      })}
    >
      <Tab.Screen name="Home" component={Dashboard} options={{ tabBarAccessibilityLabel: 'Home tab' }} />
      <Tab.Screen name="Trades" component={Trades} options={{ tabBarAccessibilityLabel: 'Trades tab' }} />
      <Tab.Screen name="Guard" component={Guard} options={{ tabBarAccessibilityLabel: 'Guard tab, apps and limits' }} />
      <Tab.Screen name="Settings" component={Settings} options={{ tabBarAccessibilityLabel: 'Settings tab' }} />
    </Tab.Navigator>
  );
}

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
            {onboarded ? <Stack.Screen name="MainTabs" component={MainTabs} /> : null}
            <Stack.Screen name="Permissions" component={Permissions} />
            <Stack.Screen name="WatchedApps" component={WatchedApps} />
            <Stack.Screen name="Limits" component={Limits} />
            {!onboarded ? <Stack.Screen name="MainTabs" component={MainTabs} /> : null}
            <Stack.Screen
              name="Park"
              component={Park}
              options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
            />
            <Stack.Screen
              name="Overlay"
              component={Overlay}
              options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
