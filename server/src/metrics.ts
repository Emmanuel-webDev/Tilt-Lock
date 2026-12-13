// Pure tilt-metric computation. No I/O, fully unit-tested.
//
// Cost basis rule (documented, because CoinGecko's PnL endpoint is all-time only):
//   1. If the token was bought inside the fetched window before the sale, use the
//      quantity-weighted average of those window buys.
//   2. Otherwise fall back to the all-time average buy price from the PnL endpoint
//      and mark the result `estimated`.
//   3. Otherwise the sale is "unpriced" and excluded from loss and streak figures.
// SOL and stablecoins are treated as cash: swapping them is not a trading result.

export const WSOL = 'So11111111111111111111111111111111111111112';
export const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const USDT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';
export const QUOTE_MINTS: ReadonlySet<string> = new Set([WSOL, USDC, USDT]);

export interface Swap {
  ts: number;
  txHash: string;
  fromMint: string;
  toMint: string;
  fromAmount: number;
  toAmount: number;
  fromPriceUsd: number | null;
  toPriceUsd: number | null;
}

export interface RawSwapInput {
  attributes: {
    block_timestamp: string;
    tx_hash: string;
    from_token_address: string;
    to_token_address: string;
    from_token_amount: string;
    to_token_amount: string;
    price_from_in_usd: string | null;
    price_to_in_usd: string | null;
    is_anomalous?: boolean;
  };
}

export interface ClosedTrade {
  ts: number;
  txHash: string;
  mint: string;
  symbol: string;
  pnlUsd: number;
  proceedsUsd: number;
  estimated: boolean;
}

export interface TiltMetrics {
  asOf: number;
  loss24hUsd: number;
  net24hUsd: number;
  losingStreak: number;
  tradesLast60m: number;
  closedTrades24h: number;
  unpricedSells24h: number;
  estimated: boolean;
  worst: { mint: string; symbol: string; pnlUsd: number } | null;
  byToken: { mint: string; symbol: string; pnlUsd: number }[];
}

export interface Seed { avgBuyUsd: number; symbol: string }

const n = (v: string | null | undefined): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
};

export function parseSwaps(raw: RawSwapInput[]): Swap[] {
  const swaps: Swap[] = [];
  for (const r of raw) {
    const a = r.attributes;
    if (a.is_anomalous) continue;
    const ts = Date.parse(a.block_timestamp);
    const fromAmount = n(a.from_token_amount);
    const toAmount = n(a.to_token_amount);
    if (!Number.isFinite(ts) || fromAmount === null || toAmount === null) continue;
    swaps.push({
      ts, txHash: a.tx_hash,
      fromMint: a.from_token_address, toMint: a.to_token_address,
      fromAmount, toAmount,
      fromPriceUsd: n(a.price_from_in_usd), toPriceUsd: n(a.price_to_in_usd),
    });
  }
  return swaps.sort((x, y) => x.ts - y.ts);
}

export function closeTrades(swaps: Swap[], seeds: Map<string, Seed>): { closed: ClosedTrade[]; unpriced: { ts: number }[] } {
  const buys = new Map<string, { qty: number; cost: number }>();
  const closed: ClosedTrade[] = [];
  const unpriced: { ts: number }[] = [];
  const symbolOf = (mint: string) => seeds.get(mint)?.symbol ?? mint.slice(0, 4);

  for (const s of swaps) {
    const fromUsd = s.fromPriceUsd !== null ? s.fromAmount * s.fromPriceUsd : null;
    const toUsd = s.toPriceUsd !== null ? s.toAmount * s.toPriceUsd : null;

    // Sell side first (a token-to-token swap sells one token and buys another).
    if (!QUOTE_MINTS.has(s.fromMint)) {
      const proceeds = fromUsd ?? toUsd;
      const held = buys.get(s.fromMint);
      let basis: number | null = null;
      let estimated = false;
      if (held && held.qty > 0) basis = held.cost / held.qty;
      else if (seeds.has(s.fromMint) && seeds.get(s.fromMint)!.avgBuyUsd > 0) {
        basis = seeds.get(s.fromMint)!.avgBuyUsd;
        estimated = true;
      }
      if (proceeds === null || basis === null) {
        unpriced.push({ ts: s.ts });
      } else {
        closed.push({
          ts: s.ts, txHash: s.txHash, mint: s.fromMint, symbol: symbolOf(s.fromMint),
          pnlUsd: proceeds - basis * s.fromAmount, proceedsUsd: proceeds, estimated,
        });
        if (held && held.qty > 0) {
          const sold = Math.min(held.qty, s.fromAmount);
          const avg = held.cost / held.qty;
          held.qty -= sold;
          held.cost -= avg * sold;
        }
      }
    }

    if (!QUOTE_MINTS.has(s.toMint)) {
      const cost = toUsd ?? fromUsd;
      if (cost !== null) {
        const h = buys.get(s.toMint) ?? { qty: 0, cost: 0 };
        h.qty += s.toAmount;
        h.cost += cost;
        buys.set(s.toMint, h);
      }
    }
  }
  return { closed, unpriced };
}

export function computeMetrics(swaps: Swap[], seeds: Map<string, Seed>, now: number): TiltMetrics {
  const { closed, unpriced } = closeTrades(swaps, seeds);
  const dayAgo = now - 24 * 3600_000;
  const hourAgo = now - 3600_000;

  const day = closed.filter((c) => c.ts >= dayAgo && c.ts <= now);
  const net = day.reduce((sum, c) => sum + c.pnlUsd, 0);

  let streak = 0;
  for (let i = closed.length - 1; i >= 0; i--) {
    if (closed[i]!.ts > now) continue;
    if (closed[i]!.pnlUsd < 0) streak++;
    else break;
  }

  const isQuoteOnly = (s: Swap) => QUOTE_MINTS.has(s.fromMint) && QUOTE_MINTS.has(s.toMint);
  const recentTx = new Set(
    swaps.filter((s) => s.ts >= hourAgo && s.ts <= now && !isQuoteOnly(s)).map((s) => s.txHash),
  );

  const perToken = new Map<string, { symbol: string; pnlUsd: number }>();
  for (const c of day) {
    const cur = perToken.get(c.mint) ?? { symbol: c.symbol, pnlUsd: 0 };
    cur.pnlUsd += c.pnlUsd;
    perToken.set(c.mint, cur);
  }
  const byToken = [...perToken.entries()]
    .map(([mint, v]) => ({ mint, symbol: v.symbol, pnlUsd: v.pnlUsd }))
    .sort((a, b) => a.pnlUsd - b.pnlUsd)
    .slice(0, 5);
  const worst = byToken[0] && byToken[0].pnlUsd < 0 ? byToken[0] : null;

  return {
    asOf: now,
    loss24hUsd: Math.max(0, -net),
    net24hUsd: net,
    losingStreak: streak,
    tradesLast60m: recentTx.size,
    closedTrades24h: day.length,
    unpricedSells24h: unpriced.filter((u) => u.ts >= dayAgo).length,
    estimated: day.some((c) => c.estimated),
    worst,
    byToken,
  };
}
