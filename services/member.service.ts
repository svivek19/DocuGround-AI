import { MemberRepository } from "@/repositories/member.repository";
import { WorkspaceRepository } from "@/repositories/workspace.repository";
import { canManageRole, hasPermission } from "@/lib/auth/rbac";
import { InviteMemberInput } from "@/schemas/members";
import { WorkspaceRole } from "@/types/auth";
import { WorkspaceMemberDetail } from "@/types/documents";

export class MemberService {
  /**
   * Lists all members in a workspace after verifying membership and read permission
   */
  static async listMembers(
    workspaceId: string,
    actorUserId: string
  ): Promise<WorkspaceMemberDetail[]> {
    const actor = await WorkspaceRepository.findMember(workspaceId, actorUserId);
    if (!actor || !hasPermission(actor.role, "members:read")) {
      throw new Error("Access denied: You do not have permission to view members");
    }

    return await MemberRepository.listMembers(workspaceId);
  }

  /**
   * Invites or adds a new member by email with role validation
   */
  static async inviteMember(
    workspaceId: string,
    actorUserId: string,
    input: InviteMemberInput
  ): Promise<{ memberId: string; userId: string }> {
    const actor = await WorkspaceRepository.findMember(workspaceId, actorUserId);
    if (!actor || !hasPermission(actor.role, "members:invite")) {
      throw new Error("Access denied: You do not have permission to invite members");
    }

    // Role hierarchy check: Actor cannot grant a role equal to or higher than their own (unless OWNER)
    if (!canManageRole(actor.role, "MEMBER", input.role)) {
      throw new Error(`Cannot assign role '${input.role}'. Your role '${actor.role}' lacks sufficient privileges.`);
    }

    const result = await MemberRepository.addMemberByEmail(workspaceId, input.email, input.role);

    // Record audit event
    await MemberRepository.recordAuditLog(
      workspaceId,
      actorUserId,
      "MEMBER_INVITED",
      "WORKSPACE_MEMBER",
      result.memberId,
      { invitedEmail: input.email, assignedRole: input.role }
    );

    return result;
  }

  /**
   * Updates an existing member's role with strict hierarchy and last-owner protection
   */
  static async updateRole(
    workspaceId: string,
    actorUserId: string,
    memberId: string,
    newRole: WorkspaceRole
  ): Promise<void> {
    const actor = await WorkspaceRepository.findMember(workspaceId, actorUserId);
    if (!actor || !hasPermission(actor.role, "members:update_role")) {
      throw new Error("Access denied: You do not have permission to update member roles");
    }

    const targetMember = await MemberRepository.findMemberById(workspaceId, memberId);
    if (!targetMember) {
      throw new Error("Member not found in this workspace");
    }

    // Role hierarchy check
    if (!canManageRole(actor.role, targetMember.role, newRole)) {
      throw new Error(
        `Role modification denied. Role '${actor.role}' cannot modify '${targetMember.role}' to '${newRole}'.`
      );
    }

    // Last-Owner Protection: If target is OWNER and being demoted, ensure at least one other OWNER exists
    if (targetMember.role === "OWNER" && newRole !== "OWNER") {
      const ownerCount = await MemberRepository.countOwners(workspaceId);
      if (ownerCount <= 1) {
        throw new Error("Action rejected: Cannot demote the last owner of the workspace");
      }
    }

    await MemberRepository.updateRole(workspaceId, memberId, newRole);

    await MemberRepository.recordAuditLog(
      workspaceId,
      actorUserId,
      "MEMBER_ROLE_UPDATED",
      "WORKSPACE_MEMBER",
      memberId,
      { previousRole: targetMember.role, newRole }
    );
  }

  /**
   * Removes a member from the workspace with last-owner protection
   */
  static async removeMember(
    workspaceId: string,
    actorUserId: string,
    memberId: string
  ): Promise<void> {
    const actor = await WorkspaceRepository.findMember(workspaceId, actorUserId);
    if (!actor || !hasPermission(actor.role, "members:remove")) {
      throw new Error("Access denied: You do not have permission to remove members");
    }

    const targetMember = await MemberRepository.findMemberById(workspaceId, memberId);
    if (!targetMember) {
      throw new Error("Member not found in this workspace");
    }

    // Role hierarchy check
    if (!canManageRole(actor.role, targetMember.role)) {
      throw new Error(`Permission denied: Cannot remove member with role '${targetMember.role}'`);
    }

    // Last-Owner Protection: If target is OWNER, ensure at least one other OWNER exists
    if (targetMember.role === "OWNER") {
      const ownerCount = await MemberRepository.countOwners(workspaceId);
      if (ownerCount <= 1) {
        throw new Error("Action rejected: Cannot remove the last owner of the workspace");
      }
    }

    await MemberRepository.removeMember(workspaceId, memberId);

    await MemberRepository.recordAuditLog(
      workspaceId,
      actorUserId,
      "MEMBER_REMOVED",
      "WORKSPACE_MEMBER",
      memberId,
      { removedRole: targetMember.role, targetUserId: targetMember.userId }
    );
  }
}

