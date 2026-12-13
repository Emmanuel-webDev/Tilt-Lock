import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BackHeader, Banner, Button, Card, H1, P, Screen, Small } from '../components/ui';
import type { Limits } from '../core/types';
import type { RootStackParamList } from '../navigation/types';
import { syncGuard } from '../state/guardSync';
import { useStore } from '../state/store';
import { color, radius } from '../theme/tokens';

const ROWS: { key: keyof Limits; title: string; hint: string; step: number; min: number; max: number; fmt: (n: number) => string }[] = [
  { key: 'lossUsd', title: 'Loss in 24 hours', hint: 'Net realized loss that trips the guard', step: 10, min: 10, max: 5000, fmt: (n) => `$${n}` },
  { key: 'streak', title: 'Losing streak', hint: 'Losing trades in a row', step: 1, min: 2, max: 20, fmt: (n) => `${n} trades` },
  { key: 'tradesPerHour', title: 'Swaps per hour', hint: 'Overtrading in a short window', step: 1, min: 3, max: 60, fmt: (n) => `${n} swaps` },
];

export default function LimitsScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'Limits'>) {
  const onboarding = route.params?.onboarding ?? false;
  const { limits, pending, changeLimits, setOnboarded } = useStore();
  const [draft, setDraft] = useState<Limits>(limits);

  const bump = (k: keyof Limits, dir: 1 | -1, step: number, min: number, max: number) =>
    setDraft((d) => ({ ...d, [k]: Math.min(max, Math.max(min, d[k] + dir * step)) }));

  const looser = (Object.keys(draft) as (keyof Limits)[]).some((k) => draft[k] > limits[k]);

  const save = () => {
    changeLimits(draft);
    if (onboarding) {
      setOnboarded(true);
      syncGuard();
      navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
    } else {
      syncGuard();
      navigation.goBack();
    }
  };

  return (
    <Screen footer={<Button label={onboarding ? 'Start guarding' : 'Save limits'} onPress={save} />}>
      <BackHeader
        label={onboarding ? 'Back' : 'Home'}
        onPress={() => (onboarding && navigation.canGoBack() ? navigation.goBack() : navigation.navigate('MainTabs', { screen: 'Home' }))}
      />
      <Small>{onboarding ? 'Step 3 of 3' : 'Limits'}</Small>
      <H1>Set your limits while calm</H1>
      <P>Tighter limits apply right away. Raising a limit waits 24 hours so tilted you cannot overrule calm you.</P>
      {pending && <Banner text={`A looser limit is waiting. It applies ${new Date(pending.effectiveAt).toLocaleString()}.`} />}
      {ROWS.map((r) => (
        <Card key={r.key}>
          <Text style={{ color: color.text, fontSize: 17, fontWeight: '600' }}>{r.title}</Text>
          <Small>{r.hint}</Small>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
            <Stepper label={`Lower ${r.title}`} text="−" onPress={() => bump(r.key, -1, r.step, r.min, r.max)} />
            <Text style={{ color: color.text, fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{r.fmt(draft[r.key])}</Text>
            <Stepper label={`Raise ${r.title}`} text="+" onPress={() => bump(r.key, 1, r.step, r.min, r.max)} />
          </View>
        </Card>
      ))}
      {looser && <Banner text="Raised limits take 24 hours to apply." />}
    </Screen>
  );
}

function Stepper({ text, onPress, label }: { text: string; onPress: () => void; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        borderRadius: radius.md,
        backgroundColor: color.raised,
        borderWidth: 1,
        borderColor: color.line,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ color: color.text, fontSize: 24, fontWeight: '600' }}>{text}</Text>
    </Pressable>
  );
}
