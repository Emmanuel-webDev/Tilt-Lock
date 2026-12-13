import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { TiltGuard, tiltGuardAvailable } from '../../modules/tilt-guard';
import type { InstalledApp } from '../../modules/tilt-guard';
import { Banner, Button, Card, H1, LivePulse, P, ScanningCard, Screen, Small, Tag } from '../components/ui';
import { FREE_WATCHED_APPS } from '../config';
import type { Limits } from '../core/types';
import type { MainTabParamList } from '../navigation/types';
import { syncGuard } from '../state/guardSync';
import { effectiveSeeker, useStore } from '../state/store';
import { color, font, radius } from '../theme/tokens';

const LIMIT_ROWS: {
  key: keyof Limits;
  title: string;
  hint: string;
  step: number;
  min: number;
  max: number;
  fmt: (n: number) => string;
}[] = [
  { key: 'lossUsd', title: 'Loss in 24 hours', hint: 'Net realized loss that trips the guard', step: 10, min: 10, max: 5000, fmt: (n) => `$${n}` },
  { key: 'streak', title: 'Losing streak', hint: 'Losing trades in a row', step: 1, min: 2, max: 20, fmt: (n) => `${n} trades` },
  { key: 'tradesPerHour', title: 'Swaps per hour', hint: 'Overtrading in a short window', step: 1, min: 3, max: 60, fmt: (n) => `${n} swaps` },
];

