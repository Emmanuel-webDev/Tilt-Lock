import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'TiltLock',
  slug: 'tiltlock',
  version: '1.0.0',
  scheme: 'tiltlock',
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  backgroundColor: '#101A2B',
  android: {
    package: 'app.tiltlock',
    versionCode: 1,
    // Permissions for the TiltGuard native module are declared in its own AndroidManifest.
  },
  plugins: [],
  extra: {
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? '',
  },
};

export default config;
