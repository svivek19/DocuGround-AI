import { getServiceRoleClient } from "@/lib/supabase/client";
import { User } from "@/types/auth";
import { UserSyncInput } from "@/schemas/auth";
import { mockStore } from "@/lib/supabase/mock-store";

export class UserRepository {
  private static get db() {
    return getServiceRoleClient();
  }

  static async findByClerkId(clerkUserId: string): Promise<User | null> {
    if (mockStore.isPlaceholderConfigured()) {
      return mockStore.getUserByClerkId(clerkUserId) || null;
    }

    try {
      const { data, error } = await this.db
        .from("users")
        .select("*")
        .eq("clerk_user_id", clerkUserId)
        .maybeSingle();

      if (error || !data) {
        return mockStore.getUserByClerkId(clerkUserId) || null;
      }

      return {
        id: data.id,
        clerkUserId: data.clerk_user_id,
        email: data.email,
        fullName: data.full_name,
        avatarUrl: data.avatar_url,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };
    } catch {
      return mockStore.getUserByClerkId(clerkUserId) || null;
    }
  }

  static async findById(id: string): Promise<User | null> {
    if (mockStore.isPlaceholderConfigured()) {
      return mockStore.getUserById(id) || null;
    }

    try {
      const { data, error } = await this.db
        .from("users")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (error || !data) {
        return mockStore.getUserById(id) || null;
      }

      return {
        id: data.id,
        clerkUserId: data.clerk_user_id,
        email: data.email,
        fullName: data.full_name,
        avatarUrl: data.avatar_url,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };
    } catch {
      return mockStore.getUserById(id) || null;
    }
  }

  static async upsertUser(input: UserSyncInput): Promise<User> {
    if (mockStore.isPlaceholderConfigured()) {
      const user: User = {
        id: crypto.randomUUID(),
        clerkUserId: input.clerkUserId,
        email: input.email,
        fullName: input.fullName || null,
        avatarUrl: input.avatarUrl || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return mockStore.upsertUser(user);
    }

    try {
      const { data, error } = await this.db
        .from("users")
        .upsert(
          {
            clerk_user_id: input.clerkUserId,
            email: input.email,
            full_name: input.fullName || null,
            avatar_url: input.avatarUrl || null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "clerk_user_id" }
        )
        .select()
        .single();

      if (error || !data) {
        // Fallback to local mock store
        const user: User = {
          id: crypto.randomUUID(),
          clerkUserId: input.clerkUserId,
          email: input.email,
          fullName: input.fullName || null,
          avatarUrl: input.avatarUrl || null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        return mockStore.upsertUser(user);
      }

      return {
        id: data.id,
        clerkUserId: data.clerk_user_id,
        email: data.email,
        fullName: data.full_name,
        avatarUrl: data.avatar_url,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };
    } catch {
      const user: User = {
        id: crypto.randomUUID(),
        clerkUserId: input.clerkUserId,
        email: input.email,
        fullName: input.fullName || null,
        avatarUrl: input.avatarUrl || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return mockStore.upsertUser(user);
    }
  }
}
