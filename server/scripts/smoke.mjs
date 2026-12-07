// Live contract check against CoinGecko. Run once with your real key before shipping:
//   COINGECKO_API_KEY=... node scripts/smoke.mjs <solana-wallet>
// It prints the fields the server relies on and flags anything missing.
const key = process.env.COINGECKO_API_KEY;
const wallet = process.argv[2];
if (!key || !wallet) { console.error('Usage: COINGECKO_API_KEY=... node scripts/smoke.mjs <wallet>'); process.exit(1); }
const base = process.env.COINGECKO_BASE_URL ?? 'https://pro-api.coingecko.com/api/v3';
const get = async (path) => {
  const res = await fetch(base + path, { headers: { 'x-cg-pro-api-key': key } });
  console.log(res.status, path);
  return res.ok ? res.json() : null;
};
const need = (obj, fields, label) => {
  const missing = fields.filter((f) => !(f in (obj ?? {})));
  console.log(missing.length ? `  MISSING in ${label}: ${missing.join(', ')}` : `  ok ${label}`);
};

const to = new Date(); const from = new Date(Date.now() - 7 * 864e5);
const iso = (d) => d.toISOString().slice(0, 16);
const trades = await get(`/onchain/networks/solana/wallets/${wallet}/trades?from=${iso(from)}&to=${iso(to)}&per_page=5`);
need(trades?.data?.[0]?.attributes, ['block_timestamp', 'tx_hash', 'from_token_address', 'to_token_address', 'from_token_amount', 'to_token_amount', 'price_from_in_usd', 'price_to_in_usd'], 'trade attributes');

const pnl = await get(`/onchain/wallets/${wallet}/pnl?networks=solana`);
console.log('  pnl attribute keys:', Object.keys(pnl?.data?.attributes ?? {}));
need(pnl?.data?.attributes?.token_stats?.[0], ['address', 'symbol', 'average_buy_price_usd'], 'pnl token_stats[0]');

const bal = await get(`/onchain/wallets/${wallet}/balances?networks=solana`);
const h = bal?.data?.attributes?.balances?.[0];
console.log('  holding keys:', Object.keys(h ?? {}));
console.log('  CHECK: server/src/coingecko.ts normalizeHolding must find address, decimals, an amount field and value_usd in the keys above.');
