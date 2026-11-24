import { getServiceRoleClient } from "@/lib/supabase/client";
import { AuditLogEntry, CreateAuditLogParams } from "@/types/audit";

export class AuditRepository {
  private static get db() {
    return getServiceRoleClient();
  }

  /**
   * Record an immutable audit log entry
   */
  public static async recordLog(params: CreateAuditLogParams): Promise<void> {
    const { error } = await this.db.from("audit_logs").insert({
      workspace_id: params.workspaceId,
      actor_id: params.actorId || null,
      action: params.action,
      resource_type: params.resourceType,
      resource_id: params.resourceId || null,
      metadata: params.metadata || {},
    });

    if (error) {
      // In production environments, log warning rather than crashing critical caller flow
      console.warn(`[AuditRepository] Failed to record audit log: ${error.message}`);
    }
  }

  /**
   * List recent audit logs for a workspace
   */
  public static async listLogs(
    workspaceId: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<AuditLogEntry[]> {
    const { data, error } = await this.db
      .from("audit_logs")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new Error(`Failed to list audit logs: ${error.message}`);
    }

    return (data || []).map((row) => ({
      id: row.id,
      workspaceId: row.workspace_id,
      actorId: row.actor_id,
      action: row.action,
      resourceType: row.resource_type,
      resourceId: row.resource_id,
      metadata: row.metadata || {},
      createdAt: row.created_at,
    }));
  }
}
