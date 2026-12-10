import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Banner, Button, Card, CoinGeckoBadge, H1, P, Screen, Small, Stat, usd } from '../components/ui';
import { TiltDial } from '../components/TiltDial';
import { sampleBannerText } from '../core/sampleState';
import { useTilt } from '../hooks/useTilt';
import type { RootStackParamList } from '../navigation/types';
import { syncGuard } from '../state/guardSync';
import { effectiveSeeker, useStore } from '../state/store';
import { color, levelColor } from '../theme/tokens';

const CHIP = { ok: 'Within limits', warn: 'Close to a limit', tripped: 'Limit crossed' } as const;

export default function Dashboard({ navigation }: NativeStackScreenProps<RootStackParamList, 'Dashboard'>) {
  const { metrics, evaluation, loading, error, usingSample, isEmptyWallet, refresh } = useTilt();
  const { demoMode, sampleData, demoTripped, setSampleData, setDemoTripped, settleLimits, limits, pending } = useStore();
  const seeker = useStore(effectiveSeeker);
  const sampleBanner = sampleBannerText({ demoMode, sampleData });

  useEffect(() => { settleLimits(); }, [settleLimits]);
  useEffect(() => { syncGuard(); }, [demoTripped, demoMode, sampleData]);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <H1>TiltLock</H1>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          {seeker && <Small style={{ color: color.accent }}>Seeker</Small>}
          <Pressable onPress={() => navigation.navigate('Settings')} accessibilityRole="button" accessibilityLabel="Settings"><Text style={{ color: color.accent, fontSize: 16 }}>Settings</Text></Pressable>
        </View>
      </View>

      {sampleBanner && <Banner text={sampleBanner} />}
      {error && !usingSample && <Banner tone="trip" text={`${error} Showing your last known numbers.`} />}

      {isEmptyWallet ? (
        <Card>
          <Text style={{ color: color.text, fontSize: 18, fontWeight: '700' }}>No trades found for this wallet yet</Text>
          <P>Your wallet is connected and guarded. Load sample data to preview tilt detection and test the overlay.</P>
          <Button label="Load sample data" onPress={() => setSampleData(true)} />
        </Card>
      ) : evaluation && metrics ? (
        <>
          <View style={{ alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 14, borderRadius: 99, backgroundColor: color.surface, borderWidth: 1, borderColor: levelColor[evaluation.level] }}>
            <Small style={{ color: levelColor[evaluation.level] }}>{CHIP[evaluation.level]}</Small>
          </View>
          <TiltDial pressure={evaluation.pressure} level={evaluation.level} />
          {evaluation.reasons.map((r) => <P key={r} style={{ textAlign: 'center', color: color.text }}>{r}</P>)}
          <Card>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Stat label="Lost in 24h" value={usd(metrics.loss24hUsd)} tint={metrics.loss24hUsd >= limits.lossUsd ? color.trip : undefined} />
              <Stat label="Losing streak" value={`${metrics.losingStreak}`} />
              <Stat label="Swaps last hour" value={`${metrics.tradesLast60m}`} />
            </View>
            {metrics.worst && <Small>Worst: {metrics.worst.symbol} at {usd(metrics.worst.pnlUsd)}</Small>}
            {metrics.estimated && <Small>Some figures use your average buy price, so they are estimates.</Small>}
            {metrics.unpricedSells24h > 0 && <Small>{metrics.unpricedSells24h} sells could not be priced and are left out.</Small>}
          </Card>
        </>
      ) : loading ? (
        <P>Loading your trades…</P>
      ) : (
        <Card>
          <Text style={{ color: color.text, fontSize: 18, fontWeight: '700' }}>No trades found for this wallet yet</Text>
          <P>Pull to refresh or load sample data to test tilt detection while your wallet stays connected.</P>
          <Button label="Load sample data" onPress={() => setSampleData(true)} />
        </Card>
      )}

      {pending && <Banner text="A looser limit is waiting to apply." />}
      <Button label="See trades" kind="secondary" onPress={() => navigation.navigate('Trades')} />
      <Button label="Refresh" kind="quiet" onPress={() => void refresh()} loading={loading} />
      {usingSample && (
        <Button label={demoTripped ? 'Stop simulating tilt' : 'Simulate tilt'} kind={demoTripped ? 'secondary' : 'danger'} onPress={() => setDemoTripped(!demoTripped)} />
      )}
      {sampleData && !demoMode && (
        <Button label="Use live wallet data" kind="quiet" onPress={() => setSampleData(false)} />
      )}
      <CoinGeckoBadge />
    </Screen>
  );
}
