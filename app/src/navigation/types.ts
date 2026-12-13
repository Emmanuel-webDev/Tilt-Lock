import type { NavigatorScreenParams } from '@react-navigation/native';

export type MainTabParamList = {
  Home: undefined;
  Trades: undefined;
  Guard: { section?: 'limits' | 'apps' } | undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  Connect: undefined;
  Permissions: undefined;
  WatchedApps: { onboarding?: boolean } | undefined;
  Limits: { onboarding?: boolean } | undefined;
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  Park: undefined;
  Overlay: { src?: string } | undefined;
};
