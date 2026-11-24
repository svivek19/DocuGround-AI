import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { WorkspaceRepository } from "@/repositories/workspace.repository";
import { ChunkRepository } from "@/repositories/chunk.repository";
import { EmbeddingService } from "@/services/embedding.service";
import { RateLimiterService } from "@/services/rate-limit.service";
import { SearchQuerySchema } from "@/schemas/chunks";
import { hasPermission } from "@/lib/auth/rbac";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id: workspaceId } = await params;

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

    // 3. Generate query vector embedding using Gemini
    const queryEmbedding = await EmbeddingService.generateEmbedding(validated.query);

    // 4. Execute tenant-isolated similarity search
    const results = await ChunkRepository.matchSimilarChunks({
      workspaceId,
      queryEmbedding,
      matchThreshold: validated.matchThreshold,
      matchCount: validated.matchCount,
    });

    return NextResponse.json({
      query: validated.query,
      results,
      count: results.length,
    });
  } catch (error: any) {
    if (error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation error", details: error.errors },
        { status: 400 }
      );
    }

    const status = error.message?.includes("Access denied") ? 403 : 500;
    return NextResponse.json(
      { error: error.message || "Failed to execute semantic search" },
      { status }
    );
  }
}

