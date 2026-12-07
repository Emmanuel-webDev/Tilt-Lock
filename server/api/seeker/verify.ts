import { route } from '../../src/http.ts';
import { HttpError } from '../../src/env.ts';
import { assertSolanaAddress } from '../../src/validate.ts';
import { verifyChallenge, walletHoldsSgt } from '../../src/seeker.ts';

interface Body { wallet?: string; message?: string; proof?: string; signature?: string }

// Step 1: prove wallet ownership (signed server challenge). Step 2: check for an SGT onchain.
export default route(['POST'], async (req) => {
  const b = (req.body ?? {}) as Body;
  const wallet = assertSolanaAddress(b.wallet);
  if (!b.message || !b.proof || !b.signature) throw new HttpError(400, 'invalid_body', 'message, proof and signature are required');
  verifyChallenge(wallet, b.message, b.proof, b.signature);
  return { isSeeker: await walletHoldsSgt(wallet) };
});
