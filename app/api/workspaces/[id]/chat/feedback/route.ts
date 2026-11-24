import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { WorkspaceRepository } from "@/repositories/workspace.repository";
import { ConversationRepository } from "@/repositories/conversation.repository";
import { AuditService } from "@/services/audit.service";
import { hasPermission } from "@/lib/auth/rbac";
import { z } from "zod";

const FeedbackSchema = z.object({
  messageId: z.string().uuid("Invalid message ID"),
  rating: z.enum(["thumbs_up", "thumbs_down"]),
  reason: z.string().max(500).optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id: workspaceId } = await params;

    // 1. Authorize workspace membership
    const member = await WorkspaceRepository.findMember(workspaceId, user.id);
    if (!member || !hasPermission(member.role, "documents:read")) {
      return NextResponse.json(
        { error: "Access denied: You do not have permission to review answers" },
        { status: 403 }
      );
    }

    // 2. Validate input
    const body = await req.json();
    const validated = FeedbackSchema.parse(body);

    // 3. Update message metadata with feedback rating
    await ConversationRepository.updateMessageMetadata(
      validated.messageId,
      {
        feedback: {
          rating: validated.rating,
          reason: validated.reason || null,
          submittedBy: user.id,
          submittedAt: new Date().toISOString(),
        },
      }
    );

    // 4. Audit trail
    await AuditService.track({
      workspaceId,
      actorId: user.id,
      action: "FEEDBACK_SUBMIT",
      resourceType: "message",
      resourceId: validated.messageId,
      metadata: {
        rating: validated.rating,
        reason: validated.reason,
      },
    });

    return NextResponse.json({ success: true, message: "Feedback recorded successfully" });
  } catch (error: any) {
    if (error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation error", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: error.message || "Failed to record feedback" },
      { status: 500 }
    );
  }
}

