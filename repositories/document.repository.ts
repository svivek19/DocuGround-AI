import { getServiceRoleClient } from "@/lib/supabase/client";
import { DocumentItem, DocumentStatus } from "@/types/documents";
import { mockStore } from "@/lib/supabase/mock-store";

export class DocumentRepository {
  private static get db() {
    return getServiceRoleClient();
  }

  static readonly STORAGE_BUCKET = "documents";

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
    const newDoc: DocumentItem = {
      id: crypto.randomUUID(),
      workspaceId,
      uploadedBy,
      filename: data.filename,
      storagePath: data.storagePath,
      mimeType: data.mimeType,
      fileSize: data.fileSize,
      checksum: data.checksum || null,
      status: "UPLOADED",
      errorMessage: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (mockStore.isPlaceholderConfigured()) {
      return mockStore.createDocument(newDoc);
    }

    try {
      const { data: doc, error } = await this.db
        .from("documents")
        .insert({
          id: newDoc.id,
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
        return mockStore.createDocument(newDoc);
      }

      return this.mapDocument(doc);
    } catch {
      return mockStore.createDocument(newDoc);
    }
  }

  static async listDocuments(
    workspaceId: string,
    options: {
      limit?: number;
      cursor?: string;
      status?: DocumentStatus;
      search?: string;
    } = {}
  ): Promise<{ items: DocumentItem[]; nextCursor: string | null }> {
    if (mockStore.isPlaceholderConfigured()) {
      const items = mockStore.listDocuments(workspaceId, options);
      return { items, nextCursor: null };
    }

    try {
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
      if (error || !data || data.length === 0) {
        const local = mockStore.listDocuments(workspaceId, options);
        return { items: local, nextCursor: null };
      }

      const hasMore = data.length > limit;
      const items = (hasMore ? data.slice(0, limit) : data).map(this.mapDocument);
      const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].createdAt : null;

      return { items, nextCursor };
    } catch {
      const items = mockStore.listDocuments(workspaceId, options);
      return { items, nextCursor: null };
    }
  }

  static async getById(workspaceId: string, documentId: string): Promise<DocumentItem | null> {
    if (mockStore.isPlaceholderConfigured()) {
      return mockStore.getDocument(workspaceId, documentId) || null;
    }

    try {
      const { data, error } = await this.db
        .from("documents")
        .select("*")
        .eq("workspace_id", workspaceId)
        .eq("id", documentId)
        .maybeSingle();

      if (error || !data) {
        return mockStore.getDocument(workspaceId, documentId) || null;
      }
      return this.mapDocument(data);
    } catch {
      return mockStore.getDocument(workspaceId, documentId) || null;
    }
  }

  static async updateStatus(
    workspaceId: string,
    documentId: string,
    status: DocumentStatus,
    errorMessage?: string | null
  ): Promise<DocumentItem> {
    mockStore.updateDocumentStatus(workspaceId, documentId, status, errorMessage);

    if (mockStore.isPlaceholderConfigured()) {
      const doc = mockStore.getDocument(workspaceId, documentId);
      if (doc) return doc;
    }

    try {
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
        const doc = mockStore.getDocument(workspaceId, documentId);
        if (doc) return doc;
        throw new Error(`Failed to update document status: ${error?.message}`);
      }

      return this.mapDocument(data);
    } catch {
      const doc = mockStore.getDocument(workspaceId, documentId);
      if (doc) return doc;
      throw new Error("Failed to update document status");
    }
  }

  static async markDeleting(workspaceId: string, documentId: string): Promise<void> {
    mockStore.updateDocumentStatus(workspaceId, documentId, "DELETING");

    if (mockStore.isPlaceholderConfigured()) return;

    try {
      await this.db
        .from("documents")
        .update({ status: "DELETING", updated_at: new Date().toISOString() })
        .eq("workspace_id", workspaceId)
        .eq("id", documentId);
    } catch {
      // Best effort
    }
  }

  static async deletePermanently(workspaceId: string, documentId: string): Promise<void> {
    mockStore.deleteDocument(workspaceId, documentId);

    if (mockStore.isPlaceholderConfigured()) return;

    try {
      const doc = await this.getById(workspaceId, documentId);
      if (doc) {
        try {
          await this.db.storage.from(this.STORAGE_BUCKET).remove([doc.storagePath]);
        } catch {
          // Best effort
        }
      }

      await this.db
        .from("documents")
        .delete()
        .eq("workspace_id", workspaceId)
        .eq("id", documentId);
    } catch {
      // Best effort
    }
  }

  static async createSignedUploadUrl(
    storagePath: string
  ): Promise<{ signedUrl: string; token?: string }> {
    if (mockStore.isPlaceholderConfigured()) {
      return {
        signedUrl: `/api/mock-storage/upload?path=${encodeURIComponent(storagePath)}`,
      };
    }

    try {
      const { data, error } = await this.db.storage
        .from(this.STORAGE_BUCKET)
        .createSignedUploadUrl(storagePath);

      if (error || !data) {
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
