export interface WalletSession {
  address: string;
  authToken: string;
}

export type ConnectFlowResult =
  | { status: 'verified'; session: WalletSession; isSeeker: boolean }
  | { status: 'verify_failed'; session: WalletSession; message: string }
  | { status: 'connect_failed'; message: string };

export interface ConnectFlowDeps {
  authorize: () => Promise<WalletSession>;
  verify: (session: WalletSession) => Promise<boolean>;
}

/** MWA signMessages returns `message || signature`; the ed25519 signature is the trailing 64 bytes. */
export function extractDetachedSignature(signedPayload: Uint8Array): Uint8Array {
  if (signedPayload.length < 64) {
    throw new Error('Wallet returned an incomplete signature payload.');
  }
  return signedPayload.slice(-64);
}

/**
 * Runs MWA authorize (unless retrying with an existing session) followed immediately by
 * server challenge signing and Seeker verification. Never blocks onboarding if verification fails:
 * returns `verify_failed` with the authorized session so the user can retry or continue.
 */
export async function runConnectAndVerify(
  deps: ConnectFlowDeps,
  existingSession?: WalletSession | null,
): Promise<ConnectFlowResult> {
  let session: WalletSession;
  if (existingSession) {
    session = existingSession;
  } else {
    try {
      session = await deps.authorize();
    } catch {
      return {
        status: 'connect_failed',
        message: 'Could not connect. Open your wallet app and approve the request, then try again.',
      };
    }
  }

  try {
    const isSeeker = await deps.verify(session);
    return { status: 'verified', session, isSeeker };
  } catch (err) {
    const detail = err instanceof Error && err.message ? err.message : 'Verification could not be completed.';
    return {
      status: 'verify_failed',
      session,
      message: `${detail} You can retry signing or continue without Seeker verification.`,
    };
  }
}
