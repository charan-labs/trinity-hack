import zlib from 'node:zlib';
import { redisDel, redisGet, redisSetEx } from './redis.js';

interface CacheEntry<T> {
  value: T;
  json?: string;
  gzip?: Buffer;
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
 * Two-tier L1 (in-memory LRU + pre-compressed gzip) + L2 (Redis) cache
 * with Stale-While-Revalidate and Singleflight request coalescing.
 */
export class SingleflightCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly inflight = new Map<string, Promise<unknown>>();
  private readonly maxEntries: number;
  private hits = 0;
  private misses = 0;
  private coalesced = 0;

  constructor(maxEntries = 1000) {
    this.maxEntries = maxEntries;
  }

  async getOrLoad<T>(
    key: string,
    ttlMs: number,
    loader: () => Promise<T>,
    staleMs = ttlMs * 3,
  ): Promise<T> {
    const now = Date.now();
    const existing = this.store.get(key) as CacheEntry<T> | undefined;

    if (existing && now < existing.expiresAt) {
      this.hits += 1;
      this.store.delete(key);
      this.store.set(key, existing);
      return existing.value;
    }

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

  /**
   * Returns pre-serialized JSON and pre-compressed gzip Buffer for ultra-fast
   * zero-CPU response serving under extreme concurrency.
   */
  async getOrLoadSerialized<T>(
    key: string,
    ttlMs: number,
    loader: () => Promise<T>,
    staleMs = ttlMs * 3,
  ): Promise<{ value: T; json: string; gzip: Buffer | null }> {
    const now = Date.now();
    const existing = this.store.get(key) as CacheEntry<T> | undefined;
    if (existing && existing.json !== undefined && now < existing.expiresAt) {
      this.hits += 1;
      this.store.delete(key);
      this.store.set(key, existing);
      return { value: existing.value, json: existing.json, gzip: existing.gzip ?? null };
    }

    if (existing && existing.json !== undefined && now < existing.staleUntil) {
      this.hits += 1;
      if (!this.inflight.has(key)) {
        void this.refreshKey(key, ttlMs, staleMs, loader, true).catch(() => {});
      }
      return { value: existing.value, json: existing.json, gzip: existing.gzip ?? null };
    }

    const value = await this.getOrLoad(key, ttlMs, loader, staleMs);
    const entry = this.store.get(key) as CacheEntry<T> | undefined;
    if (entry && entry.json !== undefined) {
      return { value, json: entry.json, gzip: entry.gzip ?? null };
    }
    const json = JSON.stringify(value);
    const gzip = json.length >= 1024 ? zlib.gzipSync(json) : null;
    if (entry) {
      entry.json = json;
      if (gzip) entry.gzip = gzip;
    }
    return { value, json, gzip };
  }

  private async refreshKey<T>(
    key: string,
    ttlMs: number,
    staleMs: number,
    loader: () => Promise<T>,
    precompress = false,
  ): Promise<T> {
    const promise = (async () => {
      try {
        // Check L2 Redis before hitting Turso DB
        const redisRaw = await redisGet(`th:${key}`);
        let value: T;
        let json: string | undefined;
        if (redisRaw !== null) {
          value = JSON.parse(redisRaw) as T;
          json = redisRaw;
        } else {
          value = await loader();
          if (precompress) {
            json = JSON.stringify(value);
            void redisSetEx(`th:${key}`, Math.ceil((ttlMs + staleMs) / 1000), json);
          } else {
            void redisSetEx(
              `th:${key}`,
              Math.ceil((ttlMs + staleMs) / 1000),
              JSON.stringify(value),
            );
          }
        }

        const now = Date.now();
        if (this.store.size >= this.maxEntries && !this.store.has(key)) {
          const oldestKey = this.store.keys().next().value;
          if (oldestKey !== undefined) {
            this.store.delete(oldestKey);
          }
        }

        const entry: CacheEntry<T> = {
          value,
          expiresAt: now + ttlMs,
          staleUntil: now + ttlMs + staleMs,
        };
        if (precompress && json !== undefined) {
          entry.json = json;
          if (json.length >= 1024) {
            entry.gzip = zlib.gzipSync(json);
          }
        }
        this.store.set(key, entry);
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
    void redisDel(`th:${key}`);
  }

  invalidatePrefix(prefix: string): void {
    const deleted: string[] = [];
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        deleted.push(`th:${key}`);
      }
    }
    if (deleted.length > 0) {
      void redisDel(...deleted);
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

export const apiCache = new SingleflightCache(1000);
