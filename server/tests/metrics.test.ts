import { test } from 'node:test';
import assert from 'node:assert/strict';
import { USDC, USDT, WSOL, computeMetrics, parseSwaps } from '../src/metrics.js';
import type { Seed } from '../src/metrics.js';

const NOW = Date.parse('2026-12-05T12:00:00Z');
const min = (m: number) => new Date(NOW - m * 60_000).toISOString();
const TOK = 'TokenAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const TOK2 = 'TokenBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB';

function swap(o: { ago: number; tx: string; from: string; to: string; fa: number; ta: number; fp: number | null; tp: number | null; anomalous?: boolean }) {
  return {
    attributes: {
      block_timestamp: min(o.ago), tx_hash: o.tx,
      from_token_address: o.from, to_token_address: o.to,
      from_token_amount: String(o.fa), to_token_amount: String(o.ta),
      price_from_in_usd: o.fp === null ? null : String(o.fp),
      price_to_in_usd: o.tp === null ? null : String(o.tp),
      is_anomalous: o.anomalous ?? false,
    },
  };
}
const none = new Map<string, Seed>();

test('buy then sell lower records a loss', () => {
  const swaps = parseSwaps([
    swap({ ago: 120, tx: 'b1', from: USDC, to: TOK, fa: 100, ta: 1000, fp: 1, tp: 0.1 }),
    swap({ ago: 60, tx: 's1', from: TOK, to: USDC, fa: 1000, ta: 40, fp: 0.04, tp: 1 }),
  ]);
  const m = computeMetrics(swaps, none, NOW);
  assert.equal(Math.round(m.loss24hUsd), 60);
  assert.equal(m.losingStreak, 1);
  assert.equal(m.worst?.mint, TOK);
  assert.equal(m.estimated, false);
});

test('SOL and stablecoin swaps are not trading results', () => {
  const swaps = parseSwaps([swap({ ago: 10, tx: 'x', from: WSOL, to: USDC, fa: 1, ta: 150, fp: 150, tp: 1 })]);
  const m = computeMetrics(swaps, none, NOW);
  assert.equal(m.loss24hUsd, 0);
  assert.equal(m.closedTrades24h, 0);
});

test('seeded cost basis is used and flagged as estimated', () => {
  const seeds = new Map<string, Seed>([[TOK, { avgBuyUsd: 0.2, symbol: 'AAA' }]]);
  const swaps = parseSwaps([swap({ ago: 30, tx: 's', from: TOK, to: USDC, fa: 500, ta: 50, fp: 0.1, tp: 1 })]);
  const m = computeMetrics(swaps, seeds, NOW);
  assert.equal(Math.round(m.loss24hUsd), 50);
  assert.equal(m.estimated, true);
  assert.equal(m.worst?.symbol, 'AAA');
});

test('sells without any cost basis are unpriced, not losses', () => {
  const swaps = parseSwaps([swap({ ago: 30, tx: 's', from: TOK, to: USDC, fa: 500, ta: 50, fp: 0.1, tp: 1 })]);
  const m = computeMetrics(swaps, none, NOW);
  assert.equal(m.loss24hUsd, 0);
  assert.equal(m.unpricedSells24h, 1);
});

test('losing streak counts back from the latest closed trade and stops at a win', () => {
  const swaps = parseSwaps([
    swap({ ago: 300, tx: 'b', from: USDC, to: TOK, fa: 100, ta: 1000, fp: 1, tp: 0.1 }),
    swap({ ago: 200, tx: 's1', from: TOK, to: USDC, fa: 100, ta: 20, fp: 0.2, tp: 1 }), // win
    swap({ ago: 100, tx: 's2', from: TOK, to: USDC, fa: 100, ta: 5, fp: 0.05, tp: 1 }), // loss
    swap({ ago: 50, tx: 's3', from: TOK, to: USDC, fa: 100, ta: 4, fp: 0.04, tp: 1 }), // loss
  ]);
  const m = computeMetrics(swaps, none, NOW);
  assert.equal(m.losingStreak, 2);
});

test('trades in the last hour are counted per transaction', () => {
  const swaps = parseSwaps([
    swap({ ago: 5, tx: 'a', from: USDC, to: TOK, fa: 10, ta: 100, fp: 1, tp: 0.1 }),
    swap({ ago: 5, tx: 'a', from: USDC, to: TOK, fa: 10, ta: 100, fp: 1, tp: 0.1 }), // same tx, second pool
    swap({ ago: 20, tx: 'b', from: USDC, to: TOK2, fa: 10, ta: 100, fp: 1, tp: 0.1 }),
    swap({ ago: 90, tx: 'c', from: USDC, to: TOK2, fa: 10, ta: 100, fp: 1, tp: 0.1 }),
  ]);
  assert.equal(computeMetrics(swaps, none, NOW).tradesLast60m, 2);
});

