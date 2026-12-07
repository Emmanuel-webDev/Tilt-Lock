import Constants from 'expo-constants';

export const API_BASE_URL: string =
  (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined)?.replace(/\/$/, '') ?? '';

export const SOL_MINT = 'So11111111111111111111111111111111111111112';
export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const SKR_MINT = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3';

// Decimals used only to display estimated output. SKR decimals must be confirmed onchain before release.
export const PARK_TARGETS = [
  { mint: USDC_MINT, symbol: 'USDC', decimals: 6 },
  { mint: SOL_MINT, symbol: 'SOL', decimals: 9 },
  { mint: SKR_MINT, symbol: 'SKR', decimals: 6 },
] as const;

export const FREE_WATCHED_APPS = 2;
export const OVERRIDE_WAIT_SECONDS = 30;
export const OVERRIDE_GRACE_MS = 10 * 60_000;
export const OVERRIDE_PHRASE = 'I am choosing to continue';
