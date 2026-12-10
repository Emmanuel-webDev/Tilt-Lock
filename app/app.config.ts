import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'TiltLock',
  slug: 'tiltlock',
  owner: 'nze_21',
  version: '1.0.0',
  scheme: 'tiltlock',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: '#101A2B',
  android: {
    package: 'app.tiltlock',
    versionCode: 1,
    predictiveBackGestureEnabled: false,
    adaptiveIcon: {
      backgroundColor: '#101A2B',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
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
        imageWidth: 200,
        resizeMode: 'contain',
        backgroundColor: '#101A2B',
        dark: {
          backgroundColor: '#101A2B',
        },
      },
    ],
    'expo-status-bar',
    'expo-web-browser',
  ],
  extra: {
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? '',
    eas: {
      projectId: '88fecebf-87b1-472c-8782-dabc9e58cb4c',
    },
  },
};

export default config;
