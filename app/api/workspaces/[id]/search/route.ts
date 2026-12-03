import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { WorkspaceRepository } from "@/repositories/workspace.repository";
import { ChunkRepository } from "@/repositories/chunk.repository";
import { EmbeddingService } from "@/services/embedding.service";
import { RateLimiterService } from "@/services/rate-limit.service";
import { SearchQuerySchema } from "@/schemas/chunks";
import { hasPermission } from "@/lib/auth/rbac";
import { getOrCreateRequestId, logger } from "@/lib/observability/logger";
import { metrics } from "@/lib/observability/metrics";
import { retrievalCache } from "@/lib/cache/retrieval-cache";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const startedAt = Date.now();
  const requestId = getOrCreateRequestId(req.headers);
  const route = "/api/workspaces/[id]/search";
  let reqLogger = logger.child({ requestId, route, method: "POST" });

  try {
    const user = await requireUser();
    const { id: workspaceId } = await params;
    reqLogger = reqLogger.child({ userId: user.id, workspaceId });

    // 1. Authorize: user must belong to workspace with documents:read permission
    const member = await WorkspaceRepository.findMember(workspaceId, user.id);
    if (!member || !hasPermission(member.role, "documents:read")) {
      return NextResponse.json(
        { error: "Access denied: You do not have permission to search documents" },
        { status: 403 }
      );
    }

    // 2. Check rate limit
    const rateCheck = RateLimiterService.check(`${workspaceId}:${user.id}`, "search");
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: `Search rate limit exceeded. Please retry in ${rateCheck.resetInSeconds} seconds.` },
        {
          status: 429,
          headers: {
            "Retry-After": rateCheck.resetInSeconds.toString(),
            "X-RateLimit-Limit": rateCheck.limit.toString(),
            "X-RateLimit-Remaining": rateCheck.remaining.toString(),
          },
        }
      );
    }

    // 2. Validate request body
    const body = await req.json();
    const validated = SearchQuerySchema.parse(body);

    const cacheKeyParams = {
      workspaceId,
      query: validated.query,
      matchThreshold: validated.matchThreshold,
      matchCount: validated.matchCount,
    };

    const cachedResults = retrievalCache.get(cacheKeyParams);
    if (cachedResults) {
      const durationMs = Date.now() - startedAt;
      metrics.recordApiRequest(route, 200, durationMs);
      reqLogger.info("api.request.completed", {
        statusCode: 200,
        durationMs,
        cacheHit: true,
        resultCount: cachedResults.length,
      });
      return NextResponse.json(
        {
          query: validated.query,
          results: cachedResults,
          count: cachedResults.length,
        },
        { headers: { "X-Request-Id": requestId, "X-Cache": "HIT" } }
      );
    }

    // 3. Generate query vector embedding using Gemini
    const queryEmbedding = await EmbeddingService.generateEmbedding(validated.query);

    // 4. Execute tenant-isolated similarity search
    const results = await ChunkRepository.matchSimilarChunks({
      workspaceId,
      queryEmbedding,
      matchThreshold: validated.matchThreshold,
      matchCount: validated.matchCount,
    });

    retrievalCache.set(cacheKeyParams, results);

    const durationMs = Date.now() - startedAt;
    metrics.recordApiRequest(route, 200, durationMs);
    reqLogger.info("api.request.completed", {
      statusCode: 200,
      durationMs,
      cacheHit: false,
      resultCount: results.length,
    });

    return NextResponse.json(
      {
        query: validated.query,
        results,
        count: results.length,
      },
      { headers: { "X-Request-Id": requestId, "X-Cache": "MISS" } }
    );
  } catch (error: any) {
    const durationMs = Date.now() - startedAt;
    if (error.name === "ZodError") {
      metrics.recordApiRequest(route, 400, durationMs);
      reqLogger.warn("api.request.validation_error", { statusCode: 400, durationMs });
      return NextResponse.json(
        { error: "Validation error", details: error.errors },
        { status: 400, headers: { "X-Request-Id": requestId } }
      );
    }

    const status = error.message?.includes("Access denied") ? 403 : 500;
    metrics.recordApiRequest(route, status, durationMs);
    reqLogger.error("api.request.failed", { statusCode: status, durationMs, error });
    return NextResponse.json(
      { error: error.message || "Failed to execute semantic search" },
      { status, headers: { "X-Request-Id": requestId } }
    );
  }
}

