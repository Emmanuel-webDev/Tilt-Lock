import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TiltGuard } from '../../modules/tilt-guard';
import { api } from '../api/client';
import type { Holding, SwapQuote } from '../api/client';
import { Banner, Button, Card, CoinGeckoBadge, H1, P, Screen, Small, usd } from '../components/ui';
import { PARK_TARGETS } from '../config';
import { nextMorning } from '../core/time';
import { shouldUseSampleData } from '../core/sampleState';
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

  // Live quotes for the selection. Sample/demo mode skips the router.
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
      syncGuard();
      TiltGuard.goHome();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The swap did not go through. Nothing was sent.');
    } finally { setBusy(false); }
  };

  return (
    <Screen>
      <H1>Park your funds</H1>
      <P>Swap your long-tail tokens into one safer asset. You sign every swap in your wallet.</P>
      {usingSample && <Banner text={demoMode ? 'Demo mode: sample holdings, no transaction will be sent.' : 'Sample data loaded: sample holdings, no transaction will be sent.'} />}
      {error && <Banner tone="trip" text={error} />}

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {PARK_TARGETS.map((t) => (
          <Pressable key={t.mint} onPress={() => setTarget(t)} accessibilityRole="button" accessibilityState={{ selected: t.mint === target.mint }}
            style={{ flex: 1, padding: 12, borderRadius: radius.md, alignItems: 'center', backgroundColor: t.mint === target.mint ? color.accent : color.raised }}>
            <Text style={{ color: t.mint === target.mint ? color.onSignal : color.text, fontWeight: '700' }}>{t.symbol}</Text>
          </Pressable>
        ))}
      </View>

      {loading && <P>Loading your holdings…</P>}
      {!loading && holdings.length === 0 && <P>No long-tail holdings found to park.</P>}
      {holdings.map((h) => {
        const on = picked.includes(h.address);
        return (
          <Pressable key={h.address} disabled={!h.exitable} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: !h.exitable }}
            onPress={() => setPicked(on ? picked.filter((p) => p !== h.address) : [...picked, h.address])}>
            <Card style={{ opacity: h.exitable ? 1 : 0.55, borderColor: on ? color.accent : color.line }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: color.text, fontSize: 17, fontWeight: '600' }}>{h.symbol || h.address.slice(0, 4)}</Text>
                <Text style={{ color: color.text }}>{usd(h.valueUsd)}</Text>
              </View>
              {h.exitable
                ? <Small>Pool liquidity {h.liquidityUsd !== null ? usd(h.liquidityUsd) : 'unknown'}</Small>
                : <Small style={{ color: color.warn }}>Too thin to exit safely. The pool is too small for this position.</Small>}
              {on && !usingSample && quotes[h.address] === 'error' && <Small style={{ color: color.trip }}>No route found for this token.</Small>}
            </Card>
          </Pressable>
        );
      })}

      {!usingSample && picked.length > 0 && <P>Estimated you receive about {totalOut.toLocaleString('en-US', { maximumFractionDigits: 4 })} {target.symbol}. Final amount can differ with price movement.</P>}
      <Button label={`Park into ${target.symbol}`} onPress={park} loading={busy} disabled={!ready} />
      <Button label="Not now" kind="quiet" onPress={() => navigation.goBack()} />
      <CoinGeckoBadge />
    </Screen>
  );
}
