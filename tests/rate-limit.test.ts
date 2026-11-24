import { describe, it, expect, beforeEach } from 'vitest';
import { RateLimiterService } from '../services/rate-limit.service';

describe('RateLimiterService', () => {
  beforeEach(() => {
    RateLimiterService.reset();
  });

  it('allows requests within the configured threshold', () => {
    const key = 'user_test_1';
    const config = { maxRequests: 3, windowMs: 1000 };

    const r1 = RateLimiterService.check(key, 'chat', config);
    expect(r1.success).toBe(true);
    expect(r1.remaining).toBe(2);

    const r2 = RateLimiterService.check(key, 'chat', config);
    expect(r2.success).toBe(true);
    expect(r2.remaining).toBe(1);

    const r3 = RateLimiterService.check(key, 'chat', config);
    expect(r3.success).toBe(true);
    expect(r3.remaining).toBe(0);
  });

  it('rejects requests when rate limit is exceeded', () => {
    const key = 'user_test_2';
    const config = { maxRequests: 2, windowMs: 5000 };

    RateLimiterService.check(key, 'upload', config);
    RateLimiterService.check(key, 'upload', config);

    const r3 = RateLimiterService.check(key, 'upload', config);
    expect(r3.success).toBe(false);
    expect(r3.remaining).toBe(0);
    expect(r3.resetInSeconds).toBeGreaterThan(0);
  });

  it('isolates different users and actions', () => {
    const config = { maxRequests: 1, windowMs: 5000 };

    const user1Chat = RateLimiterService.check('user_1', 'chat', config);
    expect(user1Chat.success).toBe(true);

    // Same user, different action
    const user1Upload = RateLimiterService.check('user_1', 'upload', config);
    expect(user1Upload.success).toBe(true);

    // Different user, same action
    const user2Chat = RateLimiterService.check('user_2', 'chat', config);
    expect(user2Chat.success).toBe(true);
  });

  it('resets key properly', () => {
    const key = 'user_reset_test';
    const config = { maxRequests: 1, windowMs: 10000 };

    RateLimiterService.check(key, 'search', config);
    const blocked = RateLimiterService.check(key, 'search', config);
    expect(blocked.success).toBe(false);

    RateLimiterService.reset(key);
    const afterReset = RateLimiterService.check(key, 'search', config);
    expect(afterReset.success).toBe(true);
  });
});

