export class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface Env {
  coingeckoKey: string;
  coingeckoBase: string;
  jupiterBase: string;
  jupiterKey: string | undefined;
  challengeSecret: string;
  rpcUrl: string;
  appDomain: string;
}

export function readEnv(source: Record<string, string | undefined> = process.env): Env {
  return {
    coingeckoKey: source.COINGECKO_API_KEY ?? '',
    coingeckoBase: source.COINGECKO_BASE_URL ?? 'https://pro-api.coingecko.com/api/v3',
    jupiterBase: source.JUPITER_BASE_URL ?? 'https://lite-api.jup.ag/swap/v1',
    jupiterKey: source.JUPITER_API_KEY || undefined,
    challengeSecret: source.CHALLENGE_SECRET ?? '',
    rpcUrl: source.SOLANA_RPC_URL ?? '',
    appDomain: source.APP_DOMAIN ?? 'tiltlock.app',
  };
}

export function requireEnv(value: string, name: string): string {
  if (!value) throw new HttpError(500, 'server_misconfigured', `${name} is not set`);
  return value;
}
