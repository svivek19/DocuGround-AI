import { describe, it, expect } from "vitest";
import { CreateChunkSchema, SearchQuerySchema } from "@/schemas/chunks";

describe("Document Chunks & Vector Search Schemas", () => {
  describe("CreateChunkSchema Validation", () => {
    it("validates a well-formed document chunk with 768-dim embedding", () => {
      const dummyEmbedding = new Array(768).fill(0.0123);
      const validChunk = CreateChunkSchema.parse({
        documentId: "123e4567-e89b-12d3-a456-426614174000",
        workspaceId: "987fcdeb-51a2-43f7-9876-ba0987654321",
        chunkIndex: 0,
        content: "This is the first grounded knowledge chunk from the architecture spec.",
        pageNumber: 1,
        tokenCount: 15,
        embedding: dummyEmbedding,
        metadata: { section: "Introduction" },
      });

      expect(validChunk.chunkIndex).toBe(0);
      expect(validChunk.pageNumber).toBe(1);
      expect(validChunk.embedding?.length).toBe(768);
    });

    it("allows chunk creation without embedding before vector processing", () => {
      const chunk = CreateChunkSchema.parse({
        documentId: "123e4567-e89b-12d3-a456-426614174000",
        workspaceId: "987fcdeb-51a2-43f7-9876-ba0987654321",
        chunkIndex: 1,
        content: "Raw chunk waiting for Gemini embedding pipeline.",
        pageNumber: null,
      });

      expect(chunk.embedding).toBeUndefined();
      expect(chunk.pageNumber).toBeNull();
      expect(chunk.tokenCount).toBe(0);
    });

    it("rejects non-768 dimension embeddings", () => {
      const invalidEmbedding = [0.1, 0.2, 0.3]; // length 3, not 768
      expect(() =>
        CreateChunkSchema.parse({
          documentId: "123e4567-e89b-12d3-a456-426614174000",
          workspaceId: "987fcdeb-51a2-43f7-9876-ba0987654321",
          chunkIndex: 0,
          content: "Invalid dimension chunk",
          embedding: invalidEmbedding,
        })
      ).toThrow();
    });

    it("rejects negative chunkIndex or invalid UUIDs", () => {
      expect(() =>
        CreateChunkSchema.parse({
          documentId: "not-a-uuid",
          workspaceId: "987fcdeb-51a2-43f7-9876-ba0987654321",
          chunkIndex: -1,
          content: "Test",
        })
      ).toThrow();
    });
  });

  describe("SearchQuerySchema Validation", () => {
    it("accepts valid search queries with default threshold and count", () => {
      const parsed = SearchQuerySchema.parse({
        query: "What is the token expiration policy?",
      });

      expect(parsed.query).toBe("What is the token expiration policy?");
      expect(parsed.matchThreshold).toBe(0.5);
      expect(parsed.matchCount).toBe(10);
    });

    it("coerces and respects custom matchThreshold and matchCount", () => {
      const parsed = SearchQuerySchema.parse({
        query: "Database failover procedure",
        matchThreshold: "0.75",
        matchCount: "25",
      });

      expect(parsed.matchThreshold).toBe(0.75);
      expect(parsed.matchCount).toBe(25);
    });

    it("rejects empty or whitespace-only search queries", () => {
      expect(() =>
        SearchQuerySchema.parse({
          query: "   ",
        })
      ).toThrow("Search query cannot be empty");
    });

    it("rejects matchThreshold outside [0, 1]", () => {
      expect(() =>
        SearchQuerySchema.parse({
          query: "test",
          matchThreshold: 1.5,
        })
      ).toThrow();

      expect(() =>
        SearchQuerySchema.parse({
          query: "test",
          matchThreshold: -0.1,
        })
      ).toThrow();
    });

    it("rejects matchCount exceeding maximum boundary of 50", () => {
      expect(() =>
        SearchQuerySchema.parse({
          query: "test",
          matchCount: 100,
        })
      ).toThrow();
    });
  });
});

