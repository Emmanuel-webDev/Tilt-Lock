import { HttpError, readEnv, requireEnv } from './env.js';

export interface RawTrade {
  id: string;
  attributes: {
    block_timestamp: string;
    tx_hash: string;
    kind: string;
    from_token_address: string;
    to_token_address: string;
    from_token_amount: string;
    to_token_amount: string;
    price_from_in_usd: string | null;
    price_to_in_usd: string | null;
    volume_in_usd: string | null;
    is_anomalous?: boolean;
  };
}

export interface PnlTokenStat {
  address: string;
  symbol: string;
  name: string;
  realized_pnl_usd: string;
  average_buy_price_usd: string;
}

async function cg<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const env = readEnv();
  const key = requireEnv(env.coingeckoKey, 'COINGECKO_API_KEY');
  const url = new URL(env.coingeckoBase + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v));

  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12_000);
    try {
      const res = await fetch(url, { headers: { 'x-cg-pro-api-key': key, accept: 'application/json' }, signal: ctrl.signal });
      if (res.status === 429 || res.status >= 500) {
        lastErr = new HttpError(502, 'upstream_unavailable', `CoinGecko responded ${res.status}`);
        await new Promise((r) => setTimeout(r, 400 * 2 ** attempt));
        continue;
      }
      if (res.status === 401 || res.status === 403) throw new HttpError(502, 'upstream_auth', 'CoinGecko key rejected or plan lacks access');
      if (!res.ok) throw new HttpError(502, 'upstream_error', `CoinGecko responded ${res.status}`);
      return (await res.json()) as T;
    } catch (err) {
      if (err instanceof HttpError) throw err;
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
  }
  if (lastErr instanceof HttpError) throw lastErr;
  throw new HttpError(504, 'upstream_timeout', 'CoinGecko did not respond in time');
}

const iso = (d: Date) => d.toISOString().slice(0, 16); // YYYY-MM-DDTHH:MM (documented format)

/** Wallet trades for a window (max 30 days per CoinGecko), following cursors up to maxPages. */
export async function fetchWalletTrades(wallet: string, from: Date, to: Date, maxPages = 5): Promise<RawTrade[]> {
  const out: RawTrade[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < maxPages; page++) {
    const res = await cg<{ data: RawTrade[]; meta?: { next_cursor: string | null } }>(
      `/onchain/networks/solana/wallets/${wallet}/trades`,
      { from: iso(from), to: iso(to), per_page: 300, cursor },
    );
    out.push(...res.data);
    cursor = res.meta?.next_cursor ?? undefined;
    if (!cursor) break;
  }
  return out;
}

/** All-time per-token stats. Used only to seed cost basis for tokens bought before the window. */
export async function fetchWalletPnlTokens(wallet: string): Promise<PnlTokenStat[]> {
  const res = await cg<{ data: { attributes: { token_stats?: PnlTokenStat[] } } }>(
    `/onchain/wallets/${wallet}/pnl`,
    { networks: 'solana', per_page: 300 },
  );
  return res.data.attributes.token_stats ?? [];
}

export interface Holding {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  amountRaw: string | null;
  amount: number | null;
  valueUsd: number;
  liquidityUsd: number | null;
  h24ChangePct: number | null;
}

type Loose = Record<string, unknown>;
const num = (v: unknown): number | null =>
  v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null;
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Tolerant normalizer: balance field names are confirmed against a live response in the smoke test. */
export function normalizeHolding(h: Loose): Holding | null {
  const address = str(h.address) || str(h.token_address);
  if (!address) return null;
  const decimals = num(h.decimals) ?? 0;
  const rawStr = str(h.amount_raw) || str(h.balance_raw);
  const normalized = num(h.amount) ?? num(h.balance) ?? num(h.normalized_amount);
  const amount = normalized ?? (rawStr ? Number(rawStr) / 10 ** decimals : null);
  const amountRaw = rawStr || (amount !== null ? BigInt(Math.floor(amount * 10 ** decimals)).toString() : null);
  return {
    address,
    symbol: str(h.symbol),
    name: str(h.name),
    decimals,
    amountRaw,
    amount,
    valueUsd: num(h.value_usd) ?? 0,
    liquidityUsd: num(h.total_reserve_in_usd),
    h24ChangePct: num(h.h24_price_change_percentage),
  };
}

export async function fetchHoldings(wallet: string): Promise<Holding[]> {
  const res = await cg<{ data: { attributes: { balances?: Loose[] } } }>(
    `/onchain/wallets/${wallet}/balances`,
    { networks: 'solana' },
  );
  return (res.data.attributes.balances ?? []).map(normalizeHolding).filter((h): h is Holding => h !== null);
}

export async function fetchTokenInfo(mint: string): Promise<unknown> {
  return cg(`/onchain/networks/solana/tokens/${mint}/info`);
}
