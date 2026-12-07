import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../src/core/tilt.ts';
import { requestLimitChange, resolveLimits } from '../src/core/limits.ts';
import type { Limits } from '../src/core/types.ts';

const limits: Limits = { lossUsd: 50, streak: 4, tradesPerHour: 10 };
const m = (loss24hUsd: number, losingStreak: number, tradesLast60m: number) => ({ loss24hUsd, losingStreak, tradesLast60m });

test('ok below 70% of every limit', () => {
  const e = evaluate(m(10, 1, 2), limits);
  assert.equal(e.level, 'ok');
  assert.deepEqual(e.reasons, []);
});

test('warn at 70% and tripped at 100% of any single rule', () => {
  assert.equal(evaluate(m(35, 0, 0), limits).level, 'warn');
  assert.equal(evaluate(m(0, 4, 0), limits).level, 'tripped');
  assert.equal(evaluate(m(0, 0, 10), limits).level, 'tripped');
});

test('tripped reasons list only the rules that tripped', () => {
  const e = evaluate(m(60, 1, 2), limits);
  assert.equal(e.reasons.length, 1);
  assert.match(e.reasons[0]!, /\$60/);
});

test('tightening limits applies immediately', () => {
  const s = requestLimitChange({ limits, pending: null }, { lossUsd: 30, streak: 3, tradesPerHour: 8 }, 1000);
  assert.deepEqual(s.limits, { lossUsd: 30, streak: 3, tradesPerHour: 8 });
  assert.equal(s.pending, null);
});

test('loosening is delayed by 24h and then applied', () => {
  const t0 = 1_000_000;
  const s1 = requestLimitChange({ limits, pending: null }, { lossUsd: 200, streak: 4, tradesPerHour: 10 }, t0);
  assert.equal(s1.limits.lossUsd, 50);
  assert.equal(s1.pending?.limits.lossUsd, 200);
  assert.equal(resolveLimits(s1, t0 + 23 * 3600_000).limits.lossUsd, 50);
  assert.equal(resolveLimits(s1, t0 + 24 * 3600_000).limits.lossUsd, 200);
});

test('tightening again cancels a pending loosen for that rule', () => {
  const s1 = requestLimitChange({ limits, pending: null }, { lossUsd: 200, streak: 4, tradesPerHour: 10 }, 0);
  const s2 = requestLimitChange(s1, { lossUsd: 40, streak: 4, tradesPerHour: 10 }, 10);
  assert.equal(s2.limits.lossUsd, 40);
  assert.equal(s2.pending, null);
});
