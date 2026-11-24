import { describe, it, expect, vi, beforeEach } from "vitest";
import { AuditService } from "../services/audit.service";
import { AuditRepository } from "../repositories/audit.repository";

describe("AuditService & AuditRepository Pipeline", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("sanitizes sensitive fields before recording audit log", async () => {
    const recordSpy = vi.spyOn(AuditRepository, "recordLog").mockResolvedValue();

    await AuditService.track({
      workspaceId: "ws-test-1",
      actorId: "user-test-1",
      action: "CHAT_QUERY",
      resourceType: "conversation",
      metadata: {
        safeField: "123",
        token: "bearer-secret-token",
        secret: "super-secret",
        password: "user-password",
      },
    });

    expect(recordSpy).toHaveBeenCalledTimes(1);
    const recordedMetadata = recordSpy.mock.calls[0][0].metadata;
    expect(recordedMetadata?.safeField).toBe("123");
    expect(recordedMetadata?.token).toBeUndefined();
    expect(recordedMetadata?.secret).toBeUndefined();
    expect(recordedMetadata?.password).toBeUndefined();
  });

  it("retrieves workspace audit trail", async () => {
    const mockLogs = [
      {
        id: "log-1",
        workspaceId: "ws-test-1",
        actorId: "user-test-1",
        action: "DOCUMENT_UPLOAD",
        resourceType: "document",
        resourceId: "doc-1",
        metadata: {},
        createdAt: new Date().toISOString(),
      },
    ];

    vi.spyOn(AuditRepository, "listLogs").mockResolvedValue(mockLogs);

    const logs = await AuditService.getWorkspaceTrail("ws-test-1", 10);
    expect(logs).toHaveLength(1);
    expect(logs[0].action).toBe("DOCUMENT_UPLOAD");
  });
});

