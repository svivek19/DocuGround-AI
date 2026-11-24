"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserPlus, Loader2, AlertCircle } from "lucide-react";

interface InviteMemberDialogProps {
  workspaceId: string;
  onMemberInvited: () => void;
}

export function InviteMemberDialog({
  workspaceId,
  onMemberInvited,
}: InviteMemberDialogProps) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"ADMIN" | "MEMBER" | "VIEWER">("MEMBER");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !workspaceId) return;

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.details?.fieldErrors) {
          const first = Object.values(data.details.fieldErrors).flat()[0] as string;
          throw new Error(first || data.error || "Failed to invite member");
        }
        throw new Error(data.error || "Failed to invite member");
      }

      setOpen(false);
      setEmail("");
      setRole("MEMBER");
      onMemberInvited();
    } catch (err: any) {
      setError(err.message || "Failed to invite member");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <Button
        size="sm"
        onClick={() => setOpen(true)}
        className="gap-2 text-xs font-medium"
      >
        <UserPlus className="h-3.5 w-3.5" />
        Invite Teammate
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-semibold text-foreground">Invite to Workspace</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Send an invitation to a colleague to collaborate in this workspace.
            </p>
          </div>

          <form onSubmit={handleInvite} className="space-y-4 pt-1">
            {error && (
              <div className="flex items-center gap-2 p-3 rounded-md bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">Email Address</label>
              <Input
                type="email"
                placeholder="colleague@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="text-xs h-9"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">Assigned Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as any)}
                className="w-full h-9 rounded-md border border-input bg-card px-3 text-xs text-foreground shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="MEMBER">Member (Upload and query docs)</option>
                <option value="ADMIN">Admin (Manage members & workspace docs)</option>
                <option value="VIEWER">Viewer (Read-only search)</option>
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOpen(false)}
                disabled={isLoading}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isLoading} className="text-xs gap-1.5">
                {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Send Invitation
              </Button>
            </div>
          </form>
        </div>
      </Dialog>
    </>
  );
}
