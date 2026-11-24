import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { DocumentService } from "@/services/document.service";
import { RateLimiterService } from "@/services/rate-limit.service";
import { AuditService } from "@/services/audit.service";
import { UploadDocumentSchema } from "@/schemas/documents";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id: workspaceId } = await params;

    // 1. Rate limiting check (upload quota)
    const rateCheck = RateLimiterService.check(`${workspaceId}:${user.id}`, "upload");
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: `Upload rate limit exceeded. Please retry in ${rateCheck.resetInSeconds} seconds.` },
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

    const body = await req.json();
    const validated = UploadDocumentSchema.parse(body);

    const result = await DocumentService.initiateUpload(workspaceId, user.id, validated);

    // 2. Track audit log
    AuditService.track({
      workspaceId,
      actorId: user.id,
      action: "DOCUMENT_UPLOAD",
      resourceType: "document",
      resourceId: result.document.id,
      metadata: {
        filename: result.document.filename,
        fileSize: result.document.fileSize,
        mimeType: result.document.mimeType,
      },
    }).catch(() => {});

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    if (error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation error", details: error.errors },
        { status: 400 }
      );
    }
    const status = error.message.includes("Access denied") ? 403 : 500;
    return NextResponse.json({ error: error.message }, { status });
  }
}

