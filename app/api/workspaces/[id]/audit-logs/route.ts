import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { WorkspaceRepository } from "@/repositories/workspace.repository";
import { AuditService } from "@/services/audit.service";
import { hasPermission } from "@/lib/auth/rbac";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id: workspaceId } = await params;

    // 1. Authorize workspace membership (Only owners/admins can review full audit logs)
    const member = await WorkspaceRepository.findMember(workspaceId, user.id);
    if (!member || !hasPermission(member.role, "workspace:update")) {
      return NextResponse.json(
        { error: "Access denied: Audit logs are restricted to workspace administrators" },
        { status: 403 }
      );
    }

    const searchParams = req.nextUrl.searchParams;
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10)));

    const logs = await AuditService.getWorkspaceTrail(workspaceId, limit);

    return NextResponse.json({ logs });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to retrieve audit logs" },
      { status: 500 }
    );
  }
}

