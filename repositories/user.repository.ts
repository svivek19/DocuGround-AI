import { getServiceRoleClient } from "@/lib/supabase/client";
import { User } from "@/types/auth";
import { UserSyncInput } from "@/schemas/auth";

export class UserRepository {
  private static get db() {
    return getServiceRoleClient();
  }

  static async findByClerkId(clerkUserId: string): Promise<User | null> {
    const { data, error } = await this.db
      .from("users")
      .select("*")
      .eq("clerk_user_id", clerkUserId)
      .maybeSingle();

    if (error || !data) return null;

    return {
      id: data.id,
      clerkUserId: data.clerk_user_id,
      email: data.email,
      fullName: data.full_name,
      avatarUrl: data.avatar_url,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  static async findById(id: string): Promise<User | null> {
    const { data, error } = await this.db
      .from("users")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error || !data) return null;

    return {
      id: data.id,
      clerkUserId: data.clerk_user_id,
      email: data.email,
      fullName: data.full_name,
      avatarUrl: data.avatar_url,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  static async upsertUser(input: UserSyncInput): Promise<User> {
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
      throw new Error(`Failed to upsert user in Supabase: ${error?.message || "Unknown error"}`);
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
  }
}
