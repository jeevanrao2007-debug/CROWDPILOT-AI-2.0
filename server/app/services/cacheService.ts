export interface CacheEntry<T> {
  timestamp: number;
  value: T;
}

/**
 * CrowdPilot AI - OperationsCache
 * A generic, TTL-aware caching helper with support for manual or automated sweep operations.
 */
export class OperationsCache<T> {
  private cache = new Map<string, CacheEntry<T>>();
  private ttl: number;

  constructor(ttlMs: number) {
    this.ttl = ttlMs;
  }

  /**
   * Retrieves an item from the cache. Returns null if expired or missing.
   */
  get(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }
    return entry.value;
  }

  /**
   * Caches an item with the current timestamp.
   */
  set(key: string, value: T): void {
    this.cache.set(key, {
      timestamp: Date.now(),
      value,
    });
  }

  /**
   * Sweeps and evicts all expired items from the cache.
   */
  sweep(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > this.ttl) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Gets the total number of items currently in the cache.
   */
  size(): number {
    return this.cache.size;
  }
}
