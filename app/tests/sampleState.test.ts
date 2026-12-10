import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isEmptyWalletMetrics,
  sampleBannerText,
  shouldForceTripped,
  shouldUseSampleData,
} from '../src/core/sampleState.ts';
import type { TiltMetrics } from '../src/core/types.ts';

const zeroMetrics: TiltMetrics = {
  loss24hUsd: 0,
  net24hUsd: 0,
  losingStreak: 0,
  tradesLast60m: 0,
  closedTrades24h: 0,
  unpricedSells24h: 0,
  worst: null,
  estimated: false,
  computedAt: 1_700_000_000_000,
};

test('isEmptyWalletMetrics detects wallets with zero trades', () => {
  assert.equal(isEmptyWalletMetrics(null, 0), false);
  assert.equal(isEmptyWalletMetrics(zeroMetrics, 0), true);
  assert.equal(isEmptyWalletMetrics({ ...zeroMetrics, closedTrades24h: 1 }, 1), false);
  assert.equal(isEmptyWalletMetrics({ ...zeroMetrics, tradesLast60m: 2 }, 0), false);
  assert.equal(isEmptyWalletMetrics({ ...zeroMetrics, unpricedSells24h: 1 }, 0), false);
});

test('sampleData flag is independent from demoMode and enables Simulate tilt', () => {
  assert.equal(shouldUseSampleData({ demoMode: false, sampleData: false }), false);
  assert.equal(shouldUseSampleData({ demoMode: false, sampleData: true }), true);
  assert.equal(shouldUseSampleData({ demoMode: true, sampleData: false }), true);

  assert.equal(shouldForceTripped({ demoMode: false, sampleData: false, demoTripped: true }), false);
  assert.equal(shouldForceTripped({ demoMode: false, sampleData: true, demoTripped: false }), false);
  assert.equal(shouldForceTripped({ demoMode: false, sampleData: true, demoTripped: true }), true);
  assert.equal(shouldForceTripped({ demoMode: true, sampleData: false, demoTripped: true }), true);
});

test('sampleBannerText clearly labels both demo mode and sample data mode', () => {
  assert.equal(sampleBannerText({ demoMode: false, sampleData: false }), null);
  assert.match(sampleBannerText({ demoMode: true, sampleData: false })!, /Demo mode/i);
  assert.match(sampleBannerText({ demoMode: false, sampleData: true })!, /Sample data/i);
  assert.match(sampleBannerText({ demoMode: false, sampleData: true })!, /wallet stays connected/i);
});
