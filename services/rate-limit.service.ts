export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  resetInSeconds: number;
}

export class RateLimiterService {
  private static store = new Map<string, number[]>();

  public static DEFAULT_CONFIGS: Record<string, RateLimitConfig> = {
    chat: { maxRequests: 20, windowMs: 60 * 1000 }, // 20 requests per minute
    upload: { maxRequests: 10, windowMs: 60 * 1000 }, // 10 uploads per minute
    search: { maxRequests: 30, windowMs: 60 * 1000 }, // 30 searches per minute
    feedback: { maxRequests: 30, windowMs: 60 * 1000 }, // 30 feedback submissions per minute
  };

  /**
   * Check rate limit using sliding window log
   */
  public static check(
    key: string,
    action: keyof typeof RateLimiterService.DEFAULT_CONFIGS | string,
    customConfig?: RateLimitConfig
  ): RateLimitResult {
    const config = customConfig || RateLimiterService.DEFAULT_CONFIGS[action] || {
      maxRequests: 30,
      windowMs: 60 * 1000,
    };

    const now = Date.now();
    const windowStart = now - config.windowMs;
    const storeKey = `${action}:${key}`;

    const timestamps = this.store.get(storeKey) || [];
    
    // Evict timestamps outside current window
    const validTimestamps = timestamps.filter((t) => t > windowStart);

    if (validTimestamps.length >= config.maxRequests) {
      const oldestInWindow = validTimestamps[0];
      const resetInSeconds = Math.max(1, Math.ceil((oldestInWindow + config.windowMs - now) / 1000));

      this.store.set(storeKey, validTimestamps);
      return {
        success: false,
        limit: config.maxRequests,
        remaining: 0,
        resetInSeconds,
      };
    }

    // Record request timestamp
    validTimestamps.push(now);
    this.store.set(storeKey, validTimestamps);

    return {
      success: true,
      limit: config.maxRequests,
      remaining: Math.max(0, config.maxRequests - validTimestamps.length),
      resetInSeconds: Math.ceil(config.windowMs / 1000),
    };
  }

  /**
   * Reset store (useful for tests or administrative resets)
   */
  public static reset(key?: string): void {
    if (key) {
      for (const k of this.store.keys()) {
        if (k.endsWith(`:${key}`) || k === key) {
          this.store.delete(k);
        }
      }
    } else {
      this.store.clear();
    }
  }
}

