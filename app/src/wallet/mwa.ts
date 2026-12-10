import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol-web3js';
import { PublicKey, VersionedTransaction } from '@solana/web3.js';
import { Buffer } from 'buffer';
import { api } from '../api/client';
import { extractDetachedSignature } from '../core/connectFlow';
import type { WalletSession } from '../core/connectFlow';

const IDENTITY = { name: 'TiltLock', uri: 'https://tiltlock.app' } as const;
const CHAIN = 'solana:mainnet' as const;

const toBase58 = (b64: string) => new PublicKey(Buffer.from(b64, 'base64')).toBase58();

export type Session = WalletSession;

export async function connectWallet(): Promise<Session> {
  return transact(async (wallet) => {
    const auth = await wallet.authorize({ chain: CHAIN, identity: IDENTITY });
    return { address: toBase58(auth.accounts[0]!.address), authToken: auth.auth_token };
  });
}

/** Signs a server challenge (proves ownership) and asks the server to check for a Seeker Genesis Token. */
export async function verifySeeker(session: Session): Promise<boolean> {
  const { message, proof } = await api.seekerChallenge(session.address);
  const signature = await transact(async (wallet) => {
    const auth = await wallet.authorize({ chain: CHAIN, identity: IDENTITY, auth_token: session.authToken });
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
    await wallet.authorize({ chain: CHAIN, identity: IDENTITY, auth_token: session.authToken });
    const transactions = txsBase64.map((t) => VersionedTransaction.deserialize(Buffer.from(t, 'base64')));
    return wallet.signAndSendTransactions({ transactions });
  });
}
