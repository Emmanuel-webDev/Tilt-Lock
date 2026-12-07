import { route, query } from '../../src/http.ts';
import { assertSolanaAddress } from '../../src/validate.ts';
import { cached } from '../../src/cache.ts';
import { fetchTokenInfo } from '../../src/coingecko.ts';

export default route(['GET'], async (req) => {
  const mint = assertSolanaAddress(query(req, 'mint'), 'mint');
  return cached(`info:${mint}`, 5 * 60_000, () => fetchTokenInfo(mint));
});
