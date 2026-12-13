import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol-web3js';
import type { Web3MobileWallet } from '@solana-mobile/mobile-wallet-adapter-protocol-web3js';
import { PublicKey, VersionedTransaction } from '@solana/web3.js';
import { Buffer } from 'buffer';
import { api } from '../api/client';
import { extractDetachedSignature } from '../core/connectFlow';
import type { ConnectFlowResult, WalletSession } from '../core/connectFlow';

const IDENTITY = { name: 'TiltLock', uri: 'https://tiltlock.app' } as const;
const CHAIN = 'solana:mainnet' as const;

const toBase58 = (b64: string) => new PublicKey(Buffer.from(b64, 'base64')).toBase58();

export type Session = WalletSession;

async function authorizeWithFallback(wallet: Web3MobileWallet, authToken?: string) {
  if (authToken) {
    try {
      return await wallet.authorize({ chain: CHAIN, identity: IDENTITY, auth_token: authToken });
    } catch {
      // Stale or rejected auth_token (-1 / authorization request failed): retry with fresh authorize.
    }
  }
  return wallet.authorize({ chain: CHAIN, identity: IDENTITY });
}

export async function connectWallet(): Promise<Session> {
  return transact(async (wallet) => {
    const auth = await wallet.authorize({ chain: CHAIN, identity: IDENTITY });
    return { address: toBase58(auth.accounts[0]!.address), authToken: auth.auth_token };
  });
}

/**
 * Connects and signs the server challenge in a single MWA transact() session so
 * wallets (Phantom, Fake Wallet, Seed Vault) never bounce twice or reject a
 * second back-to-back authorize call with -1 / authorization request failed.
 */
export async function connectAndVerifySingleSession(
  onStep?: (label: string) => void,
): Promise<ConnectFlowResult> {
  let session: Session | null = null;
  let challenge: { message: string; proof: string } | null = null;
  let signature: string | null = null;

  try {
    await transact(async (wallet) => {
      onStep?.('Connecting via Mobile Wallet Adapter…');
      const auth = await wallet.authorize({ chain: CHAIN, identity: IDENTITY });
      const rawAddress = auth.accounts[0]!.address;
      session = { address: toBase58(rawAddress), authToken: auth.auth_token };

      onStep?.('Fetching verification challenge…');
      challenge = await api.seekerChallenge(session.address);

      onStep?.('Approve the verification signature in your wallet…');
      const [signed] = await wallet.signMessages({
        addresses: [rawAddress],
        payloads: [new TextEncoder().encode(challenge.message)],
      });
      signature = Buffer.from(extractDetachedSignature(signed!)).toString('base64');
    });
  } catch (err) {
    if (!session) {
      return {
        status: 'connect_failed',
        message: 'Could not connect. Open your wallet app and approve the request, then try again.',
      };
    }
    const detail = err instanceof Error && err.message ? err.message : 'Verification could not be completed.';
    return {
      status: 'verify_failed',
      session,
      message: `${detail} You can retry signing or continue without Seeker verification.`,
    };
  }

  if (!session || !challenge || !signature) {
    return {
      status: 'connect_failed',
      message: 'Could not connect. Open your wallet app and approve the request, then try again.',
    };
  }

  try {
    const verifiedSession: Session = session;
    const verifiedChallenge: { message: string; proof: string } = challenge;
    const res = await api.seekerVerify({
      wallet: verifiedSession.address,
      message: verifiedChallenge.message,
      proof: verifiedChallenge.proof,
      signature,
    });
    return { status: 'verified', session: verifiedSession, isSeeker: res.isSeeker };
  } catch (err) {
    const detail = err instanceof Error && err.message ? err.message : 'Verification could not be completed.';
    return {
      status: 'verify_failed',
      session,
      message: `${detail} You can retry signing or continue without Seeker verification.`,
    };
  }
}

/** Signs a server challenge (proves ownership) and asks the server to check for a Seeker Genesis Token. */
export async function verifySeeker(session: Session): Promise<boolean> {
  const { message, proof } = await api.seekerChallenge(session.address);
  const signature = await transact(async (wallet) => {
    const auth = await authorizeWithFallback(wallet, session.authToken);
    const [signed] = await wallet.signMessages({
      addresses: [auth.accounts[0]!.address],
      payloads: [new TextEncoder().encode(message)],
    });
    // MWA returns message || signature; the signature is the trailing 64 bytes.
    return Buffer.from(extractDetachedSignature(signed!)).toString('base64');
  });
  const res = await api.seekerVerify({ wallet: session.address, message, proof, signature });
  return res.isSeeker;
}

/** Signs and sends unsigned base64 swap transactions in one wallet session. Returns signatures. */
export async function signAndSend(session: Session, txsBase64: string[]): Promise<string[]> {
  return transact(async (wallet) => {
    await authorizeWithFallback(wallet, session.authToken);
    const transactions = txsBase64.map((t) => VersionedTransaction.deserialize(Buffer.from(t, 'base64')));
    return wallet.signAndSendTransactions({ transactions });
  });
}
