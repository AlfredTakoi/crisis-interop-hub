interface CacheEntry<T> {
  expiresAt: number;
  lastGoodUntil: number;
  value: T;
}

const store = new Map<string, CacheEntry<any>>();
const inflight = new Map<string, Promise<any>>();

const LAST_GOOD_MS = 30 * 60 * 1000; // 30 minutes fallback

export async function cachedFetch<T extends { status: string; error?: string }>(
  key: string,
  ttlMs: number,
  forceRefresh: boolean,
  fetcher: () => Promise<T>
): Promise<T & { cached?: boolean; stale?: boolean }> {
  const now = Date.now();
  const existing = store.get(key);

  if (!forceRefresh && existing && existing.expiresAt > now) {
    return { ...existing.value, cached: true, stale: false };
  }

  const running = inflight.get(key);
  if (running) {
    return running;
  }

  const promise = (async () => {
    try {
      const fresh = await fetcher();
      if (fresh.status === "ok") {
        store.set(key, {
          expiresAt: Date.now() + ttlMs,
          lastGoodUntil: Date.now() + LAST_GOOD_MS,
          value: fresh,
        });
        return { ...fresh, cached: false, stale: false };
      }
      if (existing && existing.lastGoodUntil > Date.now()) {
        return { ...existing.value, cached: true, stale: true, error: fresh.error };
      }
      return fresh;
    } catch (err: any) {
      if (existing && existing.lastGoodUntil > Date.now()) {
        return {
          ...existing.value,
          cached: true,
          stale: true,
          error: err?.message || "Upstream fetch error",
        };
      }
      throw err;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, promise);
  return promise;
}
