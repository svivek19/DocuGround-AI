import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { WorkspaceRepository } from "@/repositories/workspace.repository";
import { ConversationRepository } from "@/repositories/conversation.repository";
import { RAGService } from "@/services/rag.service";
import { hasPermission } from "@/lib/auth/rbac";
import { z } from "zod";

const ChatRequestSchema = z.object({
  conversationId: z.string().uuid().optional(),
  question: z.string().trim().min(1, "Question cannot be empty").max(2000, "Question too long"),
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
        { error: "Access denied: You do not have permission to query documents" },
        { status: 403 }
      );
    }

    // 2. Parse and validate body
    const body = await req.json();
    const validated = ChatRequestSchema.parse(body);

    // 3. Resolve or create conversation thread
    let conversationId = validated.conversationId;
    if (!conversationId) {
      // Auto-generate title from first 40 chars of question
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
      // Verify conversation belongs to user & workspace
      const conv = await ConversationRepository.getConversation(workspaceId, conversationId);
      if (!conv || conv.userId !== user.id) {
        return NextResponse.json(
          { error: "Conversation not found or access denied" },
          { status: 404 }
        );
      }
    }

    // 4. Run Grounded RAG Generation
    const result = await RAGService.askQuestion({
      workspaceId,
      conversationId,
      userId: user.id,
      question: validated.question,
    });

    return NextResponse.json({
      conversationId,
      userMessage: result.userMessage,
      assistantMessage: result.assistantMessage,
      citations: result.citations,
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
      { error: error.message || "Failed to process chat query" },
      { status }
    );
  }
}
