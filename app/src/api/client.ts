import { API_BASE_URL } from '../config';
import type { ClosedTrade, TiltMetrics } from '../core/types';

export class ApiError extends Error {
  code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}

async function request<T>(path: string, init?: RequestInit, timeoutMs = 15_000): Promise<T> {
  if (!API_BASE_URL) throw new ApiError('no_server', 'Server URL is not configured. Set EXPO_PUBLIC_API_BASE_URL.');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(API_BASE_URL + path, { ...init, signal: ctrl.signal, headers: { 'content-type': 'application/json' } });
    const body = (await res.json()) as { ok: boolean; data?: T; error?: { code: string; message: string } };
    if (!body.ok || body.data === undefined) throw new ApiError(body.error?.code ?? 'error', body.error?.message ?? 'Request failed');
    return body.data;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError('network', 'Could not reach the server. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
}

export interface Holding {
  address: string; symbol: string; name: string; decimals: number;
  amountRaw: string | null; amount: number | null; valueUsd: number;
  liquidityUsd: number | null; h24ChangePct: number | null; exitable: boolean;
}

export interface SwapQuote { outAmount: string; priceImpactPct?: string; outputMint: string; [k: string]: unknown }

const q = (p: Record<string, string | number>) => new URLSearchParams(Object.entries(p).map(([k, v]) => [k, String(v)])).toString();

export const api = {
  status: (wallet: string) => request<TiltMetrics>(`/api/tilt/status?${q({ wallet })}`),
  trades: (wallet: string) => request<{ trades: ClosedTrade[] }>(`/api/tilt/trades?${q({ wallet })}`),
  holdings: (wallet: string) => request<{ holdings: Holding[]; minLiquidityUsd: number }>(`/api/wallet/holdings?${q({ wallet })}`),
  quote: (inputMint: string, outputMint: string, amount: string, slippageBps = 300) =>
    request<SwapQuote>(`/api/swap/quote?${q({ inputMint, outputMint, amount, slippageBps })}`),
  buildSwap: (wallet: string, quoteResponse: SwapQuote) =>
    request<{ swapTransaction: string }>('/api/swap/build', { method: 'POST', body: JSON.stringify({ wallet, quoteResponse }) }),
  seekerChallenge: (wallet: string) => request<{ message: string; proof: string }>(`/api/seeker/challenge?${q({ wallet })}`),
  seekerVerify: (body: { wallet: string; message: string; proof: string; signature: string }) =>
    request<{ isSeeker: boolean }>('/api/seeker/verify', { method: 'POST', body: JSON.stringify(body) }),
};
