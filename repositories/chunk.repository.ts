import { getServiceRoleClient } from "@/lib/supabase/client";
import {
  CreateChunkInput,
  DocumentChunk,
  MatchChunksParams,
  SearchResultChunk,
} from "@/types/documents";

export class ChunkRepository {
  private static get db() {
    return getServiceRoleClient();
  }

  /**
   * Batch inserts document chunks into Supabase pgvector table
   */
  static async insertChunks(chunks: CreateChunkInput[]): Promise<DocumentChunk[]> {
    if (chunks.length === 0) return [];

    const rows = chunks.map((c) => ({
      document_id: c.documentId,
      workspace_id: c.workspaceId,
      chunk_index: c.chunkIndex,
      content: c.content,
      page_number: c.pageNumber ?? null,
      token_count: c.tokenCount,
      embedding: c.embedding ?? null,
      metadata: c.metadata ?? {},
    }));

    const { data, error } = await this.db
      .from("document_chunks")
      .insert(rows)
      .select();

    if (error || !data) {
      throw new Error(`Failed to insert document chunks: ${error?.message}`);
    }

    return data.map(this.mapChunk);
  }

  /**
   * Retrieves all chunks for a specific document ordered by chunk_index
   */
  static async getChunksByDocument(
    workspaceId: string,
    documentId: string
  ): Promise<DocumentChunk[]> {
    const { data, error } = await this.db
      .from("document_chunks")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("document_id", documentId)
      .order("chunk_index", { ascending: true });

    if (error || !data) {
      return [];
    }

    return data.map(this.mapChunk);
  }

  /**
   * Deletes all chunks associated with a document (also handled by ON DELETE CASCADE)
   */
  static async deleteChunksByDocument(
    workspaceId: string,
    documentId: string
  ): Promise<void> {
    const { error } = await this.db
      .from("document_chunks")
      .delete()
      .eq("workspace_id", workspaceId)
      .eq("document_id", documentId);

    if (error) {
      throw new Error(`Failed to delete chunks for document ${documentId}: ${error.message}`);
    }
  }

  /**
   * Invokes the match_document_chunks PostgreSQL RPC function for tenant-isolated semantic search
   */
  static async matchSimilarChunks(
    params: MatchChunksParams
  ): Promise<SearchResultChunk[]> {
    const { data, error } = await this.db.rpc("match_document_chunks", {
      query_embedding: params.queryEmbedding,
      match_threshold: params.matchThreshold,
      match_count: params.matchCount,
      p_workspace_id: params.workspaceId,
    });

    if (error) {
      throw new Error(`Vector similarity search RPC failed: ${error.message}`);
    }

    if (!data) return [];

    return data.map((item: any) => ({
      id: item.id,
      documentId: item.document_id,
      workspaceId: item.workspace_id,
      chunkIndex: item.chunk_index,
      content: item.content,
      pageNumber: item.page_number,
      similarity: Number(item.similarity),
      metadata: item.metadata || {},
    }));
  }

  /**
   * Maps raw database snake_case row to camelCase DocumentChunk interface
   */
  private static mapChunk(row: any): DocumentChunk {
    return {
      id: row.id,
      documentId: row.document_id,
      workspaceId: row.workspace_id,
      chunkIndex: row.chunk_index,
      content: row.content,
      pageNumber: row.page_number,
      tokenCount: row.token_count,
      embedding: row.embedding,
      metadata: row.metadata || {},
      createdAt: row.created_at,
    };
  }
}

