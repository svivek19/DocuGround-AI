import { WorkspaceRole } from "./auth";

export type DocumentStatus =
  | "UPLOADED"
  | "QUEUED"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED"
  | "DELETING";

export interface DocumentItem {
  id: string;
  workspaceId: string;
  uploadedBy: string | null;
  filename: string;
  storagePath: string;
  mimeType: string;
  fileSize: number;
  checksum: string | null;
  status: DocumentStatus;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMemberDetail {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  joinedAt: string;
  user: {
    id: string;
    clerkUserId: string;
    email: string;
    fullName: string | null;
    avatarUrl: string | null;
  };
}

export interface AuditLogItem {
  id: string;
  workspaceId: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  details: Record<string, any>;
  createdAt: string;
}

