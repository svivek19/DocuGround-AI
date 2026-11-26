import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  createLogger,
  getOrCreateRequestId,
  redactPayload,
  redactString,
} from "@/lib/observability/logger";
import { metrics } from "@/lib/observability/metrics";

describe("Observability Logger & Redaction", () => {
  it("redacts API keys, Bearer tokens, and query credentials from strings", () => {
    const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=AIzaSyDummyKey1234567890123456";
    expect(redactString(url)).not.toContain("AIzaSyDummyKey1234567890123456");
    expect(redactString(url)).toContain("[REDACTED]");

    const authHeader = "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.sig";
    expect(redactString(authHeader)).toBe("Bearer [REDACTED]");
  });

  it("redacts sensitive keys such as prompt, documentContent, and serviceRoleKey", () => {
    const sanitized = redactPayload({
      workspaceId: "ws-123",
      apiKey: "super-secret",
      serviceRoleKey: "sb-secret",
      prompt: "Secret system prompt",
      documentContent: "Private PDF body",
      nested: {
        authorization: "Bearer secret-token",
        chunkCount: 12,
      },
    }) as Record<string, any>;

    expect(sanitized.workspaceId).toBe("ws-123");
    expect(sanitized.apiKey).toBe("[REDACTED]");
    expect(sanitized.serviceRoleKey).toBe("[REDACTED]");
    expect(sanitized.prompt).toBe("[REDACTED]");
    expect(sanitized.documentContent).toBe("[REDACTED]");
    expect(sanitized.nested.authorization).toBe("[REDACTED]");
    expect(sanitized.nested.chunkCount).toBe(12);
  });

  it("propagates incoming x-request-id or generates a UUID", () => {
    const headersWithId = new Headers({ "x-request-id": "req-abc-123" });
    expect(getOrCreateRequestId(headersWithId)).toBe("req-abc-123");

    const generated = getOrCreateRequestId(new Headers());
    expect(generated).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it("emits structured JSON logs with bound correlation context", () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    const reqLogger = createLogger({
      requestId: "req-1",
      workspaceId: "ws-1",
      userId: "usr-1",
    });

    reqLogger.info("api.request.completed", {
      statusCode: 200,
      durationMs: 42,
      apiKey: "should-be-redacted",
    });

    expect(spy).toHaveBeenCalledTimes(1);
    const parsed = JSON.parse(spy.mock.calls[0][0]);
    expect(parsed.level).toBe("info");
    expect(parsed.event).toBe("api.request.completed");
    expect(parsed.requestId).toBe("req-1");
    expect(parsed.workspaceId).toBe("ws-1");
    expect(parsed.userId).toBe("usr-1");
    expect(parsed.apiKey).toBe("[REDACTED]");
    spy.mockRestore();
  });
});

describe("Observability Metrics Collector", () => {
  beforeEach(() => {
    metrics.reset();
  });

  it("tracks API route requests, error rates, and latency percentiles", () => {
    metrics.recordApiRequest("/api/workspaces/[id]/chat", 200, 100);
    metrics.recordApiRequest("/api/workspaces/[id]/chat", 200, 200);
    metrics.recordApiRequest("/api/workspaces/[id]/chat", 500, 300);

    const snapshot = metrics.getSnapshot() as any;
    const chatStats = snapshot.routes["/api/workspaces/[id]/chat"];
    expect(chatStats.requests).toBe(3);
    expect(chatStats.errors).toBe(1);
    expect(chatStats.errorRate).toBeCloseTo(0.3333, 3);
    expect(chatStats.avgLatencyMs).toBe(200);
    expect(chatStats.maxLatencyMs).toBe(300);
  });

  it("tracks job runs and LLM quota errors", () => {
    metrics.recordJobRun("document_ingestion", "completed", 1250);
    metrics.recordJobRun("document_ingestion", "failed", 400, 2);
    metrics.recordLlmCall("gemini", "gemini-3.5-flash-lite", "chat", 850, {
      totalTokens: 512,
    });
    metrics.recordLlmCall("gemini", "gemini-3.5-flash-lite", "chat", 120, {
      isError: true,
      isQuotaError: true,
    });

    const snapshot = metrics.getSnapshot() as any;
    expect(snapshot.jobs.document_ingestion.completed).toBe(1);
    expect(snapshot.jobs.document_ingestion.failed).toBe(1);
    expect(snapshot.jobs.document_ingestion.retries).toBe(2);

    const llmStats = snapshot.llm["gemini:gemini-3.5-flash-lite:chat"];
    expect(llmStats.calls).toBe(2);
    expect(llmStats.errors).toBe(1);
    expect(llmStats.quotaErrors).toBe(1);
    expect(llmStats.totalTokens).toBe(512);
  });
});

