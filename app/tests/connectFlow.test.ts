import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractDetachedSignature, runConnectAndVerify } from '../src/core/connectFlow.ts';

test('extractDetachedSignature returns trailing 64 bytes and rejects short payloads', () => {
  const payload = new Uint8Array(80);
  for (let i = 0; i < payload.length; i++) payload[i] = i;
  const sig = extractDetachedSignature(payload);
  assert.equal(sig.length, 64);
  assert.equal(sig[0], 16);
  assert.equal(sig[63], 79);

  assert.throws(() => extractDetachedSignature(new Uint8Array(63)), /incomplete signature/i);
});

test('runConnectAndVerify authorizes then verifies and returns isSeeker', async () => {
  const order: string[] = [];
  const res = await runConnectAndVerify({
    authorize: async () => {
      order.push('authorize');
      return { address: '4u8bTestWallet', authToken: 'tok-1' };
    },
    verify: async (s) => {
      order.push(`verify:${s.address}`);
      return true;
    },
  });

  assert.deepEqual(order, ['authorize', 'verify:4u8bTestWallet']);
  assert.deepEqual(res, {
    status: 'verified',
    session: { address: '4u8bTestWallet', authToken: 'tok-1' },
    isSeeker: true,
  });
});

test('runConnectAndVerify returns verify_failed with session when server is unreachable', async () => {
  const res = await runConnectAndVerify({
    authorize: async () => ({ address: '4u8bTestWallet', authToken: 'tok-2' }),
    verify: async () => { throw new Error('Could not reach the server.'); },
  });

  assert.equal(res.status, 'verify_failed');
  if (res.status === 'verify_failed') {
    assert.deepEqual(res.session, { address: '4u8bTestWallet', authToken: 'tok-2' });
    assert.match(res.message, /Could not reach the server/);
  }
});

test('runConnectAndVerify reuses existingSession on retry without re-authorizing', async () => {
  let authorized = false;
  const existing = { address: '4u8bTestWallet', authToken: 'tok-3' };
  const res = await runConnectAndVerify(
    {
      authorize: async () => { authorized = true; return existing; },
      verify: async () => false,
    },
    existing,
  );

  assert.equal(authorized, false);
  assert.deepEqual(res, { status: 'verified', session: existing, isSeeker: false });
});

test('runConnectAndVerify returns connect_failed if wallet authorize rejects', async () => {
  const res = await runConnectAndVerify({
    authorize: async () => { throw new Error('User cancelled'); },
    verify: async () => true,
  });

  assert.equal(res.status, 'connect_failed');
});
