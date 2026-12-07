import React, { useState } from 'react';
import { View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Banner, Button, H1, P, Screen, Small } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { useStore } from '../state/store';
import { connectWallet } from '../wallet/mwa';

export default function Connect({ navigation }: NativeStackScreenProps<RootStackParamList, 'Connect'>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { setSession, enterDemo } = useStore();

  const connect = async () => {
    setBusy(true); setError(null);
    try {
      const s = await connectWallet();
      setSession(s.address, s.authToken);
      navigation.navigate('Permissions');
    } catch {
      setError('Could not connect. Open your wallet app and approve the request, then try again.');
    } finally { setBusy(false); }
  };

  return (
    <Screen scroll={false} style={{ justifyContent: 'center', gap: 20 }}>
      <View style={{ gap: 12 }}>
        <H1 style={{ fontSize: 40 }}>TiltLock</H1>
        <P>A circuit-breaker for revenge trading. Set your limits while calm. TiltLock steps in when you cross them.</P>
      </View>
      {error && <Banner text={error} tone="trip" />}
      <Button label="Connect wallet" onPress={connect} loading={busy} />
      <Button label="Try demo mode" kind="secondary" onPress={() => { enterDemo(); navigation.navigate('Permissions'); }} />
      <Small>TiltLock never holds your keys. Your limits and app usage stay on this device.</Small>
    </Screen>
  );
}
