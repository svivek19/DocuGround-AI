import { WorkspaceRepository } from "@/repositories/workspace.repository";
import { CreateWorkspaceInput } from "@/schemas/auth";
import { Workspace, WorkspaceWithRole } from "@/types/auth";

export class WorkspaceService {
  /**
   * Generates a clean URL slug from workspace name
   */
  private static generateSlug(name: string): string {
    const baseSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const randomSuffix = Math.random().toString(36).substring(2, 6);
    return `${baseSlug || "workspace"}-${randomSuffix}`;
  }

  /**
   * Creates a workspace and automatically records the creator as OWNER atomically
   */
  static async createWorkspace(
    userId: string,
    input: CreateWorkspaceInput
  ): Promise<Workspace> {
    const slug = input.slug || this.generateSlug(input.name);
    return await WorkspaceRepository.createWithAtomicOwner(
      input.name,
      slug,
      userId
    );
  }

  /**
   * Lists all workspaces for the authenticated user with their associated roles
   */
  static async listUserWorkspaces(userId: string): Promise<WorkspaceWithRole[]> {
    return await WorkspaceRepository.listUserWorkspaces(userId);
  }

  /**
   * Fetches single workspace after verifying membership
   */
  static async getWorkspaceDetails(
    workspaceId: string,
    userId: string
  ): Promise<{ workspace: Workspace; role: string }> {
    const member = await WorkspaceRepository.findMember(workspaceId, userId);
    if (!member) {
      throw new Error("Access denied: You are not a member of this workspace");
    }

    const workspace = await WorkspaceRepository.getById(workspaceId);
    if (!workspace) {
      throw new Error("Workspace not found");
    }

    return {
      workspace,
      role: member.role,
    };
  }
}

