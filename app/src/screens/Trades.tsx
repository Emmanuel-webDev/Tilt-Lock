import React from 'react';
import { Text, View } from 'react-native';
import { Banner, CoinGeckoBadge, Card, H1, P, Screen, Small, usd } from '../components/ui';
import { sampleBannerText } from '../core/sampleState';
import { useTilt } from '../hooks/useTilt';
import { useStore } from '../state/store';
import { color } from '../theme/tokens';

export default function Trades() {
  const { trades, metrics } = useTilt();
  const { demoMode, sampleData } = useStore();
  const sampleBanner = sampleBannerText({ demoMode, sampleData });
  return (
    <Screen>
      <H1>Last 24 hours</H1>
      {sampleBanner && <Banner text={sampleBanner} />}
      {metrics && <P>Net result {usd(metrics.net24hUsd)} across {metrics.closedTrades24h} closed trades.</P>}
      {trades.length === 0 && <P>No closed trades in the last 24 hours.</P>}
      {trades.map((t) => (
        <Card key={t.txHash + t.mint + t.ts}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: color.text, fontSize: 17, fontWeight: '600' }}>{t.symbol}</Text>
            <Text style={{ color: t.pnlUsd < 0 ? color.trip : color.ok, fontSize: 17, fontWeight: '700' }}>{usd(t.pnlUsd)}</Text>
          </View>
          <Small>{new Date(t.ts).toLocaleTimeString()} {t.estimated ? '· estimated from your average buy price' : ''}</Small>
        </Card>
      ))}
      <CoinGeckoBadge />
    </Screen>
  );
}
