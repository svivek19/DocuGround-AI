"use client";

import { useState } from "react";
import { WorkspaceMemberDetail } from "@/types/documents";
import { WorkspaceRole } from "@/types/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  ShieldAlert,
  UserCheck,
  UserX,
  Loader2,
  Crown,
  Shield,
  User,
  Eye,
} from "lucide-react";

interface MembersTableProps {
  members: WorkspaceMemberDetail[];
  isLoading: boolean;
  onUpdateRole: (memberId: string, newRole: WorkspaceRole) => Promise<void>;
  onRemoveMember: (memberId: string) => Promise<void>;
  actorRole?: WorkspaceRole;
  currentUserId?: string;
}

export function MembersTable({
  members,
  isLoading,
  onUpdateRole,
  onRemoveMember,
  actorRole = "MEMBER",
  currentUserId,
}: MembersTableProps) {
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmMember, setConfirmMember] = useState<WorkspaceMemberDetail | null>(null);

  const canManageMembers = actorRole === "OWNER" || actorRole === "ADMIN";
  const ownerCount = members.filter((m) => m.role === "OWNER").length;

  const getRoleIcon = (role: WorkspaceRole) => {
    switch (role) {
      case "OWNER":
        return <Crown className="h-3 w-3 text-amber-500" />;
      case "ADMIN":
        return <Shield className="h-3 w-3 text-primary" />;
      case "MEMBER":
        return <User className="h-3 w-3 text-muted-foreground" />;
      case "VIEWER":
        return <Eye className="h-3 w-3 text-muted-foreground" />;
    }
  };

  const handleRoleChange = async (memberId: string, newRole: WorkspaceRole) => {
    setActionError(null);
    setUpdatingId(memberId);
    try {
      await onUpdateRole(memberId, newRole);
    } catch (err: any) {
      setActionError(err.message || "Failed to update member role");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRemoveClick = (member: WorkspaceMemberDetail) => {
    setActionError(null);
    setConfirmMember(member);
  };

  const handleRemoveConfirmed = async () => {
    if (!confirmMember) return;
    setActionError(null);
    setRemovingId(confirmMember.id);
    try {
      await onRemoveMember(confirmMember.id);
      setConfirmMember(null);
    } catch (err: any) {
      setActionError(err.message || "Failed to remove member");
    } finally {
      setRemovingId(null);
    }
  };

  const formatDate = (isoString: string) => {
    try {
      return new Date(isoString).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="space-y-4">
      {actionError && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-muted-foreground uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4 font-semibold">User</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Joined Date</th>
                {canManageMembers && (
                  <th className="py-3 px-4 text-right font-semibold">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-foreground">
              {isLoading && members.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-primary" />
                    Loading workspace members...
                  </td>
                </tr>
              ) : members.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-muted-foreground">
                    No members found in this workspace.
                  </td>
                </tr>
              ) : (
                members.map((member) => {
                  const isOwner = member.role === "OWNER";
                  const canEditThisMember =
                    actorRole === "OWNER" ||
                    (actorRole === "ADMIN" && member.role !== "OWNER" && member.role !== "ADMIN");

                  return (
                    <tr key={member.id} className="hover:bg-muted/30 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs uppercase shrink-0">
                            {member.user.fullName
                              ? member.user.fullName.substring(0, 2)
                              : member.user.email.substring(0, 2)}
                          </div>
                          <div className="truncate text-left">
                            <div className="font-semibold text-foreground text-xs flex items-center gap-1.5">
                              <span>{member.user.fullName || member.user.email.split("@")[0]}</span>
                              {member.userId === currentUserId && (
                                <Badge variant="secondary" className="text-[10px] py-0 px-1 font-mono">
                                  You
                                </Badge>
                              )}
                            </div>
                            <div className="text-[11px] text-muted-foreground font-mono">
                              {member.user.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        {canEditThisMember ? (
                          <select
                            value={member.role}
                            onChange={(e) =>
                              handleRoleChange(member.id, e.target.value as WorkspaceRole)
                            }
                            disabled={updatingId === member.id}
                            className="h-8 rounded border border-input bg-card px-2 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                          >
                            {actorRole === "OWNER" && <option value="OWNER">Owner</option>}
                            <option value="ADMIN">Admin</option>
                            <option value="MEMBER">Member</option>
                            <option value="VIEWER">Viewer</option>
                          </select>
                        ) : (
                          <Badge variant="outline" className="gap-1 font-medium text-[11px]">
                            {getRoleIcon(member.role)}
                            {member.role}
                          </Badge>
                        )}
                      </td>

                      <td className="py-3 px-4 text-muted-foreground">
                        {formatDate(member.joinedAt)}
                      </td>

                      {canManageMembers && (
                        <td className="py-3 px-4 text-right">
                          {member.role === "OWNER" && ownerCount <= 1 ? (
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-md select-none"
                              title="Workspaces require at least one owner. Promote another member to Owner before removing."
                            >
                              <Crown className="h-3 w-3" />
                              Sole Owner
                            </span>
                          ) : canEditThisMember || member.userId === currentUserId ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRemoveClick(member)}
                              disabled={removingId === member.id}
                              className="h-8 text-xs text-muted-foreground hover:text-destructive gap-1 px-2"
                              title={member.userId === currentUserId ? "Leave workspace" : "Remove member"}
                            >
                              {removingId === member.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <UserX className="h-3.5 w-3.5" />
                              )}
                              <span>{member.userId === currentUserId ? "Leave" : "Remove"}</span>
                            </Button>
                          ) : (
                            <span className="text-[11px] text-muted-foreground italic">Protected</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={!!confirmMember}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmMember(null);
            setActionError(null);
          }
        }}
        title={
          confirmMember?.userId === currentUserId
            ? "Leave Workspace"
            : "Remove Team Member"
        }
        description={
          confirmMember?.role === "OWNER" && ownerCount <= 1
            ? "This member is the last Owner of the workspace. Workspaces must have at least one owner. Please promote another member to Owner before leaving or removing this account."
            : confirmMember?.userId === currentUserId
            ? "Are you sure you want to leave this workspace? You will immediately lose access to all documents, knowledge bases, and workspace activities."
            : `Are you sure you want to remove ${
                confirmMember?.user.fullName || confirmMember?.user.email
              } from this workspace? They will immediately lose access to all workspace resources and document search.`
        }
        confirmText={
          confirmMember?.userId === currentUserId
            ? "Leave Workspace"
            : "Remove Member"
        }
        variant="destructive"
        error={
          actionError ||
          (confirmMember?.role === "OWNER" && ownerCount <= 1
            ? "Action rejected: Cannot remove the last owner of the workspace"
            : null)
        }
        isLoading={removingId === confirmMember?.id}
        onConfirm={
          confirmMember?.role === "OWNER" && ownerCount <= 1
            ? () => {}
            : handleRemoveConfirmed
        }
      />
    </div>
  );
}

