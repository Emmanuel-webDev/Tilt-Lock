import { route, query } from '../../src/http.js';
import { assertSolanaAddress } from '../../src/validate.js';
import { buildChallenge } from '../../src/seeker.js';

export default route(['GET'], async (req) => buildChallenge(assertSolanaAddress(query(req, 'wallet'))));
