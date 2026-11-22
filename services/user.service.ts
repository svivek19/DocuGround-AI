import { UserRepository } from "@/repositories/user.repository";
import { User } from "@/types/auth";
import { currentUser } from "@clerk/nextjs/server";

export class UserService {
  /**
   * Idempotently resolves or registers the authenticated Clerk user into DocuGround's database.
   */
  static async getOrCreateUser(): Promise<User> {
    const clerkUser = await currentUser();

    if (!clerkUser) {
      throw new Error("No active Clerk user found in session");
    }

    const existing = await UserRepository.findByClerkId(clerkUser.id);
    if (existing) {
      return existing;
    }

    const email =
      clerkUser.emailAddresses[0]?.emailAddress ||
      clerkUser.primaryEmailAddress?.emailAddress ||
      (clerkUser.username ? `${clerkUser.username}@docuground.local` : `${clerkUser.id}@docuground.local`);

    const fullName = [clerkUser.firstName, clerkUser.lastName]
      .filter(Boolean)
      .join(" ");

    return await UserRepository.upsertUser({
      clerkUserId: clerkUser.id,
      email,
      fullName: fullName || null,
      avatarUrl: clerkUser.imageUrl || null,
    });
  }

  static async getUserByClerkId(clerkUserId: string): Promise<User | null> {
    return UserRepository.findByClerkId(clerkUserId);
  }
}

