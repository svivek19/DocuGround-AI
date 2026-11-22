import { getServiceRoleClient } from "@/lib/supabase/client";
import { Workspace, WorkspaceMember, WorkspaceRole, WorkspaceWithRole } from "@/types/auth";

export class WorkspaceRepository {
  private static get db() {
    return getServiceRoleClient();
  }

  static async createWithAtomicOwner(
    name: string,
    slug: string,
    userId: string
  ): Promise<Workspace> {
    // Calls the PostgreSQL function that guarantees workspace and OWNER membership are created in a single transaction
    const { data, error } = await this.db.rpc("create_workspace_with_owner", {
      p_name: name,
      p_slug: slug,
      p_user_id: userId,
    });

    if (error) {
      // Fallback manual transaction simulation if RPC is not loaded in local mock
      const { data: ws, error: wsError } = await this.db
        .from("workspaces")
        .insert({
          name,
          slug,
          created_by: userId,
        })
        .select()
        .single();

      if (wsError || !ws) {
        throw new Error(`Failed to create workspace: ${wsError?.message || error.message}`);
      }

      const { error: memberError } = await this.db
        .from("workspace_members")
        .insert({
          workspace_id: ws.id,
          user_id: userId,
          role: "OWNER",
        });

      if (memberError) {
        // Rollback workspace
        await this.db.from("workspaces").delete().eq("id", ws.id);
        throw new Error(`Failed to assign workspace owner: ${memberError.message}`);
      }

      return {
        id: ws.id,
        name: ws.name,
        slug: ws.slug,
        createdBy: ws.created_by,
        createdAt: ws.created_at,
        updatedAt: ws.updated_at,
      };
    }

    return {
      id: data.id,
      name: data.name,
      slug: data.slug,
      createdBy: data.created_by,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  static async listUserWorkspaces(userId: string): Promise<WorkspaceWithRole[]> {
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

    if (error || !data) {
      return [];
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
  }

  static async findMember(
    workspaceId: string,
    userId: string
  ): Promise<WorkspaceMember | null> {
    const { data, error } = await this.db
      .from("workspace_members")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("user_id", userId)
      .maybeSingle();

    if (error || !data) return null;

    return {
      id: data.id,
      workspaceId: data.workspace_id,
      userId: data.user_id,
      role: data.role as WorkspaceRole,
      joinedAt: data.joined_at,
      updatedAt: data.updated_at,
    };
  }

  static async getById(id: string): Promise<Workspace | null> {
    const { data, error } = await this.db
      .from("workspaces")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error || !data) return null;

    return {
      id: data.id,
      name: data.name,
      slug: data.slug,
      createdBy: data.created_by,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }
}

