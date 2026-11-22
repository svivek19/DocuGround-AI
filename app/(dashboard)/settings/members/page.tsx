"use client";

import { useEffect, useState, useCallback } from "react";
import { MembersTable } from "@/components/workspace/members-table";
import { InviteMemberDialog } from "@/components/workspace/invite-member-dialog";
import { WorkspaceMemberDetail } from "@/types/documents";
import { WorkspaceRole } from "@/types/auth";
import { Badge } from "@/components/ui/badge";
import { Users, ShieldCheck, AlertCircle } from "lucide-react";

export default function MembersSettingsPage() {
  const [activeWorkspace, setActiveWorkspace] = useState<any>(null);
  const [members, setMembers] = useState<WorkspaceMemberDetail[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchMembers = useCallback(async (workspaceId: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/members`);
      if (res.ok) {
        const data = await res.json();
        setMembers(data.members || []);
      }
    } catch {
      // Continue
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/workspaces")
      .then((res) => res.json())
      .then((data) => {
        const list = data.workspaces || [];
        if (list.length > 0) {
          let active = null;
          const saved = localStorage.getItem("active_workspace");
          if (saved) {
            try {
              const parsed = JSON.parse(saved);
              active = list.find((w: any) => w.id === parsed.id);
            } catch {
              // Ignore
            }
          }
          if (!active) {
            active = list[0];
          }
          setActiveWorkspace(active);
          localStorage.setItem("active_workspace", JSON.stringify(active));
          fetchMembers(active.id);
        } else {
          setActiveWorkspace(null);
          setMembers([]);
          localStorage.removeItem("active_workspace");
          setIsLoading(false);
        }
      })
      .catch(() => setIsLoading(false));

    const handleWorkspaceChanged = (e: any) => {
      if (e.detail) {
        setActiveWorkspace(e.detail);
        fetchMembers(e.detail.id);
      } else {
        setActiveWorkspace(null);
        setMembers([]);
      }
    };

    window.addEventListener("workspace-changed", handleWorkspaceChanged);
    return () => {
      window.removeEventListener("workspace-changed", handleWorkspaceChanged);
    };
  }, [fetchMembers]);

  const handleUpdateRole = async (memberId: string, newRole: WorkspaceRole) => {
    if (!activeWorkspace) return;
    const res = await fetch(`/api/workspaces/${activeWorkspace.id}/members/${memberId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to update role");
    }

    // Refresh list
    fetchMembers(activeWorkspace.id);
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!activeWorkspace) return;
    const res = await fetch(`/api/workspaces/${activeWorkspace.id}/members/${memberId}`, {
      method: "DELETE",
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to remove member");
    }

    fetchMembers(activeWorkspace.id);
  };

  const canInvite =
    activeWorkspace?.currentUserRole === "OWNER" || activeWorkspace?.currentUserRole === "ADMIN";

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Team & Roles
            </h1>
            <Badge variant="outline" className="text-xs font-mono">
              {activeWorkspace?.name || "Workspace"}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Manage collaborators, assign role permissions, and protect workspace ownership.
          </p>
        </div>

        {activeWorkspace && canInvite && (
          <div className="self-start sm:self-auto">
            <InviteMemberDialog
              workspaceId={activeWorkspace.id}
              onMemberInvited={() => fetchMembers(activeWorkspace.id)}
            />
          </div>
        )}
      </div>

      {/* Security Banner */}
      <div className="flex items-center gap-3 p-4 rounded-xl border border-border bg-card shadow-sm text-xs text-muted-foreground">
        <ShieldCheck className="h-5 w-5 text-emerald-500 shrink-0" />
        <div className="space-y-0.5">
          <span className="font-semibold text-foreground">Last-Owner Protection Active:</span>
          <p>
            The final owner of a workspace cannot be demoted or removed to ensure workspace ownership is never orphaned.
          </p>
        </div>
      </div>

      {activeWorkspace ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              Active Workspace Members ({members.length})
            </h3>
          </div>

          <MembersTable
            members={members}
            isLoading={isLoading}
            onUpdateRole={handleUpdateRole}
            onRemoveMember={handleRemoveMember}
            actorRole={activeWorkspace.currentUserRole}
          />
        </div>
      ) : (
        <div className="p-12 text-center border border-border rounded-xl bg-card">
          <p className="text-sm text-muted-foreground">
            Please create or select a workspace to view team members.
          </p>
        </div>
      )}
    </div>
  );
}

