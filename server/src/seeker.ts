import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import nacl from 'tweetnacl';
import bs58 from 'bs58';
import { HttpError, readEnv, requireEnv } from './env.js';

const MAX_AGE_MS = 5 * 60_000;

const mac = (secret: string, message: string) => createHmac('sha256', secret).update(message).digest('hex');

export function buildChallenge(wallet: string, now = Date.now()) {
  const env = readEnv();
  const secret = requireEnv(env.challengeSecret, 'CHALLENGE_SECRET');
  const message = [
    `${env.appDomain} wants to verify your Seeker.`,
    `Wallet: ${wallet}`,
    `Nonce: ${randomBytes(16).toString('hex')}`,
    `Issued: ${new Date(now).toISOString()}`,
  ].join('\n');
  return { message, proof: mac(secret, message) };
}

/** Verifies the server issued `message`, it is fresh, and `signatureB64` is the wallet's ed25519 signature. */
export function verifyChallenge(wallet: string, message: string, proof: string, signatureB64: string, now = Date.now()): void {
  const env = readEnv();
  const secret = requireEnv(env.challengeSecret, 'CHALLENGE_SECRET');

  const expected = Buffer.from(mac(secret, message));
  const given = Buffer.from(proof);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    throw new HttpError(400, 'bad_challenge', 'Challenge was not issued by this server');
  }
  const issued = /^Issued: (.+)$/m.exec(message)?.[1];
  if (!issued || now - Date.parse(issued) > MAX_AGE_MS) throw new HttpError(400, 'expired_challenge', 'Challenge expired');
  if (!message.includes(`Wallet: ${wallet}\n`)) throw new HttpError(400, 'wallet_mismatch', 'Challenge is for another wallet');

  const ok = nacl.sign.detached.verify(
    new TextEncoder().encode(message),
    Buffer.from(signatureB64, 'base64'),
    bs58.decode(wallet),
  );
  if (!ok) throw new HttpError(401, 'bad_signature', 'Signature does not match this wallet');
}

/** Checks onchain for a Seeker Genesis Token using Solana Mobile's official package. */
export async function walletHoldsSgt(wallet: string): Promise<boolean> {
  const env = readEnv();
  const rpcUrl = requireEnv(env.rpcUrl, 'SOLANA_RPC_URL');
  try {
    const { hasSeekerGenesisToken } = await import('@solana-mobile/skr-genesis-token');
    const { address, createSolanaRpc } = await import('@solana/kit');
    return Boolean(await hasSeekerGenesisToken(createSolanaRpc(rpcUrl), address(wallet)));
  } catch (err) {
    console.error('sgt check failed', err instanceof Error ? err.message : err);
    throw new HttpError(502, 'sgt_check_failed', 'Could not check Seeker Genesis Token right now');
  }
}
