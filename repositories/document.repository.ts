import { getServiceRoleClient } from "@/lib/supabase/client";
import { DocumentItem, DocumentStatus } from "@/types/documents";

export class DocumentRepository {
  private static get db() {
    return getServiceRoleClient();
  }

  static readonly STORAGE_BUCKET = "documents";

  /**
   * Creates initial document record with status UPLOADED
   */
  static async createDocument(
    workspaceId: string,
    uploadedBy: string,
    data: {
      filename: string;
      storagePath: string;
      mimeType: string;
      fileSize: number;
      checksum?: string;
    }
  ): Promise<DocumentItem> {
    const { data: doc, error } = await this.db
      .from("documents")
      .insert({
        workspace_id: workspaceId,
        uploaded_by: uploadedBy,
        filename: data.filename,
        storage_path: data.storagePath,
        mime_type: data.mimeType,
        file_size: data.fileSize,
        checksum: data.checksum || null,
        status: "UPLOADED",
      })
      .select()
      .single();

    if (error || !doc) {
      throw new Error(`Failed to create document record: ${error?.message}`);
    }

    return this.mapDocument(doc);
  }

  /**
   * Lists documents scoped to workspace with pagination and filters
   */
  static async listDocuments(
    workspaceId: string,
    options: {
      limit?: number;
      cursor?: string;
      status?: DocumentStatus;
      search?: string;
    } = {}
  ): Promise<{ items: DocumentItem[]; nextCursor: string | null }> {
    const limit = options.limit || 20;
    let query = this.db
      .from("documents")
      .select("*")
      .eq("workspace_id", workspaceId)
      .neq("status", "DELETING")
      .order("created_at", { ascending: false })
      .limit(limit + 1);

    if (options.status) {
      query = query.eq("status", options.status);
    }

    if (options.search) {
      query = query.ilike("filename", `%${options.search}%`);
    }

    if (options.cursor) {
      query = query.lt("created_at", options.cursor);
    }

    const { data, error } = await query;
    if (error || !data) {
      return { items: [], nextCursor: null };
    }

    const hasMore = data.length > limit;
    const items = (hasMore ? data.slice(0, limit) : data).map(this.mapDocument);
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].createdAt : null;

    return { items, nextCursor };
  }

  /**
   * Fetches single document by ID within a workspace
   */
  static async getById(workspaceId: string, documentId: string): Promise<DocumentItem | null> {
    const { data, error } = await this.db
      .from("documents")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("id", documentId)
      .maybeSingle();

    if (error || !data) return null;
    return this.mapDocument(data);
  }

  /**
   * Updates document status
   */
  static async updateStatus(
    workspaceId: string,
    documentId: string,
    status: DocumentStatus,
    errorMessage?: string | null
  ): Promise<DocumentItem> {
    const { data, error } = await this.db
      .from("documents")
      .update({
        status,
        error_message: errorMessage || null,
        updated_at: new Date().toISOString(),
      })
      .eq("workspace_id", workspaceId)
      .eq("id", documentId)
      .select()
      .single();

    if (error || !data) {
      throw new Error(`Failed to update document status: ${error?.message}`);
    }

    return this.mapDocument(data);
  }

  /**
   * Soft-marks document as DELETING to exclude immediately from search
   */
  static async markDeleting(workspaceId: string, documentId: string): Promise<void> {
    const { error } = await this.db
      .from("documents")
      .update({ status: "DELETING", updated_at: new Date().toISOString() })
      .eq("workspace_id", workspaceId)
      .eq("id", documentId);

    if (error) {
      throw new Error(`Failed to mark document as DELETING: ${error.message}`);
    }
  }

  /**
   * Permanently deletes document row and its underlying storage object
   */
  static async deletePermanently(workspaceId: string, documentId: string): Promise<void> {
    const doc = await this.getById(workspaceId, documentId);
    if (doc) {
      // 1. Remove file from storage
      try {
        await this.db.storage.from(this.STORAGE_BUCKET).remove([doc.storagePath]);
      } catch {
        // Storage cleanup best effort
      }
    }

    // 2. Remove row from database
    const { error } = await this.db
      .from("documents")
      .delete()
      .eq("workspace_id", workspaceId)
      .eq("id", documentId);

    if (error) {
      throw new Error(`Failed to delete document: ${error.message}`);
    }
  }

  /**
   * Generates a pre-signed upload URL for direct-to-storage browser upload
   */
  static async createSignedUploadUrl(
    storagePath: string
  ): Promise<{ signedUrl: string; token?: string }> {
    try {
      const { data, error } = await this.db.storage
        .from(this.STORAGE_BUCKET)
        .createSignedUploadUrl(storagePath);

      if (error || !data) {
        // Fallback for mock environments
        return {
          signedUrl: `/api/mock-storage/upload?path=${encodeURIComponent(storagePath)}`,
        };
      }

      return {
        signedUrl: data.signedUrl,
        token: data.token,
      };
    } catch {
      return {
        signedUrl: `/api/mock-storage/upload?path=${encodeURIComponent(storagePath)}`,
      };
    }
  }

  private static mapDocument(row: any): DocumentItem {
    return {
      id: row.id,
      workspaceId: row.workspace_id,
      uploadedBy: row.uploaded_by,
      filename: row.filename,
      storagePath: row.storage_path,
      mimeType: row.mime_type,
      fileSize: Number(row.file_size),
      checksum: row.checksum,
      status: row.status as DocumentStatus,
      errorMessage: row.error_message,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
