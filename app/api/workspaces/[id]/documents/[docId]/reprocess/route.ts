import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { DocumentService } from "@/services/document.service";
import { getOrCreateRequestId, logger } from "@/lib/observability/logger";
import { metrics } from "@/lib/observability/metrics";
import { idempotencyStore } from "@/lib/reliability/idempotency";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> }
) {
  const startedAt = Date.now();
  const requestId = getOrCreateRequestId(req.headers);
  const route = "/api/workspaces/[id]/documents/[docId]/reprocess";
  let reqLogger = logger.child({ requestId, route, method: "POST" });

  try {
    const user = await requireUser();
    const { id: workspaceId, docId } = await params;
    reqLogger = reqLogger.child({ userId: user.id, workspaceId, documentId: docId });
    const idempotencyKey = req.headers.get("idempotency-key");

    const { result: document, replayed } = await idempotencyStore.execute(
      `reprocess:${workspaceId}:${user.id}:${docId}`,
      idempotencyKey,
      () => DocumentService.reprocessDocument(workspaceId, user.id, docId)
    );

    const durationMs = Date.now() - startedAt;
    metrics.recordApiRequest(route, 200, durationMs);
    reqLogger.info("api.request.completed", { statusCode: 200, durationMs, replayed });

    return NextResponse.json(
      { document },
      {
        headers: {
          "X-Request-Id": requestId,
          ...(idempotencyKey ? { "X-Idempotency-Replayed": String(replayed) } : {}),
        },
      }
    );
  } catch (error: any) {
    const durationMs = Date.now() - startedAt;
    const status = error.message.includes("Access denied")
      ? 403
      : error.message.includes("not found")
      ? 404
      : 500;
    metrics.recordApiRequest(route, status, durationMs);
    reqLogger.error("api.request.failed", { statusCode: status, durationMs, error });
    return NextResponse.json(
      { error: error.message },
      { status, headers: { "X-Request-Id": requestId } }
    );
  }
}

