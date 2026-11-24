import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { EmbeddingService } from "@/services/embedding.service";

describe("EmbeddingService", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv, GEMINI_API_KEY: "test-gemini-key" };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("throws an error if GEMINI_API_KEY is not defined", async () => {
    delete process.env.GEMINI_API_KEY;
    await expect(EmbeddingService.generateEmbedding("Test")).rejects.toThrow(
      "GEMINI_API_KEY environment variable is not set"
    );
  });

  it("rejects empty or whitespace-only text", async () => {
    await expect(EmbeddingService.generateEmbedding("   ")).rejects.toThrow(
      "Cannot generate embedding for empty text"
    );
  });

  it("successfully generates 768-dim embedding via fetch", async () => {
    const mockVector = new Array(768).fill(0.123);
    const mockResponse = {
      ok: true,
      json: async () => ({
        embedding: { values: mockVector },
      }),
    };

    global.fetch = vi.fn().mockResolvedValue(mockResponse);

    const embedding = await EmbeddingService.generateEmbedding(
      "DocuGround AI engineering docs"
    );

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(embedding).toHaveLength(768);
    expect(embedding[0]).toBe(0.123);
  });

  it("batches text chunks into sub-batches of 50 and aggregates results", async () => {
    const mockVector = new Array(768).fill(0.5);
    const texts = Array.from({ length: 65 }, (_, i) => `Chunk ${i}`);

    global.fetch = vi.fn().mockImplementation(async (_url, options) => {
      const body = JSON.parse(options.body);
      return {
        ok: true,
        json: async () => ({
          embeddings: body.requests.map(() => ({ values: mockVector })),
        }),
      };
    });

    const results = await EmbeddingService.generateBatchEmbeddings(texts);

    // 65 items with batch size 50 -> 2 fetch calls (50 + 15)
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(results).toHaveLength(65);
    expect(results[0]).toHaveLength(768);
  });

  it("retries on transient 429 rate limit error before succeeding", async () => {
    const mockVector = new Array(768).fill(0.42);

    let callCount = 0;
    global.fetch = vi.fn().mockImplementation(async () => {
      callCount++;
      if (callCount === 1) {
        return {
          ok: false,
          status: 429,
          text: async () => "RESOURCE_EXHAUSTED",
        };
      }
      return {
        ok: true,
        json: async () => ({
          embedding: { values: mockVector },
        }),
      };
    });

    const embedding = await EmbeddingService.generateEmbedding("Retry test", {
      maxRetries: 2,
    });

    expect(callCount).toBe(2);
    expect(embedding).toHaveLength(768);
  });
});

