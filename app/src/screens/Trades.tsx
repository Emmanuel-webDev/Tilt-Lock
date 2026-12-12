import React from 'react';
import { Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BackHeader, Banner, BottomNav, Card, CoinGeckoBadge, H1, P, ScanningCard, Screen, Small, Tag, usd } from '../components/ui';
import { sampleBannerText } from '../core/sampleState';
import { useTilt } from '../hooks/useTilt';
import type { RootStackParamList } from '../navigation/types';
import { useStore } from '../state/store';
import { color } from '../theme/tokens';

export default function Trades({ navigation }: NativeStackScreenProps<RootStackParamList, 'Trades'>) {
  const { trades, metrics, loading } = useTilt();
  const { demoMode, sampleData } = useStore();
  const sampleBanner = sampleBannerText({ demoMode, sampleData });

  return (
    <Screen footer={<BottomNav active="Trades" onSelect={(tab) => navigation.navigate(tab)} />}>
      <BackHeader label="Home" onPress={() => navigation.navigate('Dashboard')} />
      <H1>Last 24 hours</H1>
      {sampleBanner && <Banner text={sampleBanner} />}
      {loading && !metrics && <ScanningCard label="Loading recent trades…" sublabel="Querying CoinGecko Solana swap history" />}
      {metrics && (
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Small>Net 24h result</Small>
            <Tag label={`${metrics.closedTrades24h} closed`} tone={metrics.net24hUsd < 0 ? 'trip' : 'ok'} />
          </View>
          <Text style={{ color: metrics.net24hUsd < 0 ? color.trip : color.ok, fontSize: 30, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
            {usd(metrics.net24hUsd)}
          </Text>
        </Card>
      )}
      {!loading && trades.length === 0 && (
        <Card>
          <P>No closed trades in the last 24 hours.</P>
        </Card>
      )}
      {trades.map((t) => (
        <Card key={t.txHash + t.mint + t.ts}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: color.text, fontSize: 17, fontWeight: '600' }}>{t.symbol}</Text>
            <Tag label={usd(t.pnlUsd)} tone={t.pnlUsd < 0 ? 'trip' : 'ok'} />
          </View>
          <Small>{new Date(t.ts).toLocaleTimeString()}</Small>
          {t.estimated && <Small>Estimated from your average buy price</Small>}
        </Card>
      ))}
      <CoinGeckoBadge />
    </Screen>
  );
}
