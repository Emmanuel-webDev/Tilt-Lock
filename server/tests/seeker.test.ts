import { test } from 'node:test';
import assert from 'node:assert/strict';
import nacl from 'tweetnacl';
import bs58 from 'bs58';

process.env.CHALLENGE_SECRET = 'test-secret';
const { buildChallenge, verifyChallenge } = await import('../src/seeker.js');

test('challenge round-trips with a valid wallet signature', () => {
  const kp = nacl.sign.keyPair();
  const wallet = bs58.encode(kp.publicKey);
  const { message, proof } = buildChallenge(wallet);
  const sig = Buffer.from(nacl.sign.detached(new TextEncoder().encode(message), kp.secretKey)).toString('base64');
  assert.doesNotThrow(() => verifyChallenge(wallet, message, proof, sig));
});

test('rejects a signature from a different wallet', () => {
  const a = nacl.sign.keyPair();
  const b = nacl.sign.keyPair();
  const wallet = bs58.encode(a.publicKey);
  const { message, proof } = buildChallenge(wallet);
  const sig = Buffer.from(nacl.sign.detached(new TextEncoder().encode(message), b.secretKey)).toString('base64');
  assert.throws(() => verifyChallenge(wallet, message, proof, sig));
});

test('rejects tampered messages and expired challenges', () => {
  const kp = nacl.sign.keyPair();
  const wallet = bs58.encode(kp.publicKey);
  const { message, proof } = buildChallenge(wallet, Date.now() - 10 * 60_000);
  const sig = Buffer.from(nacl.sign.detached(new TextEncoder().encode(message), kp.secretKey)).toString('base64');
  assert.throws(() => verifyChallenge(wallet, message, proof, sig), /expired/i);
  assert.throws(() => verifyChallenge(wallet, message + 'x', proof, sig), /not issued/i);
});
