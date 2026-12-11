import React, { useState } from 'react';
import { Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Banner, BrandMark, Button, Card, H1, LivePulse, P, Screen, Small } from '../components/ui';
import { runConnectAndVerify } from '../core/connectFlow';
import type { WalletSession } from '../core/connectFlow';
import type { RootStackParamList } from '../navigation/types';
import { useStore } from '../state/store';
import { color } from '../theme/tokens';
import { connectWallet, verifySeeker } from '../wallet/mwa';

export default function Connect({ navigation }: NativeStackScreenProps<RootStackParamList, 'Connect'>) {
  const [busy, setBusy] = useState(false);
  const [stepLabel, setStepLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingSession, setPendingSession] = useState<WalletSession | null>(null);
  const { setSession, setSeeker, enterDemo } = useStore();

  const connectAndSign = async (retrySession?: WalletSession | null) => {
    setBusy(true);
    setError(null);
    setStepLabel(retrySession ? 'Requesting signature from your wallet…' : 'Connecting via Mobile Wallet Adapter…');
    try {
      const result = await runConnectAndVerify(
        {
          authorize: async () => {
            const s = await connectWallet();
            setStepLabel('Approve the verification signature in your wallet…');
            return s;
          },
          verify: verifySeeker,
        },
        retrySession,
      );

      if (result.status === 'verified') {
        setPendingSession(null);
        setSession(result.session.address, result.session.authToken);
        setSeeker(result.isSeeker);
        navigation.navigate('Permissions');
      } else if (result.status === 'verify_failed') {
        setPendingSession(result.session);
        setError(result.message);
      } else {
        setPendingSession(null);
        setError(result.message);
      }
    } finally {
      setBusy(false);
      setStepLabel(null);
    }
  };

  const continueWithoutVerification = () => {
    if (!pendingSession) return;
    setSession(pendingSession.address, pendingSession.authToken);
    setSeeker(false);
    setPendingSession(null);
    setError(null);
    navigation.navigate('Permissions');
  };

  return (
    <Screen scroll style={{ flexGrow: 1, justifyContent: 'center', gap: 22 }}>
      <View style={{ alignItems: 'flex-start', gap: 14 }}>
        <BrandMark size={48} />
        <H1 style={{ fontSize: 36, lineHeight: 40, letterSpacing: -1.1 }}>
          Set limits while calm.{'\n'}Stop revenge trades.
        </H1>
        <P>
          TiltLock watches your realized Solana losses and steps in over your trading apps when you cross your own rules.
        </P>
      </View>

      {busy && stepLabel && (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <LivePulse tone={color.ok} size={9} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: color.text, fontWeight: '600', fontSize: 15 }}>Waiting on wallet</Text>
            <Small>{stepLabel}</Small>
          </View>
        </Card>
      )}

      {error && <Banner text={error} tone="trip" />}

      <View style={{ gap: 10 }}>
        {pendingSession ? (
          <>
            <Button label="Retry signing" onPress={() => void connectAndSign(pendingSession)} loading={busy} />
            <Button label="Continue without verification" kind="secondary" onPress={continueWithoutVerification} disabled={busy} />
          </>
        ) : (
          <Button label="Connect & sign" onPress={() => void connectAndSign()} loading={busy} />
        )}
        <Button
          label="Try demo mode"
          kind="secondary"
          onPress={() => { enterDemo(); navigation.navigate('Permissions'); }}
          disabled={busy}
        />
      </View>

      <Small>TiltLock never holds your keys. Your limits and app usage stay on this device.</Small>
    </Screen>
  );
}
