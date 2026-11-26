interface LatencyBucket {
  count: number;
  errorCount: number;
  totalDurationMs: number;
  maxDurationMs: number;
  recentDurations: number[];
}

interface JobBucket {
  completed: number;
  failed: number;
  retries: number;
  totalDurationMs: number;
}

interface LlmBucket {
  calls: number;
  errors: number;
  quotaErrors: number;
  fallbacks: number;
  totalDurationMs: number;
  totalTokens: number;
}

const MAX_RECENT_SAMPLES = 200;

function pushSample(samples: number[], durationMs: number): void {
  samples.push(durationMs);
  if (samples.length > MAX_RECENT_SAMPLES) {
    samples.shift();
  }
}

function computePercentile(samples: number[], percentile: number): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((percentile / 100) * sorted.length) - 1)
  );
  return Math.round(sorted[idx]);
}

class MetricsCollector {
  private readonly startedAt = Date.now();
  private apiRoutes = new Map<string, LatencyBucket>();
  private jobs = new Map<string, JobBucket>();
  private llmCalls = new Map<string, LlmBucket>();

  recordApiRequest(route: string, statusCode: number, durationMs: number): void {
    const bucket = this.apiRoutes.get(route) || {
      count: 0,
      errorCount: 0,
      totalDurationMs: 0,
      maxDurationMs: 0,
      recentDurations: [],
    };

    const safeDuration = Math.max(0, Math.round(durationMs));
    bucket.count += 1;
    if (statusCode >= 400) {
      bucket.errorCount += 1;
    }
    bucket.totalDurationMs += safeDuration;
    bucket.maxDurationMs = Math.max(bucket.maxDurationMs, safeDuration);
    pushSample(bucket.recentDurations, safeDuration);

    this.apiRoutes.set(route, bucket);
  }

  recordJobRun(
    jobType: string,
    status: "completed" | "failed",
    durationMs: number,
    retries = 0
  ): void {
    const bucket = this.jobs.get(jobType) || {
      completed: 0,
      failed: 0,
      retries: 0,
      totalDurationMs: 0,
    };

    if (status === "completed") {
      bucket.completed += 1;
    } else {
      bucket.failed += 1;
    }
    bucket.retries += retries;
    bucket.totalDurationMs += Math.max(0, Math.round(durationMs));

    this.jobs.set(jobType, bucket);
  }

  recordLlmCall(
    provider: string,
    model: string,
    operation: "chat" | "stream" | "embed",
    durationMs: number,
    options: {
      isError?: boolean;
      isQuotaError?: boolean;
      fallback?: boolean;
      totalTokens?: number;
    } = {}
  ): void {
    const key = `${provider}:${model}:${operation}`;
    const bucket = this.llmCalls.get(key) || {
      calls: 0,
      errors: 0,
      quotaErrors: 0,
      fallbacks: 0,
      totalDurationMs: 0,
      totalTokens: 0,
    };

    bucket.calls += 1;
    if (options.isError) bucket.errors += 1;
    if (options.isQuotaError) bucket.quotaErrors += 1;
    if (options.fallback) bucket.fallbacks += 1;
    bucket.totalDurationMs += Math.max(0, Math.round(durationMs));
    if (options.totalTokens && options.totalTokens > 0) {
      bucket.totalTokens += options.totalTokens;
    }

    this.llmCalls.set(key, bucket);
  }

  getSnapshot() {
    const routes: Record<string, unknown> = {};
    for (const [route, bucket] of this.apiRoutes.entries()) {
      routes[route] = {
        requests: bucket.count,
        errors: bucket.errorCount,
        errorRate: bucket.count > 0 ? Number((bucket.errorCount / bucket.count).toFixed(4)) : 0,
        avgLatencyMs: bucket.count > 0 ? Math.round(bucket.totalDurationMs / bucket.count) : 0,
        p95LatencyMs: computePercentile(bucket.recentDurations, 95),
        maxLatencyMs: bucket.maxDurationMs,
      };
    }

    const jobs: Record<string, unknown> = {};
    for (const [jobType, bucket] of this.jobs.entries()) {
      const total = bucket.completed + bucket.failed;
      jobs[jobType] = {
        completed: bucket.completed,
        failed: bucket.failed,
        retries: bucket.retries,
        avgDurationMs: total > 0 ? Math.round(bucket.totalDurationMs / total) : 0,
      };
    }

    const llm: Record<string, unknown> = {};
    for (const [key, bucket] of this.llmCalls.entries()) {
      llm[key] = {
        calls: bucket.calls,
        errors: bucket.errors,
        quotaErrors: bucket.quotaErrors,
        fallbacks: bucket.fallbacks,
        avgLatencyMs: bucket.calls > 0 ? Math.round(bucket.totalDurationMs / bucket.calls) : 0,
        totalTokens: bucket.totalTokens,
      };
    }

    return {
      uptimeSeconds: Math.round((Date.now() - this.startedAt) / 1000),
      routes,
      jobs,
      llm,
    };
  }

  reset(): void {
    this.apiRoutes.clear();
    this.jobs.clear();
    this.llmCalls.clear();
  }
}

export const metrics = new MetricsCollector();

