import { route, query } from '../../src/http.js';
import { assertSolanaAddress } from '../../src/validate.js';
import { cached } from '../../src/cache.js';
import { fetchHoldings } from '../../src/coingecko.js';
import { QUOTE_MINTS } from '../../src/metrics.js';

const MIN_LIQUIDITY_USD = 10_000;

// Holdings that can be parked, each with an honest "can it exit?" flag from pool liquidity.
export default route(['GET'], async (req) => {
  const wallet = assertSolanaAddress(query(req, 'wallet'));
  const all = await cached(`hold:${wallet}`, 30_000, () => fetchHoldings(wallet));
  const holdings = all
    .filter((h) => !QUOTE_MINTS.has(h.address) && h.valueUsd >= 1)
    .map((h) => ({
      ...h,
      exitable: h.liquidityUsd !== null && h.liquidityUsd >= MIN_LIQUIDITY_USD && h.valueUsd <= h.liquidityUsd * 0.02,
    }))
    .sort((a, b) => b.valueUsd - a.valueUsd);
  return { holdings, minLiquidityUsd: MIN_LIQUIDITY_USD };
});
