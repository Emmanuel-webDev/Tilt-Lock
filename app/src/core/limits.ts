import { LOOSEN_DELAY_MS } from './types.ts';
import type { Limits, PendingLimits } from './types.ts';

export interface LimitState { limits: Limits; pending: PendingLimits | null }

const KEYS: (keyof Limits)[] = ['lossUsd', 'streak', 'tradesPerHour'];

/**
 * Commitment device: tightening (lower) applies immediately, loosening (higher)
 * waits LOOSEN_DELAY_MS so the tilted you cannot overrule the sober you.
 */
export function requestLimitChange(state: LimitState, requested: Limits, now: number): LimitState {
  const limits = { ...state.limits };
  const pending: Partial<Limits> = { ...(state.pending?.limits ?? {}) };
  let hasPending = false;
  let effectiveAt = state.pending?.effectiveAt ?? now + LOOSEN_DELAY_MS;

  for (const k of KEYS) {
    if (requested[k] <= limits[k]) {
      limits[k] = requested[k];
      delete pending[k];
    } else {
      if (pending[k] !== requested[k]) effectiveAt = now + LOOSEN_DELAY_MS;
      pending[k] = requested[k];
    }
  }
  for (const k of KEYS) if (pending[k] !== undefined) hasPending = true;
  return { limits, pending: hasPending ? { limits: pending, effectiveAt } : null };
}

/** Applies a pending loosening once its delay has passed. */
export function resolveLimits(state: LimitState, now: number): LimitState {
  if (!state.pending || now < state.pending.effectiveAt) return state;
  return { limits: { ...state.limits, ...state.pending.limits }, pending: null };
}
