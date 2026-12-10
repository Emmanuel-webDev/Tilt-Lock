import { route, query } from '../../src/http.js';
import { assertSolanaAddress } from '../../src/validate.js';
import { cached } from '../../src/cache.js';
import { fetchTokenInfo } from '../../src/coingecko.js';

export default route(['GET'], async (req) => {
  const mint = assertSolanaAddress(query(req, 'mint'), 'mint');
  return cached(`info:${mint}`, 5 * 60_000, () => fetchTokenInfo(mint));
});
