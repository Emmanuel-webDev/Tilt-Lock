import { route, query } from '../../src/http.js';
import { assertSolanaAddress } from '../../src/validate.js';
import { getTiltSnapshot } from '../../src/tilt.js';

export default route(['GET'], async (req) => {
  const wallet = assertSolanaAddress(query(req, 'wallet'));
  return { trades: (await getTiltSnapshot(wallet)).closed24h };
});
