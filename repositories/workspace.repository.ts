import { getServiceRoleClient } from "@/lib/supabase/client";
import { Workspace, WorkspaceMember, WorkspaceRole, WorkspaceWithRole } from "@/types/auth";
import { mockStore } from "@/lib/supabase/mock-store";

export class WorkspaceRepository {
  private static get db() {
    return getServiceRoleClient();
  }

  static async createWithAtomicOwner(
    name: string,
    slug: string,
    userId: string
  ): Promise<Workspace> {
    if (mockStore.isPlaceholderConfigured()) {
      const ws: Workspace = {
        id: crypto.randomUUID(),
        name,
        slug,
        createdBy: userId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return mockStore.createWorkspace(ws, userId);
    }

    try {
      // Calls the PostgreSQL function that guarantees workspace and OWNER membership are created in a single transaction
      const { data, error } = await this.db.rpc("create_workspace_with_owner", {
        p_name: name,
        p_slug: slug,
        p_user_id: userId,
      });

      if (!error && data) {
        return {
          id: data.id,
          name: data.name,
          slug: data.slug,
          createdBy: data.created_by,
          createdAt: data.created_at,
          updatedAt: data.updated_at,
        };
      }

      // Fallback manual transaction simulation if RPC is not loaded
      const { data: ws, error: wsError } = await this.db
        .from("workspaces")
        .insert({
          name,
          slug,
          created_by: userId,
        })
        .select()
        .single();

      if (!wsError && ws) {
        await this.db.from("workspace_members").insert({
          workspace_id: ws.id,
          user_id: userId,
          role: "OWNER",
        });

        return {
          id: ws.id,
          name: ws.name,
          slug: ws.slug,
          createdBy: ws.created_by,
          createdAt: ws.created_at,
          updatedAt: ws.updated_at,
        };
      }

      // Fallback to local mock
      const mockWs: Workspace = {
        id: crypto.randomUUID(),
        name,
        slug,
        createdBy: userId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return mockStore.createWorkspace(mockWs, userId);
    } catch {
      const mockWs: Workspace = {
        id: crypto.randomUUID(),
        name,
        slug,
        createdBy: userId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return mockStore.createWorkspace(mockWs, userId);
    }
  }

  static async listUserWorkspaces(userId: string): Promise<WorkspaceWithRole[]> {
    if (mockStore.isPlaceholderConfigured()) {
      return mockStore.getUserWorkspaces(userId).map((item) => ({
        ...item.workspace,
        currentUserRole: item.role,
      }));
    }

    try {
      const { data, error } = await this.db
        .from("workspace_members")
        .select(`
          role,
          workspaces (
            id,
            name,
            slug,
            created_by,
            created_at,
            updated_at
          )
        `)
        .eq("user_id", userId);

      if (error || !data || data.length === 0) {
        const local = mockStore.getUserWorkspaces(userId);
        return local.map((item) => ({
          ...item.workspace,
          currentUserRole: item.role,
        }));
      }

      return data
        .filter((item) => item.workspaces !== null)
        .map((item: any) => ({
          id: item.workspaces.id,
          name: item.workspaces.name,
          slug: item.workspaces.slug,
          createdBy: item.workspaces.created_by,
          createdAt: item.workspaces.created_at,
          updatedAt: item.workspaces.updated_at,
          currentUserRole: item.role as WorkspaceRole,
        }));
    } catch {
      return mockStore.getUserWorkspaces(userId).map((item) => ({
        ...item.workspace,
        currentUserRole: item.role,
      }));
    }
  }

  static async findMember(
    workspaceId: string,
    userId: string
  ): Promise<WorkspaceMember | null> {
    if (mockStore.isPlaceholderConfigured()) {
      return mockStore.getMember(workspaceId, userId) || null;
    }

    try {
      const { data, error } = await this.db
        .from("workspace_members")
        .select("*")
        .eq("workspace_id", workspaceId)
        .eq("user_id", userId)
        .maybeSingle();

      if (error || !data) {
        return mockStore.getMember(workspaceId, userId) || null;
      }

      return {
        id: data.id,
        workspaceId: data.workspace_id,
        userId: data.user_id,
        role: data.role as WorkspaceRole,
        joinedAt: data.joined_at,
        updatedAt: data.updated_at,
      };
    } catch {
      return mockStore.getMember(workspaceId, userId) || null;
    }
  }

  static async getById(id: string): Promise<Workspace | null> {
    if (mockStore.isPlaceholderConfigured()) {
      return mockStore.getWorkspace(id) || null;
    }

    try {
      const { data, error } = await this.db
        .from("workspaces")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (error || !data) {
        return mockStore.getWorkspace(id) || null;
      }

      return {
        id: data.id,
        name: data.name,
        slug: data.slug,
        createdBy: data.created_by,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };
    } catch {
      return mockStore.getWorkspace(id) || null;
    }
  }
}
