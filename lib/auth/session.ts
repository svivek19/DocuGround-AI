import { auth } from "@clerk/nextjs/server";
import { UserService } from "@/services/user.service";
import { User, WorkspaceRole } from "@/types/auth";
import { WorkspaceRepository } from "@/repositories/workspace.repository";

export class UnauthorizedError extends Error {
  constructor(message: string = "Unauthorized") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  constructor(message: string = "Forbidden: Insufficient permissions for workspace") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/**
 * Verifies session and resolves or creates the durable internal User record.
 * Never trusts client-supplied user IDs.
 */
export async function requireUser(): Promise<User> {
  const { userId: clerkUserId } = await auth();

  if (!clerkUserId) {
    throw new UnauthorizedError("Authentication session is required");
  }

  let user = await UserService.getUserByClerkId(clerkUserId);
  if (!user) {
    // Auto-provision user on-demand if webhook hasn't fired yet (e.g. local development)
    try {
      user = await UserService.getOrCreateUser();
    } catch (e) {
      // Fallback if Clerk API could not fetch currentUser
    }
  }

  if (!user) {
    throw new UnauthorizedError("User profile is not registered");
  }

  return user;
}

/**
 * Validates that the authenticated user belongs to the requested workspace
 * and returns their membership details and role.
 */
export async function requireWorkspaceMember(workspaceId: string): Promise<{
  user: User;
  role: WorkspaceRole;
}> {
  const user = await requireUser();
  const member = await WorkspaceRepository.findMember(workspaceId, user.id);

  if (!member) {
    throw new ForbiddenError("You are not a member of this workspace");
  }

  return {
    user,
    role: member.role,
  };
}

