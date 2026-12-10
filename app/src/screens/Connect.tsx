import React, { useState } from 'react';
import { View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Banner, Button, H1, P, Screen, Small } from '../components/ui';
import { runConnectAndVerify } from '../core/connectFlow';
import type { WalletSession } from '../core/connectFlow';
import type { RootStackParamList } from '../navigation/types';
import { useStore } from '../state/store';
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
    setStepLabel(retrySession ? 'Requesting signature…' : 'Connecting wallet…');
    try {
      const result = await runConnectAndVerify(
        {
          authorize: async () => {
            const s = await connectWallet();
            setStepLabel('Sign the verification message in your wallet…');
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
    <Screen scroll={false} style={{ justifyContent: 'center', gap: 20 }}>
      <View style={{ gap: 12 }}>
        <H1 style={{ fontSize: 40 }}>TiltLock</H1>
        <P>A circuit-breaker for revenge trading. Set your limits while calm. TiltLock steps in when you cross them.</P>
      </View>
      {error && <Banner text={error} tone="trip" />}
      {stepLabel && <Small>{stepLabel}</Small>}
      {pendingSession ? (
        <>
          <Button label="Retry signing" onPress={() => void connectAndSign(pendingSession)} loading={busy} />
          <Button label="Continue without verification" kind="secondary" onPress={continueWithoutVerification} disabled={busy} />
        </>
      ) : (
        <Button label="Connect & sign" onPress={() => void connectAndSign()} loading={busy} />
      )}
      <Button label="Try demo mode" kind="quiet" onPress={() => { enterDemo(); navigation.navigate('Permissions'); }} disabled={busy} />
      <Small>TiltLock never holds your keys. Your limits and app usage stay on this device.</Small>
    </Screen>
  );
}
