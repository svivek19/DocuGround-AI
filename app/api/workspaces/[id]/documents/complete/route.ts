import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { DocumentService } from "@/services/document.service";
import { CompleteDocumentUploadSchema } from "@/schemas/documents";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id: workspaceId } = await params;

    const body = await req.json();
    const validated = CompleteDocumentUploadSchema.parse(body);

    const document = await DocumentService.completeUpload(workspaceId, user.id, validated);
    return NextResponse.json({ document });
  } catch (error: any) {
    if (error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation error", details: error.errors },
        { status: 400 }
      );
    }
    const status = error.message.includes("Access denied")
      ? 403
      : error.message.includes("not found")
      ? 404
      : 500;
    return NextResponse.json({ error: error.message }, { status });
  }
}

