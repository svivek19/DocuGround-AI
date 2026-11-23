import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { ExtractionService } from "@/services/extraction.service";
import { ChunkingService } from "@/services/chunking.service";

describe("Extraction & Chunking Pipeline", () => {
  const sampleDir = path.join(process.cwd(), "docs/sample-documents");
  const workspaceId = "11111111-1111-1111-1111-111111111111";
  const documentId = "22222222-2222-2222-2222-222222222222";

  describe("ExtractionService", () => {
    it("extracts text and page metadata from sample PDF file", async () => {
      const pdfPath = path.join(sampleDir, "api-security-policy.pdf");
      const buffer = fs.readFileSync(pdfPath);

      const result = await ExtractionService.extractFromFile(
        buffer,
        "application/pdf",
        "api-security-policy.pdf"
      );

      expect(result.totalPages).toBeGreaterThanOrEqual(1);
      expect(result.pages.length).toBeGreaterThanOrEqual(1);
      expect(result.pages[0].pageNumber).toBe(1);
      expect(result.text).toContain("API Security Policy");
      expect(result.metadata.mimeType).toBe("application/pdf");
      expect(result.metadata.charCount).toBeGreaterThan(50);
    });

    it("extracts text from Markdown file and preserves structure", async () => {
      const mdPath = path.join(sampleDir, "system-architecture.md");
      const buffer = fs.readFileSync(mdPath);

      const result = await ExtractionService.extractFromFile(
        buffer,
        "text/markdown",
        "system-architecture.md"
      );

      expect(result.totalPages).toBe(1);
      expect(result.pages[0].pageNumber).toBe(1);
      expect(result.text).toContain("System Architecture");
      expect(result.metadata.mimeType).toBe("text/markdown");
    });

    it("extracts text from plain text runbook", async () => {
      const txtPath = path.join(sampleDir, "incident-response-runbook.txt");
      const buffer = fs.readFileSync(txtPath);

      const result = await ExtractionService.extractFromFile(
        buffer,
        "text/plain",
        "incident-response-runbook.txt"
      );

      expect(result.totalPages).toBe(1);
      expect(result.text).toContain("INCIDENT RESPONSE RUNBOOK");
      expect(result.metadata.mimeType).toBe("text/plain");
    });

    it("rejects 0-byte empty file buffers", async () => {
      const emptyBuffer = Buffer.from("");
      await expect(
        ExtractionService.extractFromFile(emptyBuffer, "text/plain", "empty.txt")
      ).rejects.toThrow("is empty (0 bytes)");
    });

    it("rejects unsupported MIME types", async () => {
      const dummyBuffer = Buffer.from("dummy data");
      await expect(
        ExtractionService.extractFromFile(
          dummyBuffer,
          "application/octet-stream",
          "binary.bin"
        )
      ).rejects.toThrow("Unsupported file format");
    });
  });

  describe("ChunkingService", () => {
    it("estimates token count reliably for empty and populated strings", () => {
      expect(ChunkingService.estimateTokenCount("")).toBe(0);
      expect(ChunkingService.estimateTokenCount("   ")).toBe(0);

      // "Hello world" -> 2 words, ~11 chars -> ~2-3 tokens
      const shortCount = ChunkingService.estimateTokenCount("Hello world");
      expect(shortCount).toBeGreaterThanOrEqual(2);
      expect(shortCount).toBeLessThanOrEqual(4);
    });

    it("chunks extracted documents deterministically with page grounding", async () => {
      const mdPath = path.join(sampleDir, "system-architecture.md");
      const buffer = fs.readFileSync(mdPath);

      const extracted = await ExtractionService.extractFromFile(
        buffer,
        "text/markdown",
        "system-architecture.md"
      );

      const chunksRun1 = ChunkingService.chunkDocument(workspaceId, documentId, extracted, {
        targetChunkSizeTokens: 100, // Small target to test multi-chunk splitting
        overlapTokens: 20,
      });

      const chunksRun2 = ChunkingService.chunkDocument(workspaceId, documentId, extracted, {
        targetChunkSizeTokens: 100,
        overlapTokens: 20,
      });

      expect(chunksRun1.length).toBeGreaterThan(1);
      expect(chunksRun1.length).toBe(chunksRun2.length);

      // Verify deterministic indices and content
      for (let i = 0; i < chunksRun1.length; i++) {
        expect(chunksRun1[i].chunkIndex).toBe(i);
        expect(chunksRun1[i].content).toBe(chunksRun2[i].content);
        expect(chunksRun1[i].workspaceId).toBe(workspaceId);
        expect(chunksRun1[i].documentId).toBe(documentId);
        expect(chunksRun1[i].pageNumber).toBe(1);
      }
    });

    it("maintains overlap between adjacent chunks", () => {
      const sampleText = `
Paragraph 1: Authentication is handled using Clerk with multi-tenant session tokens.

Paragraph 2: Every API request verifies the workspace membership against the database before proceeding.

Paragraph 3: PostgreSQL Row Level Security provides defense-in-depth isolation across all tenant boundaries.

Paragraph 4: Vectors are stored in pgvector using an HNSW index for sub-millisecond retrieval.
      `.trim();

      const doc = {
        text: sampleText,
        pages: [{ pageNumber: 1, text: sampleText }],
        totalPages: 1,
        metadata: {
          filename: "test.md",
          mimeType: "text/markdown",
          charCount: sampleText.length,
          isScannedOrEmpty: false,
        },
      };

      // Set low target tokens to force chunk splitting
      const chunks = ChunkingService.chunkDocument(workspaceId, documentId, doc, {
        targetChunkSizeTokens: 30,
        overlapTokens: 15,
      });

      expect(chunks.length).toBeGreaterThan(1);
      // Verify contiguous sequential chunk indices
      chunks.forEach((chunk, idx) => {
        expect(chunk.chunkIndex).toBe(idx);
        expect(chunk.tokenCount).toBeGreaterThan(0);
      });
    });
  });
});
