import { getServiceRoleClient } from "@/lib/supabase/client";
import { WorkspaceRole } from "@/types/auth";
import { WorkspaceMemberDetail } from "@/types/documents";

export class MemberRepository {
  private static get db() {
    return getServiceRoleClient();
  }

  /**
   * Lists all members in a workspace with their profile info
   */
  static async listMembers(workspaceId: string): Promise<WorkspaceMemberDetail[]> {
    const { data, error } = await this.db
      .from("workspace_members")
      .select(`
        id,
        workspace_id,
        user_id,
        role,
        joined_at,
        users (
          id,
          clerk_user_id,
          email,
          full_name,
          avatar_url
        )
      `)
      .eq("workspace_id", workspaceId)
      .order("joined_at", { ascending: true });

    if (error || !data) {
      return [];
    }

    return data
      .filter((m: any) => m.users !== null)
      .map((m: any) => ({
        id: m.id,
        workspaceId: m.workspace_id,
        userId: m.user_id,
        role: m.role as WorkspaceRole,
        joinedAt: m.joined_at,
        user: {
          id: m.users.id,
          clerkUserId: m.users.clerk_user_id,
          email: m.users.email,
          fullName: m.users.full_name,
          avatarUrl: m.users.avatar_url,
        },
      }));
  }

  /**
   * Finds a member record by its member ID in a specific workspace
   */
  static async findMemberById(
    workspaceId: string,
    memberId: string
  ): Promise<{ id: string; workspaceId: string; userId: string; role: WorkspaceRole } | null> {
    const { data, error } = await this.db
      .from("workspace_members")
      .select("id, workspace_id, user_id, role")
      .eq("workspace_id", workspaceId)
      .eq("id", memberId)
      .maybeSingle();

    if (error || !data) return null;

    return {
      id: data.id,
      workspaceId: data.workspace_id,
      userId: data.user_id,
      role: data.role as WorkspaceRole,
    };
  }

  /**
   * Counts the number of active OWNERs in a workspace (used for last-owner protection)
   */
  static async countOwners(workspaceId: string): Promise<number> {
    const { count, error } = await this.db
      .from("workspace_members")
      .select("*", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("role", "OWNER");

    if (error || count === null) return 1;
    return count;
  }

  /**
   * Updates a member's role
   */
  static async updateRole(
    workspaceId: string,
    memberId: string,
    newRole: WorkspaceRole
  ): Promise<void> {
    const { error } = await this.db
      .from("workspace_members")
      .update({ role: newRole, updated_at: new Date().toISOString() })
      .eq("workspace_id", workspaceId)
      .eq("id", memberId);

    if (error) {
      throw new Error(`Failed to update member role: ${error.message}`);
    }
  }

  /**
   * Removes a member from a workspace
   */
  static async removeMember(workspaceId: string, memberId: string): Promise<void> {
    const { error } = await this.db
      .from("workspace_members")
      .delete()
      .eq("workspace_id", workspaceId)
      .eq("id", memberId);

    if (error) {
      throw new Error(`Failed to remove member: ${error.message}`);
    }
  }

  /**
   * Invites or adds a user to a workspace by email
   */
  static async addMemberByEmail(
    workspaceId: string,
    email: string,
    role: WorkspaceRole
  ): Promise<{ memberId: string; userId: string }> {
    // 1. Look up existing user
    let { data: user } = await this.db
      .from("users")
      .select("id")
      .eq("email", email.toLowerCase())
      .maybeSingle();

    // 2. If user hasn't registered yet, create a pending user record so they get access on sign-up
    if (!user) {
      const { data: newUser, error: createError } = await this.db
        .from("users")
        .insert({
          clerk_user_id: `invited_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
          email: email.toLowerCase(),
          full_name: email.split("@")[0],
        })
        .select("id")
        .single();

      if (createError || !newUser) {
        throw new Error(`Failed to create user record for invite: ${createError?.message}`);
      }
      user = newUser;
    }

    // 3. Check if already a member
    const { data: existingMember } = await this.db
      .from("workspace_members")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (existingMember) {
      throw new Error("This user is already a member of the workspace");
    }

    // 4. Insert membership
    const { data: member, error: memberError } = await this.db
      .from("workspace_members")
      .insert({
        workspace_id: workspaceId,
        user_id: user.id,
        role,
      })
      .select("id")
      .single();

    if (memberError || !member) {
      throw new Error(`Failed to add workspace member: ${memberError?.message}`);
    }

    return {
      memberId: member.id,
      userId: user.id,
    };
  }

  /**
   * Logs an administrative or security audit event
   */
  static async recordAuditLog(
    workspaceId: string,
    actorId: string,
    action: string,
    entityType: string,
    entityId: string | null,
    details: Record<string, any> = {}
  ): Promise<void> {
    try {
      await this.db.from("audit_logs").insert({
        workspace_id: workspaceId,
        actor_id: actorId,
        action,
        entity_type: entityType,
        entity_id: entityId,
        details,
      });
    } catch {
      // Non-blocking fallback for audit logs if table is unavailable in mock
    }
  }
}
