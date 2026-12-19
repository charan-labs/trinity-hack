interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  staleUntil: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  coalesced: number;
  entries: number;
}

/**
 * Bounded in-memory TTL + Stale-While-Revalidate + Singleflight cache.
 * Prevents cache stampedes when thousands of concurrent users request
 * the same public endpoint simultaneously.
 */
export class SingleflightCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly inflight = new Map<string, Promise<unknown>>();
  private readonly maxEntries: number;
  private hits = 0;
  private misses = 0;
  private coalesced = 0;

  constructor(maxEntries = 500) {
    this.maxEntries = maxEntries;
  }

  async getOrLoad<T>(
    key: string,
    ttlMs: number,
    loader: () => Promise<T>,
    staleMs = ttlMs * 2,
  ): Promise<T> {
    const now = Date.now();
    const existing = this.store.get(key) as CacheEntry<T> | undefined;

    if (existing && now < existing.expiresAt) {
      this.hits += 1;
      // Refresh LRU insertion order
      this.store.delete(key);
      this.store.set(key, existing);
      return existing.value;
    }

    // Serve stale immediately while refreshing in background (SWR)
    if (existing && now < existing.staleUntil) {
      this.hits += 1;
      if (!this.inflight.has(key)) {
        void this.refreshKey(key, ttlMs, staleMs, loader).catch(() => {});
      }
      return existing.value;
    }

    const active = this.inflight.get(key) as Promise<T> | undefined;
    if (active) {
      this.coalesced += 1;
      return active;
    }

    this.misses += 1;
    return this.refreshKey(key, ttlMs, staleMs, loader);
  }

  private async refreshKey<T>(
    key: string,
    ttlMs: number,
    staleMs: number,
    loader: () => Promise<T>,
  ): Promise<T> {
    const promise = (async () => {
      try {
        const value = await loader();
        const now = Date.now();
        if (this.store.size >= this.maxEntries && !this.store.has(key)) {
          const oldestKey = this.store.keys().next().value;
          if (oldestKey !== undefined) {
            this.store.delete(oldestKey);
          }
        }
        this.store.set(key, {
          value,
          expiresAt: now + ttlMs,
          staleUntil: now + ttlMs + staleMs,
        });
        return value;
      } finally {
        this.inflight.delete(key);
      }
    })();

    this.inflight.set(key, promise);
    return promise;
  }

  invalidate(key: string): void {
    this.store.delete(key);
  }

  invalidatePrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
  }

  clear(): void {
    this.store.clear();
  }

  getStats(): CacheStats {
    return {
      hits: this.hits,
      misses: this.misses,
      coalesced: this.coalesced,
      entries: this.store.size,
    };
  }
}

export const apiCache = new SingleflightCache(600);
