import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TiltGuard } from '../../modules/tilt-guard';
import { api } from '../api/client';
import type { Holding, SwapQuote } from '../api/client';
import { BackHeader, Banner, BottomNav, Button, Card, CoinGeckoBadge, H1, LivePulse, P, ScanningCard, Screen, Small, usd } from '../components/ui';
import { PARK_TARGETS } from '../config';
import { hapticSuccess } from '../core/haptics';
import { shouldUseSampleData } from '../core/sampleState';
import { nextMorning } from '../core/time';
import { demoHoldings } from '../demo/sample';
import type { RootStackParamList } from '../navigation/types';
import { syncGuard } from '../state/guardSync';
import { useStore } from '../state/store';
import { color, radius } from '../theme/tokens';
import { signAndSend } from '../wallet/mwa';

type Target = (typeof PARK_TARGETS)[number];

export default function Park({ navigation }: NativeStackScreenProps<RootStackParamList, 'Park'>) {
  const { wallet, authToken, demoMode, sampleData, setLockout, logEvent } = useStore();
  const usingSample = shouldUseSampleData({ demoMode, sampleData });
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [target, setTarget] = useState<Target>(PARK_TARGETS[0]);
  const [quotes, setQuotes] = useState<Record<string, SwapQuote | 'error'>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const list = usingSample ? demoHoldings() : wallet ? (await api.holdings(wallet)).holdings : [];
        setHoldings(list);
        setPicked(list.filter((h) => h.exitable).map((h) => h.address));
      } catch (e) { setError(e instanceof Error ? e.message : 'Could not load your holdings.'); }
      finally { setLoading(false); }
    })();
  }, [usingSample, wallet]);

  useEffect(() => {
    if (usingSample) return;
    let cancelled = false;
    setQuotes({});
    picked.forEach(async (mint) => {
      const h = holdings.find((x) => x.address === mint);
      if (!h?.amountRaw) return;
      try {
        const q = await api.quote(mint, target.mint, h.amountRaw);
        if (!cancelled) setQuotes((p) => ({ ...p, [mint]: q }));
      } catch { if (!cancelled) setQuotes((p) => ({ ...p, [mint]: 'error' })); }
    });
    return () => { cancelled = true; };
  }, [picked, target, holdings, usingSample]);

  const quoting = !usingSample && picked.some((m) => quotes[m] === undefined);

  const totalOut = useMemo(() => {
    let sum = 0;
    for (const q of Object.values(quotes)) if (q !== 'error') sum += Number(q.outAmount) / 10 ** target.decimals;
    return sum;
  }, [quotes, target]);

  const ready = picked.length > 0 && (usingSample || picked.every((m) => quotes[m] && quotes[m] !== 'error'));

  const park = async () => {
    setBusy(true); setError(null);
    try {
      if (!usingSample) {
        if (!wallet || !authToken) throw new Error('Connect your wallet first.');
        const txs: string[] = [];
        for (const m of picked) {
          const q = quotes[m];
          if (!q || q === 'error') throw new Error('A quote is missing. Wait a moment and try again.');
          txs.push((await api.buildSwap(wallet, q)).swapTransaction);
        }
        await signAndSend({ address: wallet, authToken }, txs);
      }
      const until = nextMorning();
      setLockout(until);
      logEvent('parked', `${usingSample ? '(sample) ' : ''}Parked ${picked.length} token(s) into ${target.symbol}`);
      void hapticSuccess();
      syncGuard();
      TiltGuard.goHome();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The swap did not go through. Nothing was sent.');
    } finally { setBusy(false); }
  };

  return (
    <Screen footer={<BottomNav active="Park" onSelect={(tab) => navigation.navigate(tab)} />}>
      <BackHeader label="Back" onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Dashboard'))} />
      <H1>Park your funds</H1>
      <P>Swap long-tail tokens into one safer asset via Jupiter. You review and sign every swap in your wallet.</P>
      {usingSample && (
        <Banner text={demoMode ? 'Demo mode: sample holdings, no transaction will be sent.' : 'Sample data loaded: sample holdings, no transaction will be sent.'} />
      )}
      {error && <Banner tone="trip" text={error} />}

      <View style={{ flexDirection: 'row', gap: 6, backgroundColor: color.raised, padding: 4, borderRadius: radius.md, borderWidth: 1, borderColor: color.line }}>
        {PARK_TARGETS.map((t) => {
          const active = t.mint === target.mint;
          return (
            <Pressable
              key={t.mint}
              onPress={() => setTarget(t)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={{
                flex: 1,
                paddingVertical: 10,
                borderRadius: radius.sm,
                alignItems: 'center',
                backgroundColor: active ? color.accent : 'transparent',
              }}
            >
              <Text style={{ color: active ? color.onSignal : color.text, fontWeight: '600', fontSize: 14 }}>{t.symbol}</Text>
            </Pressable>
          );
        })}
      </View>

      {loading && <ScanningCard label="Scanning token holdings…" sublabel="Checking balances and pool liquidity via CoinGecko" />}
      {!loading && holdings.length === 0 && (
        <Card><P>No long-tail holdings found to park.</P></Card>
      )}
      {holdings.map((h) => {
        const on = picked.includes(h.address);
        return (
          <Pressable
            key={h.address}
            disabled={!h.exitable}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on, disabled: !h.exitable }}
            onPress={() => setPicked(on ? picked.filter((p) => p !== h.address) : [...picked, h.address])}
          >
            <Card style={{ opacity: h.exitable ? 1 : 0.55, borderColor: on ? color.okBorder : color.line, backgroundColor: on ? color.okSoft : color.surface }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: color.text, fontSize: 17, fontWeight: '600' }}>{h.symbol || h.address.slice(0, 4)}</Text>
                <Text style={{ color: color.text, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{usd(h.valueUsd)}</Text>
              </View>
              {h.exitable
                ? <Small>Pool liquidity {h.liquidityUsd !== null ? usd(h.liquidityUsd) : 'unknown'}</Small>
                : <Small style={{ color: color.warnInk }}>Too thin to exit safely. Pool liquidity is too small for this position.</Small>}
              {on && !usingSample && quotes[h.address] === 'error' && <Small style={{ color: color.tripInk }}>No Jupiter route found for this token.</Small>}
            </Card>
          </Pressable>
        );
      })}

      {quoting && (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <LivePulse tone={color.ok} size={8} />
          <Small style={{ color: color.text, fontWeight: '600' }}>Fetching live Jupiter routes…</Small>
        </Card>
      )}

      {!usingSample && !quoting && picked.length > 0 && (
        <Card>
          <Small>Estimated receive</Small>
          <Text style={{ color: color.text, fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
            ~{totalOut.toLocaleString('en-US', { maximumFractionDigits: 4 })} {target.symbol}
          </Text>
          <Small>Final amount can differ with price movement.</Small>
        </Card>
      )}

      <Button label={`Park into ${target.symbol}`} onPress={park} loading={busy} disabled={!ready} />
      <Button label="Not now" kind="quiet" onPress={() => navigation.goBack()} />
      <CoinGeckoBadge />
    </Screen>
  );
}
