import { logger } from "@/lib/observability/logger";
import { metrics } from "@/lib/observability/metrics";

export interface EmbeddingOptions {
  model?: string;
  outputDimensionality?: number;
  maxRetries?: number;
}

export class EmbeddingService {
  private static readonly DEFAULT_MODEL =
    process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
  private static readonly DEFAULT_DIMENSION = 768;
  private static readonly DEFAULT_MAX_RETRIES = 3;
  private static readonly BATCH_SIZE = 50; // Gemini API limit per batch

  private static getApiKey(): string {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error(
        "GEMINI_API_KEY environment variable is not set. Please add it to .env.local"
      );
    }
    return key;
  }

  /**
   * Helper that retries transient failures with exponential backoff
   */
  private static async executeWithRetry<T>(
    operation: () => Promise<T>,
    maxRetries = this.DEFAULT_MAX_RETRIES
  ): Promise<T> {
    let attempt = 0;
    while (true) {
      try {
        return await operation();
      } catch (err: any) {
        attempt++;
        const isRateLimit =
          err.message?.includes("429") || err.message?.includes("RESOURCE_EXHAUSTED");
        const isTransient =
          isRateLimit ||
          err.message?.includes("503") ||
          err.message?.includes("500") ||
          err.message?.includes("fetch failed");

        if (attempt >= maxRetries || !isTransient) {
          throw err;
        }

        logger.warn("gemini.embed.retry", {
          provider: "gemini",
          attempt,
          isRateLimit,
          error: err,
        });

        // Exponential backoff with jitter (1s, 2s, 4s...)
        const delay = Math.pow(2, attempt) * 1000 + Math.random() * 500;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  /**
   * Generates a 768-dimensional vector embedding for a single text string
   */
  static async generateEmbedding(
    text: string,
    options: EmbeddingOptions = {}
  ): Promise<number[]> {
    if (!text || text.trim().length === 0) {
      throw new Error("Cannot generate embedding for empty text.");
    }

    const apiKey = this.getApiKey();
    const model = options.model || this.DEFAULT_MODEL;
    const outputDimensionality =
      options.outputDimensionality || this.DEFAULT_DIMENSION;

    return this.executeWithRetry(async () => {
      const startedAt = Date.now();
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${apiKey}`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: `models/${model}`,
          content: { parts: [{ text }] },
          outputDimensionality,
        }),
      });

      const durationMs = Date.now() - startedAt;
      if (!response.ok) {
        metrics.recordLlmCall("gemini", model, "embed", durationMs, {
          isError: true,
          isQuotaError: response.status === 429,
        });
        const errorBody = await response.text();
        throw new Error(
          `Gemini Embed API error (HTTP ${response.status}): ${errorBody}`
        );
      }

      metrics.recordLlmCall("gemini", model, "embed", durationMs);
      const data = await response.json();
      const values = data.embedding?.values;
      if (!values || !Array.isArray(values)) {
        throw new Error(
          "Malformed response from Gemini Embed API: missing embedding values"
        );
      }

      return values;
    }, options.maxRetries);
  }

  /**
   * Generates embeddings in batches for an array of texts (e.g. document chunks)
   */
  static async generateBatchEmbeddings(
    texts: string[],
    options: EmbeddingOptions = {}
  ): Promise<number[][]> {
    if (texts.length === 0) return [];

    const apiKey = this.getApiKey();
    const model = options.model || this.DEFAULT_MODEL;
    const outputDimensionality =
      options.outputDimensionality || this.DEFAULT_DIMENSION;

    const allEmbeddings: number[][] = [];

    // Slice texts into batches of at most BATCH_SIZE (50)
    for (let i = 0; i < texts.length; i += this.BATCH_SIZE) {
      const batch = texts.slice(i, i + this.BATCH_SIZE);

      const batchResults = await this.executeWithRetry(async () => {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:batchEmbedContents?key=${apiKey}`;
        const requests = batch.map((text) => ({
          model: `models/${model}`,
          content: { parts: [{ text }] },
          outputDimensionality,
        }));

        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ requests }),
        });

        if (!response.ok) {
          const errorBody = await response.text();
          throw new Error(
            `Gemini Batch Embed API error (HTTP ${response.status}): ${errorBody}`
          );
        }

        const data = await response.json();
        if (!data.embeddings || !Array.isArray(data.embeddings)) {
          throw new Error(
            "Malformed response from Gemini Batch Embed API: missing embeddings array"
          );
        }

        return data.embeddings.map((item: any) => item.values as number[]);
      }, options.maxRetries);

      allEmbeddings.push(...batchResults);
    }

    return allEmbeddings;
  }
}

