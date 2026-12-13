import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TiltGuard, tiltGuardAvailable } from '../../modules/tilt-guard';
import type { InstalledApp } from '../../modules/tilt-guard';
import { BackHeader, Banner, Button, H1, P, ScanningCard, Screen, Small, Tag } from '../components/ui';
import { FREE_WATCHED_APPS } from '../config';
import type { RootStackParamList } from '../navigation/types';
import { effectiveSeeker, useStore } from '../state/store';
import { color, radius } from '../theme/tokens';

const SUGGESTED = ['app.phantom', 'org.telegram.messenger'];

export default function WatchedApps({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'WatchedApps'>) {
  const onboarding = route.params?.onboarding ?? false;
  const seeker = useStore(effectiveSeeker);
  const saved = useStore((s) => s.watched);
  const setWatched = useStore((s) => s.setWatched);
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [scanning, setScanning] = useState(true);
  const [selected, setSelected] = useState<string[]>(saved);
  const [filter, setFilter] = useState('');
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    setScanning(true);
    void TiltGuard.getInstalledApps()
      .then((list) => {
        setApps(list);
        if (onboarding && saved.length === 0) {
          const pre = list.filter((a) => SUGGESTED.includes(a.packageName)).map((a) => a.packageName);
          setSelected(seeker ? pre : pre.slice(0, FREE_WATCHED_APPS));
        }
      })
      .finally(() => setScanning(false));
  }, [onboarding, saved.length, seeker]);

  const shown = useMemo(() => apps.filter((a) => a.label.toLowerCase().includes(filter.toLowerCase())), [apps, filter]);
  const limit = seeker ? Infinity : FREE_WATCHED_APPS;

  const toggle = (pkg: string) => {
    setNote(null);
    if (selected.includes(pkg)) return setSelected(selected.filter((p) => p !== pkg));
    if (selected.length >= limit) return setNote(`Free plan guards ${FREE_WATCHED_APPS} apps. Seeker owners can guard unlimited apps.`);
    setSelected([...selected, pkg]);
  };

  const save = () => {
    setWatched(selected);
    if (onboarding) navigation.navigate('Limits', { onboarding: true });
    else navigation.goBack();
  };

  return (
    <Screen footer={<Button label={onboarding ? 'Continue' : 'Save apps'} onPress={save} />}>
      <BackHeader
        label={onboarding ? 'Back' : 'Home'}
        onPress={() => (onboarding && navigation.canGoBack() ? navigation.goBack() : navigation.navigate('MainTabs', { screen: 'Home' }))}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Small>{onboarding ? 'Step 2 of 3' : 'Guarded apps'}</Small>
        <Tag label={seeker ? `${selected.length} selected` : `${selected.length} of ${FREE_WATCHED_APPS} free`} tone={seeker ? 'ok' : 'neutral'} />
      </View>
      <H1>Which apps should TiltLock guard?</H1>
      <P>The warning appears when you open one of these while over a limit.</P>
      {!tiltGuardAvailable && <Banner text="App list needs the native build. You can continue and choose apps later." />}
      {note && <Banner text={note} />}
      <TextInput
        value={filter}
        onChangeText={setFilter}
        placeholder="Search installed apps…"
        placeholderTextColor={color.muted}
        style={{
          backgroundColor: color.surface,
          color: color.text,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: color.line,
          paddingHorizontal: 14,
          paddingVertical: 13,
          fontSize: 15,
        }}
        accessibilityLabel="Search apps"
      />
      {scanning && <ScanningCard label="Scanning installed apps…" sublabel="Reading launchable apps on this device" />}
      {!scanning && shown.map((a) => {
        const on = selected.includes(a.packageName);
        return (
          <Pressable
            key={a.packageName}
            onPress={() => toggle(a.packageName)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 14,
              borderRadius: radius.md,
              backgroundColor: on ? color.okSoft : color.surface,
              borderWidth: 1,
              borderColor: on ? color.okBorder : color.line,
            }}
          >
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 6,
                borderWidth: 2,
                borderColor: on ? color.ok : color.line,
                backgroundColor: on ? color.ok : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {on && <Text style={{ color: color.onSignal, fontSize: 13, fontWeight: '700' }}>✓</Text>}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: color.text, fontSize: 16, fontWeight: '600' }}>{a.label}</Text>
              <Small numberOfLines={1}>{a.packageName}</Small>
            </View>
          </Pressable>
        );
      })}
    </Screen>
  );
}
