import { route, query } from '../../src/http.ts';
import { assertSolanaAddress } from '../../src/validate.ts';
import { getTiltSnapshot } from '../../src/tilt.ts';

// Returns raw metrics only. Limits and tilt state live on the device (privacy + commitment device).
export default route(['GET'], async (req) => {
  const wallet = assertSolanaAddress(query(req, 'wallet'));
  return (await getTiltSnapshot(wallet)).metrics;
});
