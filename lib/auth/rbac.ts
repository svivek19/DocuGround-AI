import { Permission, WorkspaceRole } from "@/types/auth";

/**
 * RBAC Permissions Matrix
 * Explicitly defines what each workspace role can and cannot perform.
 */
export const ROLE_PERMISSIONS: Record<WorkspaceRole, readonly Permission[]> = {
  OWNER: [
    "workspace:read",
    "workspace:update",
    "workspace:delete",
    "members:read",
    "members:invite",
    "members:update_role",
    "members:remove",
    "documents:read",
    "documents:upload",
    "documents:delete",
    "chat:query",
    "audit:read",
  ],
  ADMIN: [
    "workspace:read",
    "workspace:update",
    "members:read",
    "members:invite",
    "members:update_role",
    "members:remove",
    "documents:read",
    "documents:upload",
    "documents:delete",
    "chat:query",
    "audit:read",
  ],
  MEMBER: [
    "workspace:read",
    "members:read",
    "documents:read",
    "documents:upload",
    "chat:query",
  ],
  VIEWER: [
    "workspace:read",
    "members:read",
    "documents:read",
    "chat:query",
  ],
};

/**
 * Check if a role has a specific permission
 */
export function hasPermission(role: WorkspaceRole, permission: Permission): boolean {
  const allowed = ROLE_PERMISSIONS[role];
  return allowed ? allowed.includes(permission) : false;
}

/**
 * Role hierarchy levels for authorization checks
 */
const ROLE_HIERARCHY: Record<WorkspaceRole, number> = {
  OWNER: 4,
  ADMIN: 3,
  MEMBER: 2,
  VIEWER: 1,
};

/**
 * Verify if target role can be assigned or managed by actor role
 * Rules:
 * - Only OWNER can transfer or create other OWNERs
 * - ADMIN can manage MEMBER and VIEWER, but cannot demote or promote to OWNER/ADMIN
 * - Nobody can manage a role equal to or higher than themselves (except OWNER managing another OWNER)
 */
export function canManageRole(
  actorRole: WorkspaceRole,
  targetRole: WorkspaceRole,
  newRole?: WorkspaceRole
): boolean {
  if (actorRole === "OWNER") {
    return true;
  }

  if (actorRole === "ADMIN") {
    // Admin cannot manage Owner or fellow Admin
    if (targetRole === "OWNER" || targetRole === "ADMIN") {
      return false;
    }
    // Admin cannot assign someone to Owner or Admin
    if (newRole && (newRole === "OWNER" || newRole === "ADMIN")) {
      return false;
    }
    return true;
  }

  return false;
}

