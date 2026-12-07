import { route } from '../../src/http.ts';
import { HttpError } from '../../src/env.ts';
import { assertSolanaAddress } from '../../src/validate.ts';
import { PARK_TARGETS, buildSwap } from '../../src/jupiter.ts';

interface Body { quoteResponse?: { outputMint?: string }; wallet?: string }

// Returns an UNSIGNED base64 transaction. The device signs it through Mobile Wallet Adapter.
export default route(['POST'], async (req) => {
  const body = (req.body ?? {}) as Body;
  const wallet = assertSolanaAddress(body.wallet);
  const out = body.quoteResponse?.outputMint;
  if (!out || !PARK_TARGETS.has(out)) throw new HttpError(400, 'unsupported_target', 'Unsupported park target');
  return buildSwap(body.quoteResponse, wallet);
});
