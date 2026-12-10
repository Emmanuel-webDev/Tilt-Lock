import { HttpError } from './env.js';

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function assertSolanaAddress(value: unknown, field = 'wallet'): string {
  if (typeof value !== 'string' || !BASE58.test(value)) {
    throw new HttpError(400, 'invalid_address', `${field} must be a valid Solana address`);
  }
  return value;
}

export function intParam(value: unknown, def: number, min: number, max: number): number {
  if (value === undefined || value === '') return def;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, 'invalid_param', `value must be an integer between ${min} and ${max}`);
  }
  return n;
}
