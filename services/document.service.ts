import { DocumentRepository } from "@/repositories/document.repository";
import { MemberRepository } from "@/repositories/member.repository";
import { WorkspaceRepository } from "@/repositories/workspace.repository";
import { IngestionService } from "./ingestion.service";
import { hasPermission } from "@/lib/auth/rbac";
import { retrievalCache } from "@/lib/cache/retrieval-cache";
import {
  CompleteDocumentUploadInput,
  ListDocumentsQuery,
  UploadDocumentInput,
} from "@/schemas/documents";
import { DocumentItem } from "@/types/documents";

export class DocumentService {
  /**
   * Sanitizes filename to prevent directory traversal or invalid characters
   */
  private static sanitizeFilename(filename: string): string {
    return filename
      .replace(/\.{2,}/g, "_")
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .replace(/_{2,}/g, "_")
      .substring(0, 150);
  }

  /**
   * Authorizes upload, records metadata, and issues pre-signed direct upload URL
   */
  static async initiateUpload(
    workspaceId: string,
    actorUserId: string,
    input: UploadDocumentInput
  ): Promise<{ document: DocumentItem; uploadUrl: string }> {
    const actor = await WorkspaceRepository.findMember(workspaceId, actorUserId);
    if (!actor || !hasPermission(actor.role, "documents:upload")) {
      throw new Error("Access denied: You do not have permission to upload documents");
    }

    const docId = crypto.randomUUID();
    const cleanName = this.sanitizeFilename(input.filename);
    const storagePath = `${workspaceId}/${docId}/${cleanName}`;

    // 1. Create document record
    const document = await DocumentRepository.createDocument(workspaceId, actorUserId, {
      filename: input.filename,
      storagePath,
      mimeType: input.mimeType,
      fileSize: input.fileSize,
      checksum: input.checksum,
    });

    // 2. Generate signed upload URL
    const { signedUrl } = await DocumentRepository.createSignedUploadUrl(storagePath);

    // 3. Record audit log
    await MemberRepository.recordAuditLog(
      workspaceId,
      actorUserId,
      "DOCUMENT_UPLOAD_INITIATED",
      "DOCUMENT",
      document.id,
      { filename: input.filename, fileSize: input.fileSize, mimeType: input.mimeType }
    );

    return {
      document,
      uploadUrl: signedUrl,
    };
  }

  /**
   * Confirms upload completion and queues the document for asynchronous processing
   */
  static async completeUpload(
    workspaceId: string,
    actorUserId: string,
    input: CompleteDocumentUploadInput
  ): Promise<DocumentItem> {
    const actor = await WorkspaceRepository.findMember(workspaceId, actorUserId);
    if (!actor || !hasPermission(actor.role, "documents:upload")) {
      throw new Error("Access denied: You do not have permission to complete uploads");
    }

    const doc = await DocumentRepository.getById(workspaceId, input.documentId);
    if (!doc) {
      throw new Error("Document not found in this workspace");
    }

    // Idempotent guard: avoid duplicate queuing or ingestion if already queued/processing/completed
    if (doc.status === "QUEUED" || doc.status === "PROCESSING" || doc.status === "COMPLETED") {
      return doc;
    }

    // Idempotent transition to QUEUED
    const updated = await DocumentRepository.updateStatus(
      workspaceId,
      input.documentId,
      "QUEUED"
    );

    retrievalCache.invalidateWorkspace(workspaceId);

    await MemberRepository.recordAuditLog(
      workspaceId,
      actorUserId,
      "DOCUMENT_UPLOADED",
      "DOCUMENT",
      doc.id,
      { filename: doc.filename, checksum: input.checksum }
    );

    // Asynchronously kick off ingestion pipeline without blocking response
    IngestionService.processDocument(workspaceId, doc.id).catch((err) => {
      console.error(`[Ingestion] Background processing failed for ${doc.id}:`, err);
    });

    return updated;
  }

  /**
   * Manually triggers reprocessing of a failed or existing document
   */
  static async reprocessDocument(
    workspaceId: string,
    actorUserId: string,
    documentId: string
  ): Promise<DocumentItem> {
    const actor = await WorkspaceRepository.findMember(workspaceId, actorUserId);
    if (!actor || !hasPermission(actor.role, "documents:upload")) {
      throw new Error("Access denied: You do not have permission to reprocess documents");
    }

    const doc = await DocumentRepository.getById(workspaceId, documentId);
    if (!doc) {
      throw new Error("Document not found in this workspace");
    }

    // State guard: prevent duplicate concurrent worker runs
    if (doc.status === "QUEUED" || doc.status === "PROCESSING") {
      return doc;
    }

    const queued = await DocumentRepository.updateStatus(
      workspaceId,
      documentId,
      "QUEUED"
    );

    retrievalCache.invalidateWorkspace(workspaceId);

    // Asynchronously trigger ingestion
    IngestionService.processDocument(workspaceId, documentId).catch((err) => {
      console.error(`[Ingestion] Reprocess failed for ${documentId}:`, err);
    });

    return queued;
  }

  /**
   * Lists documents in workspace with search, pagination, and status filters
   */
  static async listDocuments(
    workspaceId: string,
    actorUserId: string,
    query: ListDocumentsQuery
  ): Promise<{ items: DocumentItem[]; nextCursor: string | null }> {
    const actor = await WorkspaceRepository.findMember(workspaceId, actorUserId);
    if (!actor || !hasPermission(actor.role, "documents:read")) {
      throw new Error("Access denied: You do not have permission to view documents");
    }

    return await DocumentRepository.listDocuments(workspaceId, query);
  }

  /**
   * Safely deletes document: marks DELETING first, cleans up storage, removes database row
   */
  static async deleteDocument(
    workspaceId: string,
    actorUserId: string,
    documentId: string
  ): Promise<void> {
    const actor = await WorkspaceRepository.findMember(workspaceId, actorUserId);
    if (!actor || !hasPermission(actor.role, "documents:delete")) {
      throw new Error("Access denied: You do not have permission to delete documents");
    }

    const doc = await DocumentRepository.getById(workspaceId, documentId);
    if (!doc) {
      throw new Error("Document not found");
    }

    // 1. Mark as DELETING immediately so it drops out of search results
    await DocumentRepository.markDeleting(workspaceId, documentId);
    retrievalCache.invalidateWorkspace(workspaceId);

    // 2. Cascade cleanup storage and database
    await DocumentRepository.deletePermanently(workspaceId, documentId);

    // 3. Record audit event
    await MemberRepository.recordAuditLog(
      workspaceId,
      actorUserId,
      "DOCUMENT_DELETED",
      "DOCUMENT",
      documentId,
      { filename: doc.filename }
    );
  }
}