export default function Guard({ route }: BottomTabScreenProps<MainTabParamList, 'Guard'>) {
  const initialSection = route.params?.section ?? 'limits';
  const [section, setSection] = useState<'limits' | 'apps'>(initialSection);

  const { limits, pending, watched, changeLimits, setWatched } = useStore();
  const seeker = useStore(effectiveSeeker);
  const status = TiltGuard.getStatus();

  // Limits draft
  const [draft, setDraft] = useState<Limits>(limits);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Apps draft
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [scanning, setScanning] = useState(true);
  const [selected, setSelected] = useState<string[]>(watched);
  const [filter, setFilter] = useState('');
  const [appsNote, setAppsNote] = useState<string | null>(null);

  useEffect(() => {
    if (route.params?.section) setSection(route.params.section);
  }, [route.params?.section]);

  useEffect(() => {
    setDraft(limits);
  }, [limits]);

  useEffect(() => {
    setSelected(watched);
  }, [watched]);

  useEffect(() => {
    setScanning(true);
    void TiltGuard.getInstalledApps()
      .then((list) => setApps(list))
      .finally(() => setScanning(false));
  }, []);

  const bump = (k: keyof Limits, dir: 1 | -1, step: number, min: number, max: number) => {
    setSavedNotice(null);
    setDraft((d) => ({ ...d, [k]: Math.min(max, Math.max(min, d[k] + dir * step)) }));
  };

  const limitsDirty = draft.lossUsd !== limits.lossUsd || draft.streak !== limits.streak || draft.tradesPerHour !== limits.tradesPerHour;
  const looser = (Object.keys(draft) as (keyof Limits)[]).some((k) => draft[k] > limits[k]);

  const saveLimits = () => {
    changeLimits(draft);
    syncGuard();
    setSavedNotice(looser ? 'Tighter limits applied now. Looser limits will apply in 24 hours.' : 'Limits saved and synced to the guard.');
  };

  const shownApps = useMemo(
    () => apps.filter((a) => a.label.toLowerCase().includes(filter.toLowerCase())),
    [apps, filter],
  );
  const appLimit = seeker ? Infinity : FREE_WATCHED_APPS;
  const appsDirty = selected.length !== watched.length || selected.some((p) => !watched.includes(p));

  const toggleApp = (pkg: string) => {
    setAppsNote(null);
    setSavedNotice(null);
    if (selected.includes(pkg)) return setSelected(selected.filter((p) => p !== pkg));
    if (selected.length >= appLimit) {
      return setAppsNote(`Free plan guards ${FREE_WATCHED_APPS} apps. Seeker owners can guard unlimited apps.`);
    }
    setSelected([...selected, pkg]);
  };

  const saveApps = () => {
    setWatched(selected);
    syncGuard();
    setSavedNotice(`Now guarding ${selected.length} app${selected.length === 1 ? '' : 's'}.`);
  };

  const footer =
    section === 'limits' ? (
      <Button
        label={limitsDirty ? 'Save limits' : 'Limits up to date'}
        disabled={!limitsDirty}
        onPress={saveLimits}
      />
    ) : (
      <Button
        label={appsDirty ? `Save guarded apps (${selected.length})` : 'Guarded apps up to date'}
        disabled={!appsDirty}
        onPress={saveApps}
      />
    );

  return (
    <Screen edges={['top', 'left', 'right']} footer={footer}>
      <View style={s.headerRow}>
        <H1>Guard</H1>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {status.running && <LivePulse tone={color.ok} size={7} />}
          <Tag label={status.running ? 'Guarding' : 'Paused'} tone={status.running ? 'ok' : 'warn'} />
        </View>
      </View>

      <P>Adjust your calm-self limits and choose which trading apps TiltLock steps in over.</P>

      <View style={s.segmentWrap} accessibilityRole="tablist">
        <Pressable
          onPress={() => setSection('limits')}
          accessibilityRole="tab"
          accessibilityState={{ selected: section === 'limits' }}
          accessibilityLabel="Limits section"
          style={[s.segmentBtn, section === 'limits' && s.segmentActive]}
        >
          <Text style={[s.segmentText, section === 'limits' && s.segmentTextActive]}>Limits</Text>
        </Pressable>
        <Pressable
          onPress={() => setSection('apps')}
          accessibilityRole="tab"
          accessibilityState={{ selected: section === 'apps' }}
          accessibilityLabel={`Guarded apps section, ${selected.length} selected`}
          style={[s.segmentBtn, section === 'apps' && s.segmentActive]}
        >
          <Text style={[s.segmentText, section === 'apps' && s.segmentTextActive]}>
            Guarded apps ({selected.length})
          </Text>
        </Pressable>
      </View>

      {savedNotice && <Banner tone="ok" text={savedNotice} />}

      {section === 'limits' ? (
        <>
          <Small>Tighter limits apply right away. Raising a limit waits 24 hours so tilted you cannot overrule calm you.</Small>
          {pending && (
            <Banner text={`A looser limit is waiting. It applies ${new Date(pending.effectiveAt).toLocaleString()}.`} />
          )}
          {LIMIT_ROWS.map((r) => (
            <Card key={r.key}>
              <Text style={s.cardTitle}>{r.title}</Text>
              <Small>{r.hint}</Small>
              <View style={s.stepperRow}>
                <Stepper label={`Lower ${r.title}`} text="−" onPress={() => bump(r.key, -1, r.step, r.min, r.max)} />
                <Text style={s.limitValue}>{r.fmt(draft[r.key])}</Text>
                <Stepper label={`Raise ${r.title}`} text="+" onPress={() => bump(r.key, 1, r.step, r.min, r.max)} />
              </View>
            </Card>
          ))}
          {looser && <Banner text="Raised limits take 24 hours to apply." />}
        </>
      ) : (
        <>
          <View style={s.headerRow}>
            <Small>Choose apps to interrupt when over a limit</Small>
            <Tag
              label={seeker ? `${selected.length} selected` : `${selected.length} of ${FREE_WATCHED_APPS} free`}
              tone={seeker ? 'ok' : 'neutral'}
            />
          </View>
          {!tiltGuardAvailable && (
            <Banner text="App list needs the native Android build. You can choose apps on device." />
          )}
          {appsNote && <Banner text={appsNote} />}
          <TextInput
            value={filter}
            onChangeText={setFilter}
            placeholder="Search installed apps…"
            placeholderTextColor={color.muted}
            style={s.searchInput}
            accessibilityLabel="Search installed apps"
          />
          {scanning && <ScanningCard label="Scanning installed apps…" sublabel="Reading launchable apps on this device" />}
          {!scanning &&
            shownApps.map((a) => {
              const on = selected.includes(a.packageName);
              return (
                <Pressable
                  key={a.packageName}
                  onPress={() => toggleApp(a.packageName)}
                  accessibilityRole="checkbox"
                  accessibilityLabel={`${a.label}, ${on ? 'guarded' : 'not guarded'}`}
                  accessibilityState={{ checked: on }}
                  style={[
                    s.appRow,
                    {
                      backgroundColor: on ? color.okSoft : color.surface,
                      borderColor: on ? color.okBorder : color.line,
                    },
                  ]}
                >
                  <View
                    style={[
                      s.checkbox,
                      {
                        borderColor: on ? color.ok : color.line,
                        backgroundColor: on ? color.ok : 'transparent',
                      },
                    ]}
                  >
                    {on && <Text style={{ color: color.onSignal, fontSize: 13, fontWeight: '700' }}>✓</Text>}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.appTitle}>{a.label}</Text>
                    <Small numberOfLines={1}>{a.packageName}</Small>
                  </View>
                </Pressable>
              );
            })}
        </>
      )}
    </Screen>
  );
}

function Stepper({ text, onPress, label }: { text: string; onPress: () => void; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [s.stepperBtn, { opacity: pressed ? 0.72 : 1 }]}
    >
      <Text style={s.stepperText}>{text}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  segmentWrap: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: color.surface,
    padding: 4,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.line,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  segmentActive: {
    backgroundColor: color.raised,
    borderWidth: 1,
    borderColor: color.line,
  },
  segmentText: {
    fontFamily: font.semibold,
    fontSize: 14,
    color: color.muted,
  },
  segmentTextActive: {
    color: color.moon,
  },
  cardTitle: {
    fontFamily: font.semibold,
    color: color.text,
    fontSize: 17,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  stepperBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: color.raised,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperText: {
    color: color.moon,
    fontSize: 24,
    fontWeight: '600',
  },
  limitValue: {
    color: color.text,
    fontSize: 26,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  searchInput: {
    backgroundColor: color.surface,
    color: color.text,
    fontFamily: font.regular,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.line,
    paddingHorizontal: 14,
    paddingVertical: 13,
    minHeight: 48,
    fontSize: 15,
  },
  appRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    minHeight: 58,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appTitle: {
    fontFamily: font.semibold,
    color: color.text,
    fontSize: 16,
  },
});
