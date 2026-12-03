import { SearchResultChunk } from "@/types/documents";

export interface RetrievalCacheKeyParams {
  workspaceId: string;
  query: string;
  embeddingModel?: string;
  matchThreshold: number;
  matchCount: number;
}

interface CacheEntry {
  results: SearchResultChunk[];
  expiresAt: number;
}

/**
 * Tenant-scoped semantic retrieval cache with TTL and workspace-level invalidation.
 * Cache errors never break core search functionality.
 */
class TenantRetrievalCache {
  private readonly store = new Map<string, CacheEntry>();
  private readonly maxEntries = 500;
  private readonly defaultTtlMs = 5 * 60 * 1000; // 5 minutes
  private hits = 0;
  private misses = 0;

  buildKey(params: RetrievalCacheKeyParams): string {
    const normalizedQuery = params.query.trim().toLowerCase().replace(/\s+/g, " ");
    const model = params.embeddingModel || process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
    return `${params.workspaceId}::${model}::${params.matchThreshold}::${params.matchCount}::${normalizedQuery}`;
  }

  get(params: RetrievalCacheKeyParams): SearchResultChunk[] | null {
    try {
      const key = this.buildKey(params);
      const entry = this.store.get(key);
      if (!entry) {
        this.misses += 1;
        return null;
      }

      if (entry.expiresAt <= Date.now()) {
        this.store.delete(key);
        this.misses += 1;
        return null;
      }

      this.hits += 1;
      return entry.results;
    } catch {
      return null;
    }
  }

  set(
    params: RetrievalCacheKeyParams,
    results: SearchResultChunk[],
    ttlMs = this.defaultTtlMs
  ): void {
    try {
      if (this.store.size >= this.maxEntries) {
        const oldest = this.store.keys().next().value;
        if (oldest) this.store.delete(oldest);
      }

      const key = this.buildKey(params);
      this.store.set(key, {
        results,
        expiresAt: Date.now() + ttlMs,
      });
    } catch {
      // Cache failure must not break search
    }
  }

  invalidateWorkspace(workspaceId: string): number {
    let removed = 0;
    const prefix = `${workspaceId}::`;
    for (const key of Array.from(this.store.keys())) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  getStats() {
    const total = this.hits + this.misses;
    return {
      entries: this.store.size,
      hits: this.hits,
      misses: this.misses,
      hitRate: total > 0 ? Number((this.hits / total).toFixed(4)) : 0,
    };
  }

  reset(): void {
    this.store.clear();
    this.hits = 0;
    this.misses = 0;
  }
}

export const retrievalCache = new TenantRetrievalCache();

