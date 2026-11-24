export type AuditAction =
  | 'DOCUMENT_UPLOAD'
  | 'DOCUMENT_DELETE'
  | 'DOCUMENT_REPROCESS'
  | 'MEMBER_INVITE'
  | 'MEMBER_REMOVE'
  | 'ROLE_UPDATE'
  | 'CHAT_QUERY'
  | 'FEEDBACK_SUBMIT';

export interface AuditLogEntry {
  id: string;
  workspaceId: string;
  actorId: string | null;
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

