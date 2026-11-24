import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { DocumentService } from "@/services/document.service";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> }
) {
  try {
    const user = await requireUser();
    const { id: workspaceId, docId } = await params;

    const document = await DocumentService.reprocessDocument(
      workspaceId,
      user.id,
      docId
    );

    return NextResponse.json({ document });
  } catch (error: any) {
    const status = error.message.includes("Access denied")
      ? 403
      : error.message.includes("not found")
      ? 404
      : 500;
    return NextResponse.json({ error: error.message }, { status });
  }
}

