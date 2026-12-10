import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { isEmptyWalletMetrics, shouldUseSampleData } from '../core/sampleState';
import { evaluate } from '../core/tilt';
import type { ClosedTrade, Evaluation, TiltMetrics } from '../core/types';
import { demoMetrics, demoTrades } from '../demo/sample';
import { useStore } from '../state/store';

const POLL_MS = 60_000;

export interface TiltView {
  metrics: TiltMetrics | null;
  trades: ClosedTrade[];
  evaluation: Evaluation | null;
  loading: boolean;
  error: string | null;
  usingSample: boolean;
  isEmptyWallet: boolean;
  refresh: () => Promise<void>;
}

export function useTilt(): TiltView {
  const wallet = useStore((s) => s.wallet);
  const demoMode = useStore((s) => s.demoMode);
  const sampleData = useStore((s) => s.sampleData);
  const demoTripped = useStore((s) => s.demoTripped);
  const limits = useStore((s) => s.limits);

  const usingSample = shouldUseSampleData({ demoMode, sampleData });

  const [metrics, setMetrics] = useState<TiltMetrics | null>(null);
  const [trades, setTrades] = useState<ClosedTrade[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    if (usingSample) {
      setMetrics(demoMetrics(demoTripped));
      setTrades(demoTrades());
      setError(null);
      return;
    }
    if (!wallet) return;
    setLoading(true);
    try {
      const [m, t] = await Promise.all([api.status(wallet), api.trades(wallet)]);
      if (!alive.current) return;
      setMetrics(m);
      setTrades(t.trades);
      setError(null);
    } catch (e) {
      // Never trip on missing data: keep the last good metrics and say what failed.
      if (alive.current) setError(e instanceof Error ? e.message : 'Could not load your trades.');
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [wallet, usingSample, demoTripped]);

  useEffect(() => {
    alive.current = true;
    void refresh();
    const id = setInterval(() => void refresh(), POLL_MS);
    return () => { alive.current = false; clearInterval(id); };
  }, [refresh]);

  const isEmptyWallet = !usingSample && Boolean(wallet) && isEmptyWalletMetrics(metrics, trades.length);

  return {
    metrics,
    trades,
    evaluation: metrics ? evaluate(metrics, limits) : null,
    loading,
    error,
    usingSample,
    isEmptyWallet,
    refresh,
  };
}
