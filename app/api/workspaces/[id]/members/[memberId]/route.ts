import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { MemberService } from "@/services/member.service";
import { UpdateMemberRoleSchema } from "@/schemas/members";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; memberId: string }> }
) {
  try {
    const user = await requireUser();
    const { id: workspaceId, memberId } = await params;

    const body = await req.json();
    const validated = UpdateMemberRoleSchema.parse(body);

    await MemberService.updateRole(workspaceId, user.id, memberId, validated.role);
    return NextResponse.json({ message: "Member role updated successfully" });
  } catch (error: any) {
    if (error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation error", details: error.errors },
        { status: 400 }
      );
    }
    const isForbidden = error.message.includes("Access denied") || error.message.includes("denied");
    const isConflict = error.message.includes("Cannot demote the last owner");
    const status = isConflict ? 400 : isForbidden ? 403 : 500;

    return NextResponse.json({ error: error.message }, { status });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; memberId: string }> }
) {
  try {
    const user = await requireUser();
    const { id: workspaceId, memberId } = await params;

    await MemberService.removeMember(workspaceId, user.id, memberId);
    return NextResponse.json({ message: "Member removed successfully" });
  } catch (error: any) {
    const isForbidden = error.message.includes("Access denied") || error.message.includes("Permission denied");
    const isConflict = error.message.includes("Cannot remove the last owner");
    const status = isConflict ? 400 : isForbidden ? 403 : 500;

    return NextResponse.json({ error: error.message }, { status });
  }
}

