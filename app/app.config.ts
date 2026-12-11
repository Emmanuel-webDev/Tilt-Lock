import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'TiltLock',
  slug: 'tiltlock',
  owner: 'nze_21',
  version: '1.0.0',
  scheme: 'tiltlock',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  userInterfaceStyle: 'light',
  backgroundColor: '#F5F4F0',
  android: {
    package: 'app.tiltlock',
    predictiveBackGestureEnabled: false,
    adaptiveIcon: {
      backgroundColor: '#0D0F14',
      foregroundImage: './assets/images/android-icon-foreground.png',
    },
    // Permissions for the TiltGuard native module (including SYSTEM_ALERT_WINDOW
    // and PACKAGE_USAGE_STATS) are declared in modules/tilt-guard/android/src/main/AndroidManifest.xml.
  },
  plugins: [
    [
      'expo-dev-client',
      {
        showMenuAtLaunch: false,
        skipOnboarding: true,
      },
    ],
    'expo-font',
    [
      'expo-splash-screen',
      {
        image: './assets/images/splash-icon.png',
        imageWidth: 180,
        resizeMode: 'contain',
        backgroundColor: '#0D0F14',
        dark: {
          backgroundColor: '#0D0F14',
        },
      },
    ],
    'expo-status-bar',
    'expo-web-browser',
    './plugins/withCompactAndroidBuild',
  ],
  extra: {
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? '',
    eas: {
      projectId: '88fecebf-87b1-472c-8782-dabc9e58cb4c',
    },
  },
};

export default config;
