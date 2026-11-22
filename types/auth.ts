export type WorkspaceRole = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";

export type Permission =
  | "workspace:read"
  | "workspace:update"
  | "workspace:delete"
  | "members:read"
  | "members:invite"
  | "members:update_role"
  | "members:remove"
  | "documents:read"
  | "documents:upload"
  | "documents:delete"
  | "chat:query"
  | "audit:read";

export interface User {
  id: string; // Relational UUID
  clerkUserId: string;
  email: string;
  fullName: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  joinedAt: string;
  updatedAt: string;
  user?: User;
}

export interface WorkspaceWithRole extends Workspace {
  currentUserRole: WorkspaceRole;
  memberCount?: number;
}

