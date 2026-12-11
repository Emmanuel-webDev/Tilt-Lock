import React, { useEffect, useState } from 'react';
import { BackHandler, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TiltGuard } from '../../modules/tilt-guard';
import { Banner, BrandMark, Button, Card, CoinGeckoBadge, LivePulse, P, Screen, Small, Tag, usd } from '../components/ui';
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
    <Screen dark style={{ gap: 18 }}>
      <View style={{ height: 4, borderRadius: 2, backgroundColor: color.trip }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <BrandMark size={34} />
          <Tag label={lockedOut && evaluation?.level !== 'tripped' ? 'You locked yourself out' : 'Limit crossed'} tone="trip" />
        </View>
        <LivePulse tone={color.trip} size={9} />
      </View>

      {sampleBanner && <Banner text={sampleBanner} dark />}

      <View style={{ gap: 4 }}>
        <Text style={[type.hero, { color: color.darkText, fontSize: 62 }]} accessibilityLabel={`Lost ${usd(loss)} in 24 hours`}>
          {usd(-loss)}
        </Text>
        <P dark>realized in the last 24 hours</P>
      </View>

      {evaluation?.reasons.map((r) => (
        <Text key={r} style={[type.body, { color: color.darkText, fontWeight: '600' }]}>{r}</Text>
      ))}
      {metrics?.worst && <Small dark>Worst trade: {metrics.worst.symbol} at {usd(metrics.worst.pnlUsd)}</Small>}

      <Card dark>
        <Small dark>Limits you set while calm</Small>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
          <Text style={[type.body, { color: color.darkText, fontWeight: '600' }]}>{usd(limits.lossUsd)} loss</Text>
          <Text style={[type.body, { color: color.darkText, fontWeight: '600' }]}>{limits.streak} streak</Text>
          <Text style={[type.body, { color: color.darkText, fontWeight: '600' }]}>{limits.tradesPerHour} swaps/hr</Text>
        </View>
      </Card>

      <View style={{ gap: 10 }}>
        <Button label="Park my funds" kind="brand" onPress={() => navigation.navigate('Park')} />
        <Button label="Lock me out until morning" kind="secondary" dark onPress={lockout} />
      </View>

      {!overriding ? (
        <Button label="Continue anyway" kind="quiet" dark onPress={() => setOverriding(true)} />
      ) : (
        <Card dark style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <LivePulse tone={seconds > 0 ? color.warn : color.ok} size={8} />
            <Small dark style={{ flex: 1 }}>
              {seconds > 0 ? `Wait ${seconds}s, then type the phrase to continue.` : `Type: ${OVERRIDE_PHRASE}`}
            </Small>
          </View>
          <TextInput
            value={phrase}
            onChangeText={setPhrase}
            editable={seconds <= 0}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={OVERRIDE_PHRASE}
            placeholderTextColor={color.darkMuted}
            accessibilityLabel="Override phrase"
            style={{
              backgroundColor: color.darkRaised,
              color: color.darkText,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: color.darkLine,
              padding: 14,
              fontSize: 15,
              opacity: seconds > 0 ? 0.45 : 1,
            }}
          />
          <Button
            label="Continue to my app"
            kind="secondary"
            dark
            disabled={seconds > 0 || phrase.trim() !== OVERRIDE_PHRASE}
            onPress={proceed}
          />
        </Card>
      )}
      <Small dark>This is a speed bump you chose, not a hard block. Your override is saved in your history.</Small>
      <CoinGeckoBadge dark />
    </Screen>
  );
}
