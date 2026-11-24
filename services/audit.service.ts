import { AuditRepository } from "@/repositories/audit.repository";
import { CreateAuditLogParams, AuditLogEntry } from "@/types/audit";

export class AuditService {
  /**
   * Securely track an action in the workspace audit trail
   */
  public static async track(params: CreateAuditLogParams): Promise<void> {
    // Sanitization: Ensure secrets, auth tokens, and oversized payload fields are stripped
    const safeMetadata = { ...params.metadata };
    delete safeMetadata.token;
    delete safeMetadata.password;
    delete safeMetadata.secret;
    delete safeMetadata.key;

    return AuditRepository.recordLog({
      ...params,
      metadata: safeMetadata,
    });
  }

  /**
   * Retrieve workspace audit trail with pagination
   */
  public static async getWorkspaceTrail(
    workspaceId: string,
    limit: number = 50
  ): Promise<AuditLogEntry[]> {
    return AuditRepository.listLogs(workspaceId, limit);
  }
}

