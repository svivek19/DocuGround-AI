import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { WorkspaceRepository } from "@/repositories/workspace.repository";
import { DocumentRepository } from "@/repositories/document.repository";
import { ChunkRepository } from "@/repositories/chunk.repository";
import { hasPermission } from "@/lib/auth/rbac";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> }
) {
  try {
    const user = await requireUser();
    const { id: workspaceId, docId } = await params;

    // 1. Authorize workspace membership
    const member = await WorkspaceRepository.findMember(workspaceId, user.id);
    if (!member || !hasPermission(member.role, "documents:read")) {
      return NextResponse.json(
        { error: "Access denied: You do not have permission to view document chunks" },
        { status: 403 }
      );
    }

    // 2. Verify document exists in this workspace
    const doc = await DocumentRepository.getById(workspaceId, docId);
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    // 3. Fetch chunks
    const chunks = await ChunkRepository.getChunksByDocument(workspaceId, docId);

    return NextResponse.json({
      document: {
        id: doc.id,
        filename: doc.filename,
        fileSize: doc.fileSize,
        mimeType: doc.mimeType,
        status: doc.status,
        createdAt: doc.createdAt,
      },
      chunks,
      count: chunks.length,
    });
  } catch (error: any) {
    const status = error.message?.includes("Access denied") ? 403 : 500;
    return NextResponse.json(
      { error: error.message || "Failed to fetch document chunks" },
      { status }
    );
  }
}

