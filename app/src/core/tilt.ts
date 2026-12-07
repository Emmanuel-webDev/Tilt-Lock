import { WARN_RATIO } from './types.ts';
import type { Evaluation, Limits, TiltMetrics } from './types.ts';

/** Mirrors the Kotlin evaluator in modules/tilt-guard. Keep both in sync (tests pin the behaviour). */
export function evaluate(m: Pick<TiltMetrics, 'loss24hUsd' | 'losingStreak' | 'tradesLast60m'>, limits: Limits): Evaluation {
  const rules = [
    { ratio: limits.lossUsd > 0 ? m.loss24hUsd / limits.lossUsd : 0, text: `Down $${m.loss24hUsd.toFixed(0)} of your $${limits.lossUsd} limit` },
    { ratio: limits.streak > 0 ? m.losingStreak / limits.streak : 0, text: `${m.losingStreak} losing trades in a row (limit ${limits.streak})` },
    { ratio: limits.tradesPerHour > 0 ? m.tradesLast60m / limits.tradesPerHour : 0, text: `${m.tradesLast60m} swaps in the last hour (limit ${limits.tradesPerHour})` },
  ];
  const pressure = Math.max(...rules.map((r) => r.ratio));
  const level = pressure >= 1 ? 'tripped' : pressure >= WARN_RATIO ? 'warn' : 'ok';
  const threshold = level === 'tripped' ? 1 : WARN_RATIO;
  return { level, pressure, reasons: level === 'ok' ? [] : rules.filter((r) => r.ratio >= threshold).map((r) => r.text) };
}
