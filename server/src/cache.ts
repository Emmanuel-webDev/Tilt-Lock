// In-memory TTL cache. Fine for a single serverless instance; to scale across
// instances, swap this module's implementation for Upstash/Redis (same interface).
interface Entry<T> { value: T; expires: number }
const store = new Map<string, Entry<unknown>>();
const MAX_ENTRIES = 500;

export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key) as Entry<T> | undefined;
  if (hit && hit.expires > now) return hit.value;
  const value = await load();
  if (store.size >= MAX_ENTRIES) {
    const first = store.keys().next().value;
    if (first !== undefined) store.delete(first);
  }
  store.set(key, { value, expires: now + ttlMs });
  return value;
}

export function clearCache(): void { store.clear(); }
