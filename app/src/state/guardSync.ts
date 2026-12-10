import { API_BASE_URL } from '../config';
import { shouldForceTripped } from '../core/sampleState';
import { TiltGuard } from '../../modules/tilt-guard';
import type { GuardConfig } from '../../modules/tilt-guard';
import { useStore } from './store';

export function buildGuardConfig(): GuardConfig {
  const s = useStore.getState();
  return {
    enabled: s.onboarded && s.watched.length > 0,
    baseUrl: API_BASE_URL,
    wallet: s.demoMode ? null : s.wallet,
    watched: s.watched,
    limits: s.limits,
    lockoutUntil: s.lockoutUntil,
    overrideUntil: s.overrideUntil,
    forceTripped: shouldForceTripped(s),
  };
}

/** Pushes the current state into the native service. Safe to call often; the service reads it on its next tick. */
export function syncGuard(): void {
  const cfg = buildGuardConfig();
  if (cfg.enabled) TiltGuard.startGuard(cfg);
  else TiltGuard.stopGuard();
}
