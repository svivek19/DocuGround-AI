import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { MemberService } from "@/services/member.service";
import { InviteMemberSchema } from "@/schemas/members";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id: workspaceId } = await params;

    const members = await MemberService.listMembers(workspaceId, user.id);
    return NextResponse.json({ members });
  } catch (error: any) {
    const status = error.message.includes("Access denied") ? 403 : 500;
    return NextResponse.json({ error: error.message }, { status });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id: workspaceId } = await params;

    const body = await req.json();
    const validated = InviteMemberSchema.parse(body);

    const result = await MemberService.inviteMember(workspaceId, user.id, validated);
    return NextResponse.json(
      { message: "Member invited successfully", memberId: result.memberId },
      { status: 201 }
    );
  } catch (error: any) {
    if (error.name === "ZodError") {
      return NextResponse.json(
        { error: "Validation error", details: error.errors },
        { status: 400 }
      );
    }
    const status = error.message.includes("Access denied") || error.message.includes("privileges")
      ? 403
      : error.message.includes("already a member")
      ? 409
      : 500;

    return NextResponse.json({ error: error.message }, { status });
  }
}

