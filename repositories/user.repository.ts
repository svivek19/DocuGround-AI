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
    const normalizedEmail = input.email.toLowerCase();

    // If an invited placeholder row exists for this email, claim it by updating its clerk_user_id
    // while preserving the internal UUID so existing workspace_members rows stay linked.
    const { data: existingByEmail } = await this.db
      .from("users")
      .select("id, clerk_user_id")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (existingByEmail && existingByEmail.clerk_user_id !== input.clerkUserId) {
      const { data: claimed, error: claimError } = await this.db
        .from("users")
        .update({
          clerk_user_id: input.clerkUserId,
          full_name: input.fullName || null,
          avatar_url: input.avatarUrl || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingByEmail.id)
        .select()
        .single();

      if (claimError || !claimed) {
        throw new Error(
          `Failed to claim invited user in Supabase: ${claimError?.message || "Unknown error"}`
        );
      }

      return {
        id: claimed.id,
        clerkUserId: claimed.clerk_user_id,
        email: claimed.email,
        fullName: claimed.full_name,
        avatarUrl: claimed.avatar_url,
        createdAt: claimed.created_at,
        updatedAt: claimed.updated_at,
      };
    }

    const { data, error } = await this.db
      .from("users")
      .upsert(
        {
          clerk_user_id: input.clerkUserId,
          email: normalizedEmail,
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
