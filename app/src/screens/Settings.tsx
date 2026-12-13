import React, { useState } from 'react';
import { Switch, Text, View } from 'react-native';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TiltGuard } from '../../modules/tilt-guard';
import { Banner, Button, Card, H1, LivePulse, P, Screen, Small, Tag } from '../components/ui';
import { shouldForceTripped } from '../core/sampleState';
import type { MainTabParamList, RootStackParamList } from '../navigation/types';
import { effectiveSeeker, useStore } from '../state/store';
import { color, font } from '../theme/tokens';
import { verifySeeker } from '../wallet/mwa';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Settings'>,
  NativeStackScreenProps<RootStackParamList>
>;

export default function Settings({ navigation }: Props) {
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
  const usageOk = TiltGuard.hasUsageAccess();
  const overlayOk = TiltGuard.hasOverlayPermission();
  const forceTripped = shouldForceTripped(s);

  return (
    <Screen edges={['top', 'left', 'right']}>
      <H1>Settings</H1>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Small>Wallet</Small>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {status.running && <LivePulse tone={color.ok} size={7} />}
            <Tag label={status.running ? 'Guard running' : 'Guard stopped'} tone={status.running ? 'ok' : 'warn'} />
          </View>
        </View>
        <Text style={{ color: color.text, fontFamily: font.semibold, fontSize: 14 }} selectable>
          {s.demoMode ? 'Demo mode (no wallet connected)' : s.wallet ?? 'Not connected'}
        </Text>
        {status.error ? <Small style={{ color: color.tripInk }}>Last guard error: {status.error}</Small> : null}
      </Card>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button
          label="Guarded apps"
          kind="secondary"
          onPress={() => navigation.navigate('Guard', { section: 'apps' })}
          style={{ flex: 1 }}
        />
        <Button
          label="Limits"
          kind="secondary"
          onPress={() => navigation.navigate('Guard', { section: 'limits' })}
          style={{ flex: 1 }}
        />
      </View>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: color.text, fontFamily: font.semibold, fontSize: 17 }}>Seeker perks</Text>
          <Tag label={seeker ? 'Active' : 'Free plan'} tone={seeker ? 'ok' : 'neutral'} />
        </View>
        <P>Seeker Genesis Token holders guard unlimited apps.</P>
        <Button label="Verify Seeker Genesis Token" kind="secondary" onPress={verify} loading={busy} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <Small style={{ flex: 1 }}>Preview Seeker perks for demos and testing</Small>
          <Switch
            value={s.sgtPreview}
            onValueChange={s.setSgtPreview}
            accessibilityLabel="Preview Seeker perks for demos and testing"
            trackColor={{ false: color.raised, true: color.okBorder }}
            thumbColor={s.sgtPreview ? color.okInk : color.muted}
          />
        </View>
        {msg && <Banner text={msg} />}
      </Card>

      <Card>
        <Text style={{ color: color.text, fontFamily: font.semibold, fontSize: 17 }}>Guard diagnostics</Text>
        <Small>Usage access: {usageOk ? 'Allowed' : 'Missing'}</Small>
        <Small>Display over other apps: {overlayOk ? 'Allowed' : 'Missing'}</Small>
        <Small>Guard running: {status.running ? 'Yes' : 'No'}</Small>
        <Small>Force tripped (Simulate tilt): {forceTripped ? 'Yes' : 'No'}</Small>
        <Small>Watched packages: {s.watched.length > 0 ? s.watched.join(', ') : 'None'}</Small>
        <Button label="Open permissions" kind="secondary" onPress={() => navigation.navigate('Permissions')} />
        <Button label="Preview overlay screen" kind="secondary" onPress={() => navigation.navigate('Overlay')} />
      </Card>

      <Card>
        <Text style={{ color: color.text, fontFamily: font.semibold, fontSize: 17 }}>History</Text>
        {s.events.length === 0 && <Small>No events yet.</Small>}
        {s.events.slice(0, 10).map((e) => (
          <View key={e.id} style={{ gap: 2 }}>
            <Small style={{ color: color.text }}>{e.detail}</Small>
            <Small>{new Date(e.ts).toLocaleString()}</Small>
          </View>
        ))}
      </Card>

      <View
        accessible
        accessibilityLabel="How TiltLock counts activity: swaps only, transfers and airdrops are not counted, some figures are estimated, and unpriced sales are left out."
      >
        <Card>
          <Text style={{ color: color.text, fontFamily: font.semibold, fontSize: 17 }}>How TiltLock counts</Text>
          <Small>Swaps only: loss and streak come from DEX swaps, not plain transfers or airdrops.</Small>
          <Small>Network and priority fees are not counted.</Small>
          <Small>Some figures are estimated from your average buy price when bought more than 7 days ago.</Small>
          <Small>Sales with no known cost basis are left out of loss and streak totals.</Small>
        </Card>
      </View>

      <Card>
        <Text style={{ color: color.text, fontFamily: font.semibold, fontSize: 17 }}>Privacy</Text>
        <Small>Your limits, guarded apps and app usage stay on this device. The server only receives your public wallet address to read your trades. TiltLock never has your keys.</Small>
      </Card>

      <Button label="Disconnect and reset" kind="danger" onPress={() => { TiltGuard.stopGuard(); s.disconnect(); }} />
    </Screen>
  );
}
