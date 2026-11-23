import { CreateChunkInput } from "@/types/documents";
import { ExtractedDocument, ExtractedPage } from "./extraction.service";

export interface ChunkingOptions {
  targetChunkSizeTokens?: number; // default: 600 (range 500-800)
  overlapTokens?: number; // default: 80 (range 50-100)
  minChunkTokens?: number; // default: 40
}

export class ChunkingService {
  static readonly DEFAULT_TARGET_TOKENS = 600;
  static readonly DEFAULT_OVERLAP_TOKENS = 80;
  static readonly MIN_CHUNK_TOKENS = 40;

  /**
   * Estimates token count based on standard English/code tokenization heuristics:
   * Average of ~4 characters per token and ~1.33 tokens per word.
   */
  static estimateTokenCount(text: string): number {
    if (!text || text.trim().length === 0) return 0;
    const charEstimate = Math.ceil(text.length / 4);
    const words = text.trim().split(/\s+/).filter(Boolean);
    const wordEstimate = Math.ceil(words.length * 1.33);
    return Math.max(1, Math.round((charEstimate + wordEstimate) / 2));
  }

  /**
   * Splits a long text block into coherent semantic segments (paragraphs or sentences)
   */
  private static splitIntoSegments(text: string): string[] {
    // 1. First split by double newlines (paragraphs)
    const paragraphs = text
      .split(/\n\n+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);

    const segments: string[] = [];

    for (const paragraph of paragraphs) {
      const pTokens = this.estimateTokenCount(paragraph);
      if (pTokens <= this.DEFAULT_TARGET_TOKENS) {
        segments.push(paragraph);
      } else {
        // If paragraph exceeds target size, split by sentence endings
        const sentences = paragraph
          .split(/(?<=[.?!])\s+(?=[A-Z0-9#*-])/g)
          .map((s) => s.trim())
          .filter((s) => s.length > 0);

        if (sentences.length > 1) {
          segments.push(...sentences);
        } else {
          // If a single massive sentence/unpunctuated block, split by lines
          const lines = paragraph
            .split(/\n+/)
            .map((l) => l.trim())
            .filter((l) => l.length > 0);
          segments.push(...lines);
        }
      }
    }

    return segments.length > 0 ? segments : [text];
  }

  /**
   * Chunks an extracted document into grounded, token-bounded chunks with overlap and page metadata
   */
  static chunkDocument(
    workspaceId: string,
    documentId: string,
    doc: ExtractedDocument,
    options: ChunkingOptions = {}
  ): CreateChunkInput[] {
    const targetTokens = options.targetChunkSizeTokens ?? this.DEFAULT_TARGET_TOKENS;
    const overlapTokens = options.overlapTokens ?? this.DEFAULT_OVERLAP_TOKENS;

    const chunks: CreateChunkInput[] = [];
    let chunkIndex = 0;

    // Process each page individually to retain strictly grounded page citations
    for (const page of doc.pages) {
      const pageChunks = this.chunkPage(
        workspaceId,
        documentId,
        page,
        chunkIndex,
        targetTokens,
        overlapTokens
      );

      for (const chunk of pageChunks) {
        chunks.push(chunk);
        chunkIndex++;
      }
    }

    return chunks;
  }

  /**
   * Chunks a single page while maintaining token overlap between adjacent chunks on the same page
   */
  private static chunkPage(
    workspaceId: string,
    documentId: string,
    page: ExtractedPage,
    startingIndex: number,
    targetTokens: number,
    overlapTokens: number
  ): CreateChunkInput[] {
    const segments = this.splitIntoSegments(page.text);
    const chunks: CreateChunkInput[] = [];

    let currentSegments: string[] = [];
    let currentTokens = 0;
    let localIndex = startingIndex;

    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      const segmentTokens = this.estimateTokenCount(segment);

      if (currentTokens + segmentTokens > targetTokens && currentSegments.length > 0) {
        // Finalize current chunk
        const content = currentSegments.join("\n\n");
        chunks.push({
          workspaceId,
          documentId,
          chunkIndex: localIndex++,
          content,
          pageNumber: page.pageNumber,
          tokenCount: currentTokens,
          metadata: {
            sourceFile: true,
            pageNumber: page.pageNumber,
          },
        });

        // Calculate overlap: retain trailing segments whose tokens are within overlapTokens
        let overlapAccumulator = 0;
        const overlapSegments: string[] = [];

        for (let j = currentSegments.length - 1; j >= 0; j--) {
          const seg = currentSegments[j];
          const segTok = this.estimateTokenCount(seg);
          if (overlapAccumulator + segTok <= overlapTokens || overlapSegments.length === 0) {
            overlapSegments.unshift(seg);
            overlapAccumulator += segTok;
          } else {
            break;
          }
        }

        currentSegments = [...overlapSegments, segment];
        currentTokens = overlapAccumulator + segmentTokens;
      } else {
        currentSegments.push(segment);
        currentTokens += segmentTokens;
      }
    }

    // Flush final remainder chunk
    if (currentSegments.length > 0) {
      const content = currentSegments.join("\n\n");
      // Avoid creating tiny trailing chunk if we already made chunks and this is negligible
      if (chunks.length === 0 || currentTokens >= this.MIN_CHUNK_TOKENS) {
        chunks.push({
          workspaceId,
          documentId,
          chunkIndex: localIndex,
          content,
          pageNumber: page.pageNumber,
          tokenCount: currentTokens,
          metadata: {
            sourceFile: true,
            pageNumber: page.pageNumber,
          },
        });
      }
    }

    return chunks;
  }
}

