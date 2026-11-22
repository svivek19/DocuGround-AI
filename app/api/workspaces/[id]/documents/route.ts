import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { DocumentService } from "@/services/document.service";
import { ListDocumentsQuerySchema } from "@/schemas/documents";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id: workspaceId } = await params;

    const url = new URL(req.url);
    const query = ListDocumentsQuerySchema.parse({
      limit: url.searchParams.get("limit") || undefined,
      cursor: url.searchParams.get("cursor") || undefined,
      status: url.searchParams.get("status") || undefined,
      search: url.searchParams.get("search") || undefined,
    });

    const result = await DocumentService.listDocuments(workspaceId, user.id, query);
    return NextResponse.json(result);
  } catch (error: any) {
    if (error.name === "ZodError") {
      return NextResponse.json(
        { error: "Invalid query parameters", details: error.errors },
        { status: 400 }
      );
    }
    const status = error.message.includes("Access denied") ? 403 : 500;
    return NextResponse.json({ error: error.message }, { status });
  }
}

