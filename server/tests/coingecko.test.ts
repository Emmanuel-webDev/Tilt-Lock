import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeHolding } from '../src/coingecko.ts';

test('normalizeHolding parses live CoinGecko /balances response shape', () => {
  // Exact field names and value types observed from live GET /onchain/wallets/{address}/balances?networks=solana
  const liveHolding = {
    network: 'solana',
    address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    token_type: 'spl',
    name: 'Bonk',
    symbol: 'BONK',
    decimals: 5,
    coingecko_coin_id: null,
    balance_raw: '1250000000',
    balance: '12500.0',
    price_usd: '0.00002',
    value_usd: '0.25',
    h24_price_change_percentage: '-4.25',
    total_reserve_in_usd: '1850000.50',
  };

  const out = normalizeHolding(liveHolding);
  assert.deepEqual(out, {
    address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    symbol: 'BONK',
    name: 'Bonk',
    decimals: 5,
    amountRaw: '1250000000',
    amount: 12500,
    valueUsd: 0.25,
    liquidityUsd: 1850000.5,
    h24ChangePct: -4.25,
  });
});

test('normalizeHolding returns null when address is missing', () => {
  assert.equal(normalizeHolding({ symbol: 'NOADDR', decimals: 6 }), null);
});
