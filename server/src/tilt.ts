import { cached } from './cache.js';
import { fetchWalletPnlTokens, fetchWalletTrades } from './coingecko.js';
import { closeTrades, computeMetrics, parseSwaps } from './metrics.js';
import type { ClosedTrade, Seed, TiltMetrics } from './metrics.js';

export interface TiltSnapshot { metrics: TiltMetrics; closed24h: ClosedTrade[] }

const LOOKBACK_DAYS = 7;
const TTL_MS = 30_000; // CoinGecko caches PnL for 60s; 30s keeps us fresh without hammering.

export function getTiltSnapshot(wallet: string): Promise<TiltSnapshot> {
  return cached(`tilt:${wallet}`, TTL_MS, async () => {
    const now = Date.now();
    const from = new Date(now - LOOKBACK_DAYS * 86_400_000);
    const [rawTrades, tokenStats] = await Promise.all([
      fetchWalletTrades(wallet, from, new Date(now)),
      fetchWalletPnlTokens(wallet).catch(() => []), // seeds are optional; degrade gracefully
    ]);
    const seeds = new Map<string, Seed>();
    for (const t of tokenStats) {
      const avg = Number(t.average_buy_price_usd);
      seeds.set(t.address, { avgBuyUsd: Number.isFinite(avg) ? avg : 0, symbol: t.symbol });
    }
    const swaps = parseSwaps(rawTrades);
    const metrics = computeMetrics(swaps, seeds, now);
    const closed24h = closeTrades(swaps, seeds).closed.filter((c) => c.ts >= now - 86_400_000).reverse();
    return { metrics, closed24h };
  });
}
