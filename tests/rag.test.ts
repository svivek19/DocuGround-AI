import { describe, it, expect, vi, beforeEach } from "vitest";
import { RAGService } from "@/services/rag.service";
import { ChunkRepository } from "@/repositories/chunk.repository";
import { ConversationRepository } from "@/repositories/conversation.repository";
import { DocumentRepository } from "@/repositories/document.repository";
import { EmbeddingService } from "@/services/embedding.service";

describe("RAGService", () => {
  const workspaceId = "11111111-1111-1111-1111-111111111111";
  const conversationId = "22222222-2222-2222-2222-222222222222";
  const userId = "33333333-3333-3333-3333-333333333333";

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.GEMINI_API_KEY = "test-api-key";
  });

  it("returns fallback message when no relevant chunks are found", async () => {
    vi.spyOn(ConversationRepository, "createMessage").mockImplementation(async (input) => ({
      id: "msg-1",
      conversationId: input.conversationId,
      workspaceId: input.workspaceId,
      role: input.role,
      content: input.content,
      metadata: {},
      createdAt: new Date().toISOString(),
    }));

    vi.spyOn(EmbeddingService, "generateEmbedding").mockResolvedValue(new Array(768).fill(0.1));
    vi.spyOn(ChunkRepository, "matchSimilarChunks").mockResolvedValue([]);

    const result = await RAGService.askQuestion({
      workspaceId,
      conversationId,
      userId,
      question: "What is the token expiration policy?",
    });

    expect(result.assistantMessage.content).toContain("could not find any relevant documentation");
    expect(result.citations).toHaveLength(0);
  });

  it("injects chunks and returns verified citations when relevant docs exist", async () => {
    vi.spyOn(ConversationRepository, "createMessage").mockImplementation(async (input) => ({
      id: "msg-1",
      conversationId: input.conversationId,
      workspaceId: input.workspaceId,
      role: input.role,
      content: input.content,
      metadata: {},
      createdAt: new Date().toISOString(),
    }));

    vi.spyOn(EmbeddingService, "generateEmbedding").mockResolvedValue(new Array(768).fill(0.1));
    vi.spyOn(ChunkRepository, "matchSimilarChunks").mockResolvedValue([
      {
        id: "chunk-1",
        documentId: "doc-1",
        workspaceId,
        chunkIndex: 0,
        content: "Tokens expire after exactly 60 minutes.",
        pageNumber: 1,
        similarity: 0.88,
        metadata: {},
      },
    ]);

    vi.spyOn(DocumentRepository, "getById").mockResolvedValue({
      id: "doc-1",
      workspaceId,
      uploadedBy: userId,
      filename: "api-security-policy.pdf",
      storagePath: "test/path",
      mimeType: "application/pdf",
      fileSize: 1000,
      checksum: null,
      status: "COMPLETED",
      errorMessage: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    vi.spyOn(ConversationRepository, "createCitations").mockResolvedValue(undefined);

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: "According to the security policy [1], tokens expire after 60 minutes.",
                },
              ],
            },
          },
        ],
      }),
    });

    const result = await RAGService.askQuestion({
      workspaceId,
      conversationId,
      userId,
      question: "How long do tokens last?",
    });

    expect(result.assistantMessage.content).toContain("tokens expire after 60 minutes");
    expect(result.citations).toHaveLength(1);
    expect(result.citations[0].documentName).toBe("api-security-policy.pdf");
    expect(result.citations[0].pageNumber).toBe(1);
  });

  it("gracefully falls back to secondary model if primary model returns 404", async () => {
    vi.spyOn(ConversationRepository, "createMessage").mockImplementation(async (input) => ({
      id: "msg-1",
      conversationId: input.conversationId,
      workspaceId: input.workspaceId,
      role: input.role,
      content: input.content,
      metadata: {},
      createdAt: new Date().toISOString(),
    }));

    vi.spyOn(EmbeddingService, "generateEmbedding").mockResolvedValue(new Array(768).fill(0.1));
    vi.spyOn(ChunkRepository, "matchSimilarChunks").mockResolvedValue([
      {
        id: "chunk-1",
        documentId: "doc-1",
        workspaceId,
        chunkIndex: 0,
        content: "Database pool max size is 50 connections.",
        pageNumber: 2,
        similarity: 0.9,
        metadata: {},
      },
    ]);

    vi.spyOn(DocumentRepository, "getById").mockResolvedValue({
      id: "doc-1",
      workspaceId,
      uploadedBy: userId,
      filename: "architecture-spec.pdf",
      storagePath: "test/path",
      mimeType: "application/pdf",
      fileSize: 1000,
      checksum: null,
      status: "COMPLETED",
      errorMessage: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    vi.spyOn(ConversationRepository, "createCitations").mockResolvedValue(undefined);

    // First call returns 404 (model not found), second call returns 200 (fallback model)
    let callCount = 0;
    global.fetch = vi.fn().mockImplementation(async () => {
      callCount++;
      if (callCount === 1) {
        return {
          ok: false,
          status: 404,
          text: async () => JSON.stringify({ error: { message: "models/gemini-2.5-flash-lite is no longer available" } }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: "The max pool size is 50 connections [1]." }],
              },
            },
          ],
        }),
      };
    });

    const result = await RAGService.askQuestion({
      workspaceId,
      conversationId,
      userId,
      question: "What is the db pool size?",
    });

    expect(callCount).toBeGreaterThanOrEqual(2);
    expect(result.assistantMessage.content).toContain("50 connections");
    expect(result.citations).toHaveLength(1);
  });
});

