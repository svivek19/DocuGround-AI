import { describe, it, expect, vi, beforeEach } from "vitest";
import { IngestionService } from "@/services/ingestion.service";
import { DocumentRepository } from "@/repositories/document.repository";
import { ChunkRepository } from "@/repositories/chunk.repository";
import { ExtractionService } from "@/services/extraction.service";
import { EmbeddingService } from "@/services/embedding.service";

describe("IngestionService Pipeline", () => {
  const workspaceId = "11111111-1111-1111-1111-111111111111";
  const documentId = "22222222-2222-2222-2222-222222222222";

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("completes ingestion workflow: QUEUED -> PROCESSING -> COMPLETED with chunks", async () => {
    const mockDoc = {
      id: documentId,
      workspaceId,
      uploadedBy: "user-123",
      filename: "architecture.md",
      storagePath: `${workspaceId}/${documentId}/architecture.md`,
      mimeType: "text/markdown",
      fileSize: 500,
      checksum: "sha256-mock",
      status: "QUEUED" as const,
      errorMessage: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const statusUpdates: string[] = [];

    vi.spyOn(DocumentRepository, "getById").mockResolvedValue(mockDoc);
    vi.spyOn(DocumentRepository, "updateStatus").mockImplementation(
      async (_wsId, _docId, status, err) => {
        statusUpdates.push(status);
        return { ...mockDoc, status, errorMessage: err || null };
      }
    );
    vi.spyOn(ChunkRepository, "deleteChunksByDocument").mockResolvedValue(undefined);
    vi.spyOn(DocumentRepository, "downloadDocument").mockResolvedValue(
      Buffer.from("# System Architecture\n\nDocuGround AI ingestion pipeline.")
    );
    vi.spyOn(ExtractionService, "extractFromFile").mockResolvedValue({
      text: "# System Architecture\n\nDocuGround AI ingestion pipeline.",
      pages: [{ pageNumber: 1, text: "# System Architecture\n\nDocuGround AI ingestion pipeline." }],
      totalPages: 1,
      metadata: {
        filename: "architecture.md",
        mimeType: "text/markdown",
        charCount: 60,
        isScannedOrEmpty: false,
      },
    });
    vi.spyOn(EmbeddingService, "generateBatchEmbeddings").mockResolvedValue([
      new Array(768).fill(0.01),
    ]);
    vi.spyOn(ChunkRepository, "insertChunks").mockResolvedValue(undefined);

    const result = await IngestionService.processDocument(workspaceId, documentId);

    expect(statusUpdates).toEqual(["PROCESSING", "COMPLETED"]);
    expect(result.status).toBe("COMPLETED");
    expect(ChunkRepository.insertChunks).toHaveBeenCalledTimes(1);
  });

  it("transitions to FAILED if text extraction fails", async () => {
    const mockDoc = {
      id: documentId,
      workspaceId,
      uploadedBy: "user-123",
      filename: "corrupt.pdf",
      storagePath: `${workspaceId}/${documentId}/corrupt.pdf`,
      mimeType: "application/pdf",
      fileSize: 100,
      checksum: "sha256-mock",
      status: "QUEUED" as const,
      errorMessage: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const statusUpdates: string[] = [];

    vi.spyOn(DocumentRepository, "getById").mockResolvedValue(mockDoc);
    vi.spyOn(DocumentRepository, "updateStatus").mockImplementation(
      async (_wsId, _docId, status, err) => {
        statusUpdates.push(status);
        return { ...mockDoc, status, errorMessage: err || null };
      }
    );
    vi.spyOn(ChunkRepository, "deleteChunksByDocument").mockResolvedValue(undefined);
    vi.spyOn(DocumentRepository, "downloadDocument").mockResolvedValue(Buffer.from("bad data"));
    vi.spyOn(ExtractionService, "extractFromFile").mockRejectedValue(
      new Error("PDF is password-protected or corrupt")
    );

    await expect(
      IngestionService.processDocument(workspaceId, documentId)
    ).rejects.toThrow("PDF is password-protected or corrupt");

    expect(statusUpdates).toEqual(["PROCESSING", "FAILED"]);
  });
});

