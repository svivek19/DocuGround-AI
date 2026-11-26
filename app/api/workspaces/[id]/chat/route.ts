import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { WorkspaceRepository } from "@/repositories/workspace.repository";
import { ConversationRepository } from "@/repositories/conversation.repository";
import { RAGService } from "@/services/rag.service";
import { RateLimiterService } from "@/services/rate-limit.service";
import { AuditService } from "@/services/audit.service";
import { hasPermission } from "@/lib/auth/rbac";
import { getOrCreateRequestId, logger } from "@/lib/observability/logger";
import { metrics } from "@/lib/observability/metrics";
import { z } from "zod";

const ChatRequestSchema = z.object({
  conversationId: z.string().uuid().optional(),
  question: z.string().trim().min(1, "Question cannot be empty").max(2000, "Question too long"),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const startedAt = Date.now();
  const requestId = getOrCreateRequestId(req.headers);
  const route = "/api/workspaces/[id]/chat";
  let reqLogger = logger.child({ requestId, route, method: "POST" });

  try {
    const user = await requireUser();
    const { id: workspaceId } = await params;
    reqLogger = reqLogger.child({ userId: user.id, workspaceId });

    // 1. Authorize workspace membership
    const member = await WorkspaceRepository.findMember(workspaceId, user.id);
    if (!member || !hasPermission(member.role, "documents:read")) {
      return NextResponse.json(
        { error: "Access denied: You do not have permission to query documents" },
        { status: 403 }
      );
    }

    // 2. Check rate limit (sliding window per user/workspace)
    const rateCheck = RateLimiterService.check(`${workspaceId}:${user.id}`, "chat");
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: `Too many chat requests. Please retry in ${rateCheck.resetInSeconds} seconds.` },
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

    // 3. Parse and validate body
    const body = await req.json();
    const validated = ChatRequestSchema.parse(body);

    // 4. Resolve or create conversation thread
    let conversationId = validated.conversationId;
    if (!conversationId) {
      const autoTitle =
        validated.question.length > 40
          ? validated.question.substring(0, 40) + "..."
          : validated.question;

      const newConv = await ConversationRepository.createConversation(
        workspaceId,
        user.id,
        autoTitle
      );
      conversationId = newConv.id;
    } else {
      const conv = await ConversationRepository.getConversation(workspaceId, conversationId);
      if (!conv || conv.userId !== user.id) {
        return NextResponse.json(
          { error: "Conversation not found or access denied" },
          { status: 404 }
        );
      }
    }

    const isStream =
      req.headers.get("accept")?.includes("text/event-stream") ||
      req.nextUrl.searchParams.get("stream") === "true";

    if (isStream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          try {
            await RAGService.streamQuestion(
              {
                workspaceId,
                conversationId,
                userId: user.id,
                question: validated.question,
              },
              {
                onMetadata(metadata) {
                  controller.enqueue(
                    encoder.encode(`event: metadata\ndata: ${JSON.stringify(metadata)}\n\n`)
                  );
                },
                onDelta(delta) {
                  controller.enqueue(
                    encoder.encode(`event: delta\ndata: ${JSON.stringify({ text: delta })}\n\n`)
                  );
                },
                onDone(assistantMessage) {
                  controller.enqueue(
                    encoder.encode(`event: done\ndata: ${JSON.stringify({ assistantMessage })}\n\n`)
                  );
                  controller.close();
                },
              }
            );

            AuditService.track({
              workspaceId,
              actorId: user.id,
              action: "CHAT_QUERY",
              resourceType: "conversation",
              resourceId: conversationId,
              metadata: {
                questionLength: validated.question.length,
                streamed: true,
              },
            }).catch(() => {});

            const durationMs = Date.now() - startedAt;
            metrics.recordApiRequest(route, 200, durationMs);
            reqLogger.info("api.request.completed", { statusCode: 200, durationMs, streamed: true });
          } catch (err: any) {
            const durationMs = Date.now() - startedAt;
            metrics.recordApiRequest(route, 500, durationMs);
            reqLogger.error("api.stream.failed", { statusCode: 500, durationMs, error: err });
            controller.enqueue(
              encoder.encode(`event: error\ndata: ${JSON.stringify({ error: err.message })}\n\n`)
            );
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
          "X-Request-Id": requestId,
        },
      });
    }

    // 5. Run Grounded RAG Generation (Standard non-streaming)
    const result = await RAGService.askQuestion({
      workspaceId,
      conversationId,
      userId: user.id,
      question: validated.question,
    });

    // 6. Record audit log asynchronously
    AuditService.track({
      workspaceId,
      actorId: user.id,
      action: "CHAT_QUERY",
      resourceType: "conversation",
      resourceId: conversationId,
      metadata: {
        citationCount: result.citations.length,
        questionLength: validated.question.length,
      },
    }).catch(() => {});

    const durationMs = Date.now() - startedAt;
    metrics.recordApiRequest(route, 200, durationMs);
    reqLogger.info("api.request.completed", { statusCode: 200, durationMs, streamed: false });

    return NextResponse.json(
      {
        conversationId,
        userMessage: result.userMessage,
        assistantMessage: result.assistantMessage,
        citations: result.citations,
      },
      { headers: { "X-Request-Id": requestId } }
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
      { error: error.message || "Failed to process chat query" },
      { status, headers: { "X-Request-Id": requestId } }
    );
  }
}
