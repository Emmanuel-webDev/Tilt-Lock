import { route } from '../../src/http.js';
import { HttpError } from '../../src/env.js';
import { assertSolanaAddress } from '../../src/validate.js';
import { verifyChallenge, walletHoldsSgt } from '../../src/seeker.js';

interface Body { wallet?: string; message?: string; proof?: string; signature?: string }

// Step 1: prove wallet ownership (signed server challenge). Step 2: check for an SGT onchain.
export default route(['POST'], async (req) => {
  const b = (req.body ?? {}) as Body;
  const wallet = assertSolanaAddress(b.wallet);
  if (!b.message || !b.proof || !b.signature) throw new HttpError(400, 'invalid_body', 'message, proof and signature are required');
  verifyChallenge(wallet, b.message, b.proof, b.signature);
  return { isSeeker: await walletHoldsSgt(wallet) };
});
