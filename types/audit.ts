export type AuditAction =
  | 'DOCUMENT_UPLOAD'
  | 'DOCUMENT_UPLOAD_INITIATED'
  | 'DOCUMENT_PROCESSED'
  | 'DOCUMENT_DELETE'
  | 'DOCUMENT_REPROCESS'
  | 'MEMBER_INVITED'
  | 'MEMBER_REMOVED'
  | 'ROLE_UPDATED'
  | 'CHAT_QUERY'
  | 'FEEDBACK_SUBMIT';

export interface AuditLogEntry {
  id: string;
  workspaceId: string;
  actorId: string | null;
  actorName?: string | null;
  actorEmail?: string | null;
  action: AuditAction | string;
  resourceType: string;
  resourceId: string | null;
  metadata: Record<string, any>;
  createdAt: string;
}

export interface CreateAuditLogParams {
  workspaceId: string;
  actorId?: string | null;
  action: AuditAction | string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Record<string, any>;
}
