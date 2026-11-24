import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { DocumentService } from "@/services/document.service";
import { AuditService } from "@/services/audit.service";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> }
) {
  try {
    const user = await requireUser();
    const { id: workspaceId, docId } = await params;

    await DocumentService.deleteDocument(workspaceId, user.id, docId);

    AuditService.track({
      workspaceId,
      actorId: user.id,
      action: "DOCUMENT_DELETE",
      resourceType: "document",
      resourceId: docId,
    }).catch(() => {});

    return NextResponse.json({ message: "Document deleted successfully" });
  } catch (error: any) {
    const status = error.message.includes("Access denied")
      ? 403
      : error.message.includes("not found")
      ? 404
      : 500;
    return NextResponse.json({ error: error.message }, { status });
  }
}

