import { route, query } from '../../src/http.js';
import { HttpError } from '../../src/env.js';
import { assertSolanaAddress, intParam } from '../../src/validate.js';
import { PARK_TARGETS, quote } from '../../src/jupiter.js';

export default route(['GET'], async (req) => {
  const inputMint = assertSolanaAddress(query(req, 'inputMint'), 'inputMint');
  const outputMint = assertSolanaAddress(query(req, 'outputMint'), 'outputMint');
  if (!PARK_TARGETS.has(outputMint)) throw new HttpError(400, 'unsupported_target', 'Unsupported park target');
  const amount = query(req, 'amount') ?? '';
  if (!/^\d{1,20}$/.test(amount) || amount === '0') throw new HttpError(400, 'invalid_amount', 'amount must be a positive integer in base units');
  const slippageBps = intParam(query(req, 'slippageBps'), 300, 10, 2000);
  return quote(inputMint, outputMint, amount, slippageBps);
});
