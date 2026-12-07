import type { ClosedTrade, TiltMetrics } from '../core/types';
import type { Holding } from '../api/client';

// Clearly labelled sample data so a judge with an empty wallet can still see the whole flow.
const now = () => Date.now();

export function demoMetrics(tripped: boolean): TiltMetrics {
  return tripped
    ? {
        asOf: now(), loss24hUsd: 63.4, net24hUsd: -63.4, losingStreak: 5, tradesLast60m: 9,
        closedTrades24h: 8, unpricedSells24h: 0, estimated: false,
        worst: { mint: 'demo-bonkx', symbol: 'BONKX', pnlUsd: -31.2 },
        byToken: [
          { mint: 'demo-bonkx', symbol: 'BONKX', pnlUsd: -31.2 },
          { mint: 'demo-pepeai', symbol: 'PEPEAI', pnlUsd: -19.8 },
          { mint: 'demo-wifz', symbol: 'WIFZ', pnlUsd: -12.4 },
        ],
      }
    : {
        asOf: now(), loss24hUsd: 18.2, net24hUsd: -18.2, losingStreak: 2, tradesLast60m: 3,
        closedTrades24h: 4, unpricedSells24h: 0, estimated: false,
        worst: { mint: 'demo-bonkx', symbol: 'BONKX', pnlUsd: -14.1 },
        byToken: [{ mint: 'demo-bonkx', symbol: 'BONKX', pnlUsd: -14.1 }],
      };
}

export function demoTrades(): ClosedTrade[] {
  const t = now();
  const rows: [string, number, number][] = [
    ['BONKX', -31.2, 12], ['PEPEAI', -19.8, 25], ['WIFZ', -12.4, 41],
    ['BONKX', 4.1, 63], ['MOONY', -6.9, 85], ['PEPEAI', 3.4, 140],
  ];
  return rows.map(([symbol, pnlUsd, minAgo], i) => ({
    ts: t - minAgo * 60_000, txHash: `demo${i}`, mint: `demo-${symbol.toLowerCase()}`, symbol,
    pnlUsd, proceedsUsd: Math.abs(pnlUsd) * 3, estimated: false,
  }));
}

export function demoHoldings(): Holding[] {
  return [
    { address: 'demo-bonkx', symbol: 'BONKX', name: 'Bonk X (sample)', decimals: 6, amountRaw: '1500000000', amount: 1500, valueUsd: 212, liquidityUsd: 480_000, h24ChangePct: -22, exitable: true },
    { address: 'demo-moony', symbol: 'MOONY', name: 'Moony (sample)', decimals: 6, amountRaw: '90000000', amount: 90, valueUsd: 38, liquidityUsd: 2_400, h24ChangePct: -41, exitable: false },
  ];
}
