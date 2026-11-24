import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { WorkspaceRepository } from "@/repositories/workspace.repository";
import { ConversationRepository } from "@/repositories/conversation.repository";
import { hasPermission } from "@/lib/auth/rbac";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; convId: string }> }
) {
  try {
    const user = await requireUser();
    const { id: workspaceId, convId } = await params;

    const member = await WorkspaceRepository.findMember(workspaceId, user.id);
    if (!member || !hasPermission(member.role, "documents:read")) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const conversation = await ConversationRepository.getConversation(workspaceId, convId);
    if (!conversation || conversation.userId !== user.id) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const messages = await ConversationRepository.listMessages(convId);

    return NextResponse.json({ conversation, messages });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; convId: string }> }
) {
  try {
    const user = await requireUser();
    const { id: workspaceId, convId } = await params;

    const member = await WorkspaceRepository.findMember(workspaceId, user.id);
    if (!member || !hasPermission(member.role, "documents:read")) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const conversation = await ConversationRepository.getConversation(workspaceId, convId);
    if (!conversation || conversation.userId !== user.id) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    await ConversationRepository.deleteConversation(workspaceId, convId);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

