interface IdempotencyRecord<T = unknown> {
  value: T;
  expiresAt: number;
}

/**
 * Tenant-scoped idempotency guard with in-flight deduplication and bounded TTL cache.
 */
class IdempotencyStore {
  private readonly records = new Map<string, IdempotencyRecord>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly maxEntries = 1000;
  private readonly defaultTtlMs = 10 * 60 * 1000; // 10 minutes

  async execute<T>(
    scope: string,
    idempotencyKey: string | null | undefined,
    operation: () => Promise<T>,
    ttlMs = this.defaultTtlMs
  ): Promise<{ result: T; replayed: boolean }> {
    const cleanKey = idempotencyKey?.trim();
    if (!cleanKey) {
      const result = await operation();
      return { result, replayed: false };
    }

    const compositeKey = `${scope}::${cleanKey}`;
    const now = Date.now();

    const cached = this.records.get(compositeKey);
    if (cached && cached.expiresAt > now) {
      return { result: cached.value as T, replayed: true };
    }
    if (cached) {
      this.records.delete(compositeKey);
    }

    const pending = this.inFlight.get(compositeKey);
    if (pending) {
      const result = (await pending) as T;
      return { result, replayed: true };
    }

    const promise = operation()
      .then((result) => {
        this.evictIfFull();
        this.records.set(compositeKey, {
          value: result,
          expiresAt: Date.now() + ttlMs,
        });
        return result;
      })
      .finally(() => {
        this.inFlight.delete(compositeKey);
      });

    this.inFlight.set(compositeKey, promise);
    const result = await promise;
    return { result, replayed: false };
  }

  private evictIfFull(): void {
    if (this.records.size < this.maxEntries) return;
    const oldestKey = this.records.keys().next().value;
    if (oldestKey) {
      this.records.delete(oldestKey);
    }
  }

  reset(): void {
    this.records.clear();
    this.inFlight.clear();
  }
}

export const idempotencyStore = new IdempotencyStore();

