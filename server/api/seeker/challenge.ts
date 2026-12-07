import { route, query } from '../../src/http.ts';
import { assertSolanaAddress } from '../../src/validate.ts';
import { buildChallenge } from '../../src/seeker.ts';

export default route(['GET'], async (req) => buildChallenge(assertSolanaAddress(query(req, 'wallet'))));
