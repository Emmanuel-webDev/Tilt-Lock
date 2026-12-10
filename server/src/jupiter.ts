import { HttpError, readEnv } from './env.js';
import { USDC, WSOL } from './metrics.js';

export const SKR = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3';
// Parking targets are allow-listed so the endpoint cannot be used as an open swap proxy.
export const PARK_TARGETS: ReadonlySet<string> = new Set([USDC, WSOL, SKR]);

async function jup<T>(path: string, init?: RequestInit): Promise<T> {
  const env = readEnv();
  const headers: Record<string, string> = { accept: 'application/json', 'content-type': 'application/json' };
  if (env.jupiterKey) headers['x-api-key'] = env.jupiterKey;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12_000);
  try {
    const res = await fetch(env.jupiterBase + path, { ...init, headers, signal: ctrl.signal });
    if (!res.ok) throw new HttpError(502, 'swap_unavailable', `Swap router responded ${res.status}`);
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(504, 'swap_timeout', 'Swap router did not respond in time');
  } finally {
    clearTimeout(timer);
  }
}

export function quote(inputMint: string, outputMint: string, amount: string, slippageBps: number) {
  const q = new URLSearchParams({ inputMint, outputMint, amount, slippageBps: String(slippageBps) });
  return jup<Record<string, unknown>>(`/quote?${q}`);
}

export function buildSwap(quoteResponse: unknown, userPublicKey: string) {
  return jup<{ swapTransaction: string }>('/swap', {
    method: 'POST',
    body: JSON.stringify({ quoteResponse, userPublicKey, dynamicComputeUnitLimit: true, wrapAndUnwrapSol: true }),
  });
}
