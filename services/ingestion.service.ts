import { DocumentRepository } from "@/repositories/document.repository";
import { ChunkRepository } from "@/repositories/chunk.repository";
import { MemberRepository } from "@/repositories/member.repository";
import { ExtractionService } from "./extraction.service";
import { ChunkingService } from "./chunking.service";
import { EmbeddingService } from "./embedding.service";
import { DocumentItem } from "@/types/documents";

export class IngestionService {
  /**
   * Executes the asynchronous processing pipeline for an uploaded document:
   * 1. Status: QUEUED -> PROCESSING
   * 2. Clear old chunks (idempotent re-run)
   * 3. Download from storage
   * 4. Extract text (PDF / MD / TXT)
   * 5. Token-aware chunking with overlap & citations
   * 6. Batch vector embeddings via Gemini
   * 7. Storage in Supabase pgvector document_chunks table
   * 8. Status: PROCESSING -> COMPLETED (or FAILED)
   */
  static async processDocument(
    workspaceId: string,
    documentId: string
  ): Promise<DocumentItem> {
    const doc = await DocumentRepository.getById(workspaceId, documentId);
    if (!doc) {
      throw new Error(`Document ${documentId} not found in workspace ${workspaceId}`);
    }

    if (doc.status === "DELETING") {
      throw new Error("Document is being deleted, skipping ingestion.");
    }

    // Step 1: Transition to PROCESSING
    await DocumentRepository.updateStatus(workspaceId, documentId, "PROCESSING");

    try {
      // Step 2: Clear old chunks if reprocessing
      await ChunkRepository.deleteChunksByDocument(workspaceId, documentId);

      // Step 3: Download document buffer from storage
      const fileBuffer = await DocumentRepository.downloadDocument(doc.storagePath);

      // Step 4: Extract text and page boundaries
      const extracted = await ExtractionService.extractFromFile(
        fileBuffer,
        doc.mimeType,
        doc.filename
      );

      // Step 5: Chunk into token-bounded passages
      const chunks = ChunkingService.chunkDocument(workspaceId, documentId, extracted);

      if (chunks.length === 0) {
        throw new Error("Document produced 0 text chunks during processing.");
      }

      // Step 6: Generate vector embeddings in batches using Gemini
      const chunkTexts = chunks.map((c) => c.content);
      const embeddings = await EmbeddingService.generateBatchEmbeddings(chunkTexts);

      for (let i = 0; i < chunks.length; i++) {
        chunks[i].embedding = embeddings[i] || null;
      }

      // Step 7: Batch insert chunks into pgvector
      await ChunkRepository.insertChunks(chunks);

      // Step 8: Mark document COMPLETED
      const completed = await DocumentRepository.updateStatus(
        workspaceId,
        documentId,
        "COMPLETED"
      );

      // Record audit log
      await MemberRepository.recordAuditLog(
        workspaceId,
        doc.uploadedBy || "system",
        "DOCUMENT_PROCESSED",
        "DOCUMENT",
        documentId,
        {
          chunksCount: chunks.length,
          totalPages: extracted.totalPages,
          charCount: extracted.metadata.charCount,
        }
      );

      return completed;
    } catch (err: any) {
      const errorMessage = err?.message || "Unknown error during document ingestion";
      console.error(`[Ingestion Pipeline] Document ${documentId} failed:`, errorMessage);

      // Mark document FAILED
      await DocumentRepository.updateStatus(
        workspaceId,
        documentId,
        "FAILED",
        errorMessage
      );

      throw err;
    }
  }
}
