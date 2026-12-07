export interface Limits { lossUsd: number; streak: number; tradesPerHour: number }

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

export interface ClosedTrade {
  ts: number; txHash: string; mint: string; symbol: string;
  pnlUsd: number; proceedsUsd: number; estimated: boolean;
}

export type TiltLevel = 'ok' | 'warn' | 'tripped';

export interface Evaluation {
  level: TiltLevel;
  /** Highest value/limit ratio across the three rules (0 to 1+). Drives the dial. */
  pressure: number;
  reasons: string[];
}

export interface PendingLimits { limits: Partial<Limits>; effectiveAt: number }

export interface TiltEvent {
  id: string;
  ts: number;
  kind: 'tripped' | 'parked' | 'lockout' | 'override';
  detail: string;
}

export const DEFAULT_LIMITS: Limits = { lossUsd: 50, streak: 4, tradesPerHour: 10 };
export const WARN_RATIO = 0.7;
export const LOOSEN_DELAY_MS = 24 * 3600_000;
