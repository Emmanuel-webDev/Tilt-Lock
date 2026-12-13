import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Banner, BottomNav, BrandMark, Button, Card, CoinGeckoBadge, H1, LivePulse, P, ScanningCard, Screen, Small, Stat, Tag, usd } from '../components/ui';
import { TiltDial } from '../components/TiltDial';
import { formatCountdown, getGreeting } from '../core/copy';
import { sampleBannerText } from '../core/sampleState';
import { useNow } from '../hooks/useNow';
import { useTilt } from '../hooks/useTilt';
import type { RootStackParamList } from '../navigation/types';
import { syncGuard } from '../state/guardSync';
import { effectiveSeeker, useStore } from '../state/store';
import { color, radius } from '../theme/tokens';

const CHIP = { ok: 'Within limits', warn: 'Close to a limit', tripped: 'Limit crossed' } as const;
const CHIP_TONE = { ok: 'ok', warn: 'warn', tripped: 'trip' } as const;

export default function Dashboard({ navigation }: NativeStackScreenProps<RootStackParamList, 'Dashboard'>) {
  const { metrics, evaluation, loading, error, usingSample, isEmptyWallet, refresh } = useTilt();
  const { demoMode, sampleData, demoTripped, lockoutUntil, setSampleData, setDemoTripped, settleLimits, limits, pending, watched } = useStore();
  const seeker = useStore(effectiveSeeker);
  const now = useNow(60_000);
  const greeting = getGreeting(now);
  const lockedOut = now.getTime() < lockoutUntil;
  const sampleBanner = sampleBannerText({ demoMode, sampleData });

  useEffect(() => { settleLimits(); }, [settleLimits]);
  useEffect(() => { syncGuard(); }, [demoTripped, demoMode, sampleData]);

  return (
    <Screen footer={<BottomNav active="Dashboard" onSelect={(tab) => navigation.navigate(tab)} />}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <BrandMark size={36} />
          <View>
            <H1 style={{ fontSize: 22, lineHeight: 26 }}>{greeting}</H1>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <LivePulse tone={loading ? color.warn : evaluation?.level === 'tripped' ? color.trip : color.ok} size={7} />
              <Small>{loading ? 'Scanning onchain…' : `Guarding ${watched.length} app${watched.length === 1 ? '' : 's'}`}</Small>
            </View>
          </View>
        </View>
        {seeker && <Tag label="Seeker" tone="ok" />}
      </View>

      {sampleBanner && <Banner text={sampleBanner} />}
      {lockedOut && <Banner tone="warn" text={`Locked out · ${formatCountdown(now.getTime(), lockoutUntil)}`} />}
      {error && !usingSample && <Banner tone="trip" text={`${error} Showing your last known numbers.`} />}

      {loading && !metrics ? (
        <ScanningCard label="Scanning wallet trades…" sublabel="Fetching 7-day swaps and PnL via CoinGecko API" />
      ) : isEmptyWallet ? (
        <Card style={{ gap: 12 }}>
          <Tag label="Wallet connected" tone="ok" />
          <Text style={{ color: color.text, fontSize: 20, fontWeight: '700', letterSpacing: -0.4 }}>
            No trades found for this wallet yet
          </Text>
          <P>Your wallet is connected and guarded. Load sample data to preview tilt detection and test the overlay.</P>
          <Button label="Load sample data" onPress={() => setSampleData(true)} />
        </Card>
      ) : evaluation && metrics ? (
        <>
          <Card style={{ alignItems: 'center', paddingTop: 20, paddingBottom: 14 }}>
            <Tag label={CHIP[evaluation.level]} tone={CHIP_TONE[evaluation.level]} />
            <TiltDial pressure={evaluation.pressure} level={evaluation.level} />
            {evaluation.reasons.map((r) => (
              <P key={r} style={{ textAlign: 'center', color: color.text, fontWeight: '600' }}>{r}</P>
            ))}
          </Card>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Stat label="Lost 24h" value={usd(metrics.loss24hUsd)} tint={metrics.loss24hUsd >= limits.lossUsd ? color.trip : undefined} />
            <Stat label="Streak" value={`${metrics.losingStreak}`} />
            <Stat label="Swaps/hr" value={`${metrics.tradesLast60m}`} />
          </View>

          {(metrics.worst || metrics.estimated || metrics.unpricedSells24h > 0) && (
            <Card style={{ gap: 6 }}>
              {metrics.worst && <Small style={{ color: color.text, fontWeight: '600' }}>Worst trade: {metrics.worst.symbol} at {usd(metrics.worst.pnlUsd)}</Small>}
              {metrics.estimated && <Small>Some figures use your average buy price, so they are estimates.</Small>}
              {metrics.unpricedSells24h > 0 && <Small>{metrics.unpricedSells24h} sells could not be priced and are left out.</Small>}
            </Card>
          )}
        </>
      ) : (
        <Card style={{ gap: 12 }}>
          <Text style={{ color: color.text, fontSize: 20, fontWeight: '700' }}>No trades found for this wallet yet</Text>
          <P>Refresh or load sample data to test tilt detection while your wallet stays connected.</P>
          <Button label="Load sample data" onPress={() => setSampleData(true)} />
        </Card>
      )}

      {pending && <Banner text="A looser limit is waiting to apply." />}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Pressable
          onPress={() => navigation.navigate('WatchedApps')}
          accessibilityRole="button"
          style={({ pressed }) => ({
            flex: 1,
            backgroundColor: color.surface,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: color.line,
            padding: 14,
            gap: 4,
            opacity: pressed ? 0.78 : 1,
          })}
        >
          <Small>Guarded apps</Small>
          <Text style={{ color: color.text, fontSize: 17, fontWeight: '700' }}>{watched.length} selected</Text>
        </Pressable>
        <Pressable
          onPress={() => navigation.navigate('Limits')}
          accessibilityRole="button"
          style={({ pressed }) => ({
            flex: 1,
            backgroundColor: color.surface,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: color.line,
            padding: 14,
            gap: 4,
            opacity: pressed ? 0.78 : 1,
          })}
        >
          <Small>24h loss limit</Small>
          <Text style={{ color: color.text, fontSize: 17, fontWeight: '700' }}>{usd(limits.lossUsd)}</Text>
        </Pressable>
      </View>

      <View style={{ gap: 10 }}>
        {usingSample && (
          <Button
            label={demoTripped ? 'Stop simulating tilt' : 'Simulate tilt'}
            kind={demoTripped ? 'secondary' : 'danger'}
            onPress={() => setDemoTripped(!demoTripped)}
          />
        )}
        <Button label={loading ? 'Scanning…' : 'Refresh'} kind="secondary" onPress={() => void refresh()} loading={loading} />
        {sampleData && !demoMode && (
          <Button label="Use live wallet data" kind="quiet" onPress={() => setSampleData(false)} />
        )}
      </View>

      <CoinGeckoBadge />
    </Screen>
  );
}
