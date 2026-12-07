import type { VercelRequest, VercelResponse } from '@vercel/node';
import { HttpError } from './env.ts';

type Handler = (req: VercelRequest) => Promise<unknown>;

// Per-IP sliding window limiter. Per-instance only; use a shared store at scale.
const hits = new Map<string, number[]>();
function limited(ip: string, max = 120, windowMs = 60_000): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > max;
}

export function route(methods: string[], handler: Handler) {
  return async (req: VercelRequest, res: VercelResponse) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'content-type');
    res.setHeader('Access-Control-Allow-Methods', methods.concat('OPTIONS').join(','));
    if (req.method === 'OPTIONS') return res.status(204).end();
    try {
      if (!req.method || !methods.includes(req.method)) {
        throw new HttpError(405, 'method_not_allowed', 'Method not allowed');
      }
      const ip = String(req.headers['x-forwarded-for'] ?? 'unknown').split(',')[0]!.trim();
      if (limited(ip)) throw new HttpError(429, 'rate_limited', 'Too many requests');
      const data = await handler(req);
      return res.status(200).json({ ok: true, data });
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ ok: false, error: { code: err.code, message: err.message } });
      }
      console.error('unhandled', err instanceof Error ? err.message : err);
      return res.status(500).json({ ok: false, error: { code: 'internal', message: 'Internal error' } });
    }
  };
}

export function query(req: VercelRequest, name: string): string | undefined {
  const v = req.query[name];
  return Array.isArray(v) ? v[0] : v;
}
