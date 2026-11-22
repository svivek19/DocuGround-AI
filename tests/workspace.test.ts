import { describe, it, expect, vi } from "vitest";
import { WorkspaceService } from "@/services/workspace.service";
import { WorkspaceRepository } from "@/repositories/workspace.repository";

describe("Tenant Isolation & Workspace Authorization Tests", () => {
  const userA = { id: "user-uuid-aaa", name: "User A (Workspace 1)" };
  const userB = { id: "user-uuid-bbb", name: "User B (Workspace 2)" };

  const workspace1 = {
    id: "ws-111-aaa",
    name: "Engineering Org A",
    slug: "engineering-org-a",
    createdBy: userA.id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const workspace2 = {
    id: "ws-222-bbb",
    name: "Finance Org B",
    slug: "finance-org-b",
    createdBy: userB.id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  it("prevents User B from accessing Workspace A data (Cross-Tenant Access Rejection)", async () => {
    // Mock repository: User B is NOT a member of Workspace 1
    vi.spyOn(WorkspaceRepository, "findMember").mockImplementation(
      async (workspaceId: string, userId: string) => {
        if (workspaceId === workspace1.id && userId === userA.id) {
          return {
            id: "mem-1",
            workspaceId: workspace1.id,
            userId: userA.id,
            role: "OWNER",
            joinedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
        }
        return null; // Not found for User B in Workspace 1
      }
    );

    await expect(
      WorkspaceService.getWorkspaceDetails(workspace1.id, userB.id)
    ).rejects.toThrow(/Access denied: You are not a member of this workspace/);
  });

  it("allows User A to access their own workspace with OWNER role", async () => {
    vi.spyOn(WorkspaceRepository, "findMember").mockResolvedValue({
      id: "mem-1",
      workspaceId: workspace1.id,
      userId: userA.id,
      role: "OWNER",
      joinedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    vi.spyOn(WorkspaceRepository, "getById").mockResolvedValue(workspace1);

    const result = await WorkspaceService.getWorkspaceDetails(workspace1.id, userA.id);
    expect(result.workspace.id).toBe(workspace1.id);
    expect(result.role).toBe("OWNER");
  });

  it("lists only workspaces belonging to the requesting user", async () => {
    vi.spyOn(WorkspaceRepository, "listUserWorkspaces").mockResolvedValue([
      { ...workspace1, currentUserRole: "OWNER" },
    ]);

    const workspaces = await WorkspaceService.listUserWorkspaces(userA.id);
    expect(workspaces).toHaveLength(1);
    expect(workspaces[0].id).toBe(workspace1.id);
    expect(workspaces.some((ws) => ws.id === workspace2.id)).toBe(false);
  });
});

