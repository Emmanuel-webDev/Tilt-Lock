import { route, query } from '../../src/http.ts';
import { assertSolanaAddress } from '../../src/validate.ts';
import { getTiltSnapshot } from '../../src/tilt.ts';

export default route(['GET'], async (req) => {
  const wallet = assertSolanaAddress(query(req, 'wallet'));
  return { trades: (await getTiltSnapshot(wallet)).closed24h };
});
