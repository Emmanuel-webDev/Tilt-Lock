import { route, query } from '../../src/http.js';
import { assertSolanaAddress } from '../../src/validate.js';
import { getTiltSnapshot } from '../../src/tilt.js';

// Returns raw metrics only. Limits and tilt state live on the device (privacy + commitment device).
export default route(['GET'], async (req) => {
  const wallet = assertSolanaAddress(query(req, 'wallet'));
  return (await getTiltSnapshot(wallet)).metrics;
});
