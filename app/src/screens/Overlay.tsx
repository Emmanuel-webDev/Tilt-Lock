import React, { useEffect, useState } from 'react';
import { BackHandler, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TiltGuard } from '../../modules/tilt-guard';
import { Banner, Button, CoinGeckoBadge, P, Screen, Small, usd } from '../components/ui';
import { OVERRIDE_GRACE_MS, OVERRIDE_PHRASE, OVERRIDE_WAIT_SECONDS } from '../config';
import { sampleBannerText } from '../core/sampleState';
import { nextMorning } from '../core/time';
import { useTilt } from '../hooks/useTilt';
import type { RootStackParamList } from '../navigation/types';
import { syncGuard } from '../state/guardSync';
import { useStore } from '../state/store';
import { color, radius, type } from '../theme/tokens';

export default function Overlay({ navigation }: NativeStackScreenProps<RootStackParamList, 'Overlay'>) {
  const { metrics, evaluation } = useTilt();
  const { limits, lockoutUntil, demoMode, sampleData, setLockout, setOverride, logEvent } = useStore();
  const sampleBanner = sampleBannerText({ demoMode, sampleData });
  const [overriding, setOverriding] = useState(false);
  const [seconds, setSeconds] = useState(OVERRIDE_WAIT_SECONDS);
  const [phrase, setPhrase] = useState('');
  const lockedOut = Date.now() < lockoutUntil;

  // Back leaves the trading app instead of silently dismissing the warning.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { TiltGuard.goHome(); return true; });
    return () => sub.remove();
  }, []);

  useEffect(() => { if (evaluation?.level === 'tripped') logEvent('tripped', evaluation.reasons.join('; ')); }, [evaluation?.level]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!overriding || seconds <= 0) return;
    const id = setTimeout(() => setSeconds((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [overriding, seconds]);

  const lockout = () => {
    const until = nextMorning();
    setLockout(until);
    logEvent('lockout', `Locked out until ${new Date(until).toLocaleTimeString()}`);
    syncGuard();
    TiltGuard.goHome();
  };

  const proceed = () => {
    setOverride(Date.now() + OVERRIDE_GRACE_MS);
    logEvent('override', 'Continued past the warning');
    syncGuard();
    BackHandler.exitApp();
  };

  const loss = metrics?.loss24hUsd ?? 0;

  return (
    <Screen style={{ gap: 18 }}>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: color.trip }} />
      {sampleBanner && <Banner text={sampleBanner} />}
      <Text style={[type.small, { color: color.trip }]}>{lockedOut && evaluation?.level !== 'tripped' ? 'You locked yourself out' : 'You crossed your limit'}</Text>
      <Text style={[type.hero, { color: color.text, fontSize: 72 }]} accessibilityLabel={`Lost ${usd(loss)} in 24 hours`}>{usd(-loss)}</Text>
      <P style={{ marginTop: -12 }}>realized in the last 24 hours</P>

      {evaluation?.reasons.map((r) => <Text key={r} style={[type.body, { color: color.text }]}>{r}</Text>)}
      {metrics?.worst && <Small>Worst trade: {metrics.worst.symbol} at {usd(metrics.worst.pnlUsd)}</Small>}

      <View style={{ backgroundColor: color.surface, borderRadius: radius.md, padding: 16 }}>
        <Small>You set these limits while calm</Small>
        <Text style={[type.body, { color: color.text }]}>{usd(limits.lossUsd)} loss · {limits.streak} losing trades · {limits.tradesPerHour} swaps per hour</Text>
      </View>

      <Button label="Park my funds" onPress={() => navigation.navigate('Park')} />
      <Button label="Lock me out until morning" kind="secondary" onPress={lockout} />

      {!overriding ? (
        <Button label="Continue anyway" kind="quiet" onPress={() => setOverriding(true)} />
      ) : (
        <View style={{ gap: 10 }}>
          <Small>{seconds > 0 ? `Wait ${seconds}s, then type the phrase to continue.` : `Type: ${OVERRIDE_PHRASE}`}</Small>
          <TextInput
            value={phrase} onChangeText={setPhrase} editable={seconds <= 0} autoCapitalize="none" autoCorrect={false}
            placeholder={OVERRIDE_PHRASE} placeholderTextColor={color.muted} accessibilityLabel="Override phrase"
            style={{ backgroundColor: color.surface, color: color.text, borderRadius: radius.md, padding: 14, fontSize: 16, opacity: seconds > 0 ? 0.4 : 1 }}
          />
          <Button label="Continue to my app" kind="secondary" disabled={seconds > 0 || phrase.trim() !== OVERRIDE_PHRASE} onPress={proceed} />
        </View>
      )}
      <Small>This is a speed bump you chose, not a hard block. Your override is saved in your history.</Small>
      <CoinGeckoBadge />
    </Screen>
  );
}
