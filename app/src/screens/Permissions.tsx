import React, { useCallback, useEffect, useState } from 'react';
import { AppState, PermissionsAndroid, Platform, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TiltGuard, tiltGuardAvailable } from '../../modules/tilt-guard';
import { BackHeader, Banner, Button, Card, H1, P, Screen, Small, Tag } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useStore } from '../state/store';
import { color } from '../theme/tokens';

interface Status { usage: boolean; overlay: boolean; battery: boolean; notifications: boolean }

async function notificationsGranted(): Promise<boolean> {
  if (Platform.OS !== 'android' || Platform.Version < 33) return true;
  return PermissionsAndroid.check('android.permission.POST_NOTIFICATIONS' as never);
}

export default function Permissions({ navigation }: NativeStackScreenProps<RootStackParamList, 'Permissions'>) {
  const { onboarded, disconnect } = useStore();
  const [st, setSt] = useState<Status>({ usage: false, overlay: false, battery: false, notifications: false });

  const check = useCallback(async () => {
    setSt({
      usage: TiltGuard.hasUsageAccess(),
      overlay: TiltGuard.hasOverlayPermission(),
      battery: TiltGuard.isIgnoringBatteryOptimizations(),
      notifications: await notificationsGranted(),
    });
  }, []);

  useEffect(() => {
    void check();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void check(); });
    return () => sub.remove();
  }, [check]);

  const rows: { key: keyof Status; title: string; why: string; action: () => void }[] = [
    { key: 'usage', title: 'Usage access', why: 'Lets TiltLock see which app is open. This stays on your device.', action: () => TiltGuard.openSettings('usage') },
    { key: 'overlay', title: 'Display over other apps', why: 'Lets TiltLock show your limit warning on top of a trading app.', action: () => TiltGuard.openSettings('overlay') },
    {
      key: 'notifications',
      title: 'Notifications',
      why: 'Warns you when you are close to a limit.',
      action: () => {
        if (Platform.OS === 'android' && Platform.Version >= 33) void PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS' as never).then(check);
        else TiltGuard.openSettings('notifications');
      },
    },
    { key: 'battery', title: 'Keep running in background', why: 'Stops Android from stopping the guard overnight.', action: () => TiltGuard.openSettings('battery') },
  ];

  const core = st.usage && st.overlay;

  return (
    <Screen footer={<Button label="Continue" onPress={() => navigation.navigate('WatchedApps', { onboarding: true })} />}>
      <BackHeader
        label={onboarded ? 'Home' : 'Back'}
        onPress={() => {
          if (onboarded) navigation.navigate('MainTabs', { screen: 'Home' });
          else if (navigation.canGoBack()) navigation.goBack();
          else disconnect();
        }}
      />
      <Small>Step 1 of 3</Small>
      <H1>Allow the guard to work</H1>
      <P>Four Android permissions. Each opens system settings and returns you here.</P>
      {!tiltGuardAvailable && <Banner text="The guard module is not available in this build. You can still explore the app." />}
      {rows.map((r) => (
        <Card key={r.key}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <Text style={{ color: color.text, fontSize: 17, fontWeight: '600', flex: 1 }}>{r.title}</Text>
            <Tag label={st[r.key] ? 'Allowed' : 'Needed'} tone={st[r.key] ? 'ok' : 'warn'} />
          </View>
          <Small>{r.why}</Small>
          {!st[r.key] && <Button label="Open settings" kind="secondary" onPress={r.action} />}
        </Card>
      ))}
      {!core && <Banner text="Without usage access and display over other apps, TiltLock cannot interrupt a trading app. You can continue and allow them later." />}
    </Screen>
  );
}