test('anomalous trades are ignored', () => {
  const swaps = parseSwaps([swap({ ago: 5, tx: 'a', from: USDC, to: TOK, fa: 10, ta: 100, fp: 1, tp: 0.1, anomalous: true })]);
  assert.equal(swaps.length, 0);
});

test('partial sells reduce the held basis proportionally', () => {
  const swaps = parseSwaps([
    swap({ ago: 100, tx: 'b', from: USDC, to: TOK, fa: 100, ta: 1000, fp: 1, tp: 0.1 }),
    swap({ ago: 90, tx: 's1', from: TOK, to: USDC, fa: 500, ta: 25, fp: 0.05, tp: 1 }), // -25
    swap({ ago: 80, tx: 's2', from: TOK, to: USDC, fa: 500, ta: 25, fp: 0.05, tp: 1 }), // -25
  ]);
  const m = computeMetrics(swaps, none, NOW);
  assert.equal(Math.round(m.loss24hUsd), 50);
  assert.equal(m.losingStreak, 2);
});

test('transfer-like input with no priced swap legs produces no closed trades and zero loss', () => {
  const swaps = parseSwaps([
    swap({ ago: 15, tx: 't1', from: TOK, to: USDC, fa: 250, ta: 0, fp: null, tp: null }),
  ]);
  const m = computeMetrics(swaps, none, NOW);
  assert.equal(m.closedTrades24h, 0);
  assert.equal(m.loss24hUsd, 0);
});

test('sale of a received token with no window buys and no seed is unpriced with loss 0', () => {
  const swaps = parseSwaps([
    swap({ ago: 20, tx: 'r1', from: TOK, to: USDC, fa: 400, ta: 80, fp: 0.2, tp: 1 }),
  ]);
  const m = computeMetrics(swaps, none, NOW);
  assert.equal(m.closedTrades24h, 0);
  assert.equal(m.loss24hUsd, 0);
  assert.equal(m.losingStreak, 0);
  assert.equal(m.unpricedSells24h, 1);
});

test('SOL to USDC swap produces no closed trade and is excluded from tradesLast60m', () => {
  const swaps = parseSwaps([
    swap({ ago: 10, tx: 'q1', from: WSOL, to: USDC, fa: 2, ta: 300, fp: 150, tp: 1 }),
  ]);
  const m = computeMetrics(swaps, none, NOW);
  assert.equal(m.closedTrades24h, 0);
  assert.equal(m.loss24hUsd, 0);
  assert.equal(m.tradesLast60m, 0);
});

test('USDC to USDT swap is excluded from tradesLast60m', () => {
  const swaps = parseSwaps([
    swap({ ago: 12, tx: 'q2', from: USDC, to: USDT, fa: 100, ta: 100, fp: 1, tp: 1 }),
  ]);
  const m = computeMetrics(swaps, none, NOW);
  assert.equal(m.closedTrades24h, 0);
  assert.equal(m.tradesLast60m, 0);
});

test('non-quote buy and sell in the last hour still count in tradesLast60m', () => {
  const swaps = parseSwaps([
    swap({ ago: 30, tx: 'nb1', from: USDC, to: TOK, fa: 50, ta: 500, fp: 1, tp: 0.1 }),
    swap({ ago: 10, tx: 'ns1', from: TOK, to: WSOL, fa: 500, ta: 0.3, fp: 0.09, tp: 150 }),
  ]);
  const m = computeMetrics(swaps, none, NOW);
  assert.equal(m.tradesLast60m, 2);
});

test('multi-hop tx with a quote-only hop and a non-quote hop counts once in tradesLast60m', () => {
  const swaps = parseSwaps([
    swap({ ago: 15, tx: 'mh1', from: USDC, to: WSOL, fa: 150, ta: 1, fp: 1, tp: 150 }),
    swap({ ago: 15, tx: 'mh1', from: WSOL, to: TOK, fa: 1, ta: 1000, fp: 150, tp: 0.15 }),
  ]);
  const m = computeMetrics(swaps, none, NOW);
  assert.equal(m.tradesLast60m, 1);
});

test('parked sale of a losing token is included in loss24hUsd', () => {
  const swaps = parseSwaps([
    swap({ ago: 90, tx: 'buy1', from: USDC, to: TOK, fa: 100, ta: 1000, fp: 1, tp: 0.1 }),
    swap({ ago: 5, tx: 'park1', from: TOK, to: USDC, fa: 1000, ta: 60, fp: 0.06, tp: 1 }),
  ]);
  const m = computeMetrics(swaps, none, NOW);
  assert.equal(m.closedTrades24h, 1);
  assert.equal(Math.round(m.loss24hUsd), 40);
});
