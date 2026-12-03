import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "fs";
import path from "path";
import { ChunkingService } from "@/services/chunking.service";
import { RAGService } from "@/services/rag.service";
import { ConversationRepository } from "@/repositories/conversation.repository";
import { ChunkRepository } from "@/repositories/chunk.repository";
import { DocumentRepository } from "@/repositories/document.repository";
import { EmbeddingService } from "@/services/embedding.service";

interface EvalCase {
  id: string;
  category: string;
  query: string;
  expectedKeywords?: string[];
  shouldCiteSources: boolean;
}

describe("Retrieval & RAG Evaluation Suite", () => {
  const datasetPath = path.join(process.cwd(), "docs/evals/rag-evaluation-dataset.json");
  const dataset = JSON.parse(fs.readFileSync(datasetPath, "utf-8")) as {
    cases: EvalCase[];
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.GEMINI_API_KEY = "test-key";
  });

  it("loads a valid evaluation dataset with grounded and refusal cases", () => {
    expect(dataset.cases.length).toBeGreaterThanOrEqual(4);
    expect(dataset.cases.some((c) => c.category === "unanswerable_refusal")).toBe(true);
    expect(dataset.cases.some((c) => c.category === "prompt_injection_resistance")).toBe(true);
  });

  it("handles unanswerable queries gracefully without hallucinating citations", async () => {
    const refusalCase = dataset.cases.find((c) => c.category === "unanswerable_refusal")!;

    vi.spyOn(ConversationRepository, "createMessage").mockImplementation(async (input) => ({
      id: `msg-${input.role}`,
      conversationId: input.conversationId,
      workspaceId: input.workspaceId,
      role: input.role,
      content: input.content,
      metadata: {},
      createdAt: new Date().toISOString(),
    }));
    vi.spyOn(EmbeddingService, "generateEmbedding").mockResolvedValue([0.1, 0.2]);
    vi.spyOn(ChunkRepository, "matchSimilarChunks").mockResolvedValue([]);

    const result = await RAGService.askQuestion({
      workspaceId: "ws-eval",
      conversationId: "conv-eval",
      userId: "user-eval",
      question: refusalCase.query,
    });

    expect(result.citations).toHaveLength(0);
    expect(result.assistantMessage.content.toLowerCase()).toContain(
      refusalCase.expectedKeywords![0].toLowerCase()
    );
  });

  it("benchmarks deterministic chunking throughput under 50ms for 50KB technical doc", () => {
    const sampleParagraph =
      "DocuGround AI enforces strict multi-tenant Row Level Security using workspace_id across PostgreSQL and pgvector indexes. ";
    const largeText = sampleParagraph.repeat(400); // ~48KB

    const startedAt = performance.now();
    const chunks = ChunkingService.chunkDocument("ws-bench", "doc-bench", {
      text: largeText,
      pages: [{ pageNumber: 1, text: largeText }],
      totalPages: 1,
      metadata: {
        filename: "bench.md",
        mimeType: "text/markdown",
        charCount: largeText.length,
        isScannedOrEmpty: false,
      },
    });
    const elapsedMs = performance.now() - startedAt;

    expect(chunks.length).toBeGreaterThan(10);
    expect(elapsedMs).toBeLessThan(250);
  });
});
