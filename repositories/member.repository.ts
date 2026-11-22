import { getServiceRoleClient } from "@/lib/supabase/client";
import { WorkspaceRole } from "@/types/auth";
import { WorkspaceMemberDetail } from "@/types/documents";
import { mockStore } from "@/lib/supabase/mock-store";

export class MemberRepository {
  private static get db() {
    return getServiceRoleClient();
  }

  static async listMembers(workspaceId: string): Promise<WorkspaceMemberDetail[]> {
    if (mockStore.isPlaceholderConfigured()) {
      return mockStore.listMembers(workspaceId).map(({ member, user }) => ({
        id: member.id,
        workspaceId: member.workspaceId,
        userId: member.userId,
        role: member.role,
        joinedAt: member.joinedAt,
        user: {
          id: user.id,
          clerkUserId: user.clerkUserId,
          email: user.email,
          fullName: user.fullName,
          avatarUrl: user.avatarUrl,
        },
      }));
    }

    try {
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

      if (error || !data || data.length === 0) {
        return mockStore.listMembers(workspaceId).map(({ member, user }) => ({
          id: member.id,
          workspaceId: member.workspaceId,
          userId: member.userId,
          role: member.role,
          joinedAt: member.joinedAt,
          user: {
            id: user.id,
            clerkUserId: user.clerkUserId,
            email: user.email,
            fullName: user.fullName,
            avatarUrl: user.avatarUrl,
          },
        }));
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
    } catch {
      return mockStore.listMembers(workspaceId).map(({ member, user }) => ({
        id: member.id,
        workspaceId: member.workspaceId,
        userId: member.userId,
        role: member.role,
        joinedAt: member.joinedAt,
        user: {
          id: user.id,
          clerkUserId: user.clerkUserId,
          email: user.email,
          fullName: user.fullName,
          avatarUrl: user.avatarUrl,
        },
      }));
    }
  }

  static async findMemberById(
    workspaceId: string,
    memberId: string
  ): Promise<{ id: string; workspaceId: string; userId: string; role: WorkspaceRole } | null> {
    if (mockStore.isPlaceholderConfigured()) {
      const m = mockStore.getMemberById(workspaceId, memberId);
      return m ? { id: m.id, workspaceId: m.workspaceId, userId: m.userId, role: m.role } : null;
    }

    try {
      const { data, error } = await this.db
        .from("workspace_members")
        .select("id, workspace_id, user_id, role")
        .eq("workspace_id", workspaceId)
        .eq("id", memberId)
        .maybeSingle();

      if (error || !data) {
        const m = mockStore.getMemberById(workspaceId, memberId);
        return m ? { id: m.id, workspaceId: m.workspaceId, userId: m.userId, role: m.role } : null;
      }

      return {
        id: data.id,
        workspaceId: data.workspace_id,
        userId: data.user_id,
        role: data.role as WorkspaceRole,
      };
    } catch {
      const m = mockStore.getMemberById(workspaceId, memberId);
      return m ? { id: m.id, workspaceId: m.workspaceId, userId: m.userId, role: m.role } : null;
    }
  }

  static async countOwners(workspaceId: string): Promise<number> {
    if (mockStore.isPlaceholderConfigured()) {
      return mockStore.countOwners(workspaceId);
    }

    try {
      const { count, error } = await this.db
        .from("workspace_members")
        .select("*", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .eq("role", "OWNER");

      if (error || count === null) {
        return mockStore.countOwners(workspaceId) || 1;
      }
      return count;
    } catch {
      return mockStore.countOwners(workspaceId) || 1;
    }
  }

  static async updateRole(
    workspaceId: string,
    memberId: string,
    newRole: WorkspaceRole
  ): Promise<void> {
    mockStore.updateMemberRole(workspaceId, memberId, newRole);

    if (mockStore.isPlaceholderConfigured()) return;

    try {
      await this.db
        .from("workspace_members")
        .update({ role: newRole, updated_at: new Date().toISOString() })
        .eq("workspace_id", workspaceId)
        .eq("id", memberId);
    } catch {
      // Best effort in dev
    }
  }

  static async removeMember(workspaceId: string, memberId: string): Promise<void> {
    mockStore.removeMember(workspaceId, memberId);

    if (mockStore.isPlaceholderConfigured()) return;

    try {
      await this.db
        .from("workspace_members")
        .delete()
        .eq("workspace_id", workspaceId)
        .eq("id", memberId);
    } catch {
      // Best effort in dev
    }
  }

  static async addMemberByEmail(
    workspaceId: string,
    email: string,
    role: WorkspaceRole
  ): Promise<{ memberId: string; userId: string }> {
    if (mockStore.isPlaceholderConfigured()) {
      let user = Array.from(mockStore["users"].values()).find(
        (u) => u.email.toLowerCase() === email.toLowerCase()
      );
      if (!user) {
        user = {
          id: crypto.randomUUID(),
          clerkUserId: `invited_${Date.now()}`,
          email: email.toLowerCase(),
          fullName: email.split("@")[0],
          avatarUrl: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        mockStore.upsertUser(user);
      }
      const member = mockStore.addMember(workspaceId, user.id, role);
      return { memberId: member.id, userId: user.id };
    }

    try {
      // 1. Look up existing user
      let { data: user } = await this.db
        .from("users")
        .select("id")
        .eq("email", email.toLowerCase())
        .maybeSingle();

      if (!user) {
        const { data: newUser } = await this.db
          .from("users")
          .insert({
            clerk_user_id: `invited_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
            email: email.toLowerCase(),
            full_name: email.split("@")[0],
          })
          .select("id")
          .single();

        user = newUser;
      }

      if (user) {
        const { data: member } = await this.db
          .from("workspace_members")
          .insert({
            workspace_id: workspaceId,
            user_id: user.id,
            role,
          })
          .select("id")
          .single();

        if (member) {
          return { memberId: member.id, userId: user.id };
        }
      }

      // Local mock fallback
      const mockUserId = crypto.randomUUID();
      const mockMember = mockStore.addMember(workspaceId, mockUserId, role);
      return { memberId: mockMember.id, userId: mockUserId };
    } catch {
      const mockUserId = crypto.randomUUID();
      const mockMember = mockStore.addMember(workspaceId, mockUserId, role);
      return { memberId: mockMember.id, userId: mockUserId };
    }
  }

  static async recordAuditLog(
    workspaceId: string,
    actorId: string,
    action: string,
    entityType: string,
    entityId: string | null,
    details: Record<string, any> = {}
  ): Promise<void> {
    try {
      if (!mockStore.isPlaceholderConfigured()) {
        await this.db.from("audit_logs").insert({
          workspace_id: workspaceId,
          actor_id: actorId,
          action,
          entity_type: entityType,
          entity_id: entityId,
          details,
        });
      }
    } catch {
      // Non-blocking fallback
    }
  }
}
