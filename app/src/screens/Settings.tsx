import React, { useState } from 'react';
import { Switch, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Banner, Button, Card, H1, P, Screen, Small } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { effectiveSeeker, useStore } from '../state/store';
import { verifySeeker } from '../wallet/mwa';
import { color } from '../theme/tokens';
import { TiltGuard } from '../../modules/tilt-guard';

export default function Settings({ navigation }: NativeStackScreenProps<RootStackParamList, 'Settings'>) {
  const s = useStore();
  const seeker = useStore(effectiveSeeker);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const verify = async () => {
    if (!s.wallet || !s.authToken) return setMsg('Connect a real wallet to verify your Seeker.');
    setBusy(true); setMsg(null);
    try {
      const ok = await verifySeeker({ address: s.wallet, authToken: s.authToken });
      s.setSeeker(ok);
      setMsg(ok ? 'Seeker Genesis Token found. Seeker perks are on.' : 'No Seeker Genesis Token found on this wallet.');
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Could not verify right now.'); }
    finally { setBusy(false); }
  };

  const status = TiltGuard.getStatus();

  return (
    <Screen>
      <H1>Settings</H1>
      <Card>
        <Small>Wallet</Small>
        <Text style={{ color: color.text }} selectable>{s.demoMode ? 'Demo mode' : s.wallet ?? 'Not connected'}</Text>
        <Small>Guard: {status.running ? 'running' : 'stopped'}{status.error ? ` · last error: ${status.error}` : ''}</Small>
      </Card>
      <Button label="Guarded apps" kind="secondary" onPress={() => navigation.navigate('WatchedApps')} />
      <Button label="Limits" kind="secondary" onPress={() => navigation.navigate('Limits')} />

      <Card>
        <H1 style={{ fontSize: 18 }}>Seeker perks</H1>
        <P>Seeker Genesis Token holders guard unlimited apps. {seeker ? 'Active.' : 'Not active.'}</P>
        <Button label="Verify Seeker Genesis Token" kind="secondary" onPress={verify} loading={busy} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Small style={{ flex: 1 }}>Preview Seeker perks (for emulators and demos)</Small>
          <Switch value={s.sgtPreview} onValueChange={s.setSgtPreview} />
        </View>
        {msg && <Banner text={msg} />}
      </Card>

      <Card>
        <H1 style={{ fontSize: 18 }}>History</H1>
        {s.events.length === 0 && <Small>No events yet.</Small>}
        {s.events.slice(0, 10).map((e) => (
          <Small key={e.id}>{new Date(e.ts).toLocaleString()} · {e.detail}</Small>
        ))}
      </Card>

      <Card>
        <H1 style={{ fontSize: 18 }}>Privacy</H1>
        <Small>Your limits, guarded apps and app usage stay on this device. The server only receives your public wallet address to read your trades. TiltLock never has your keys.</Small>
      </Card>
      <Button label="Disconnect and reset" kind="danger" onPress={() => { TiltGuard.stopGuard(); s.disconnect(); }} />
    </Screen>
  );
}
