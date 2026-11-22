"use client";

import { useEffect, useState } from "react";
import { WorkspaceWithRole } from "@/types/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CreateWorkspaceDialog } from "./create-workspace-dialog";
import { ChevronDown, Plus, Building2, Check } from "lucide-react";

export function WorkspaceSwitcher() {
  const [workspaces, setWorkspaces] = useState<WorkspaceWithRole[]>([]);
  const [currentWorkspace, setCurrentWorkspace] = useState<WorkspaceWithRole | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchWorkspaces() {
      try {
        const res = await fetch("/api/workspaces");
        if (res.ok) {
          const data = await res.json();
          const list: WorkspaceWithRole[] = data.workspaces || [];
          setWorkspaces(list);

          if (list.length > 0) {
            const savedId = localStorage.getItem("docuground_current_workspace_id");
            let active = list.find((w) => w.id === savedId);

            if (!active) {
              try {
                const savedObj = JSON.parse(localStorage.getItem("active_workspace") || "{}");
                active = list.find((w) => w.id === savedObj.id);
              } catch {
                // Ignore parse error
              }
            }

            // Fallback to first valid workspace if stale/missing
            if (!active) {
              active = list[0];
            }

            setCurrentWorkspace(active);
            localStorage.setItem("docuground_current_workspace_id", active.id);
            localStorage.setItem("active_workspace", JSON.stringify(active));
            window.dispatchEvent(new CustomEvent("workspace-changed", { detail: active }));
          } else {
            setCurrentWorkspace(null);
            localStorage.removeItem("docuground_current_workspace_id");
            localStorage.removeItem("active_workspace");
            window.dispatchEvent(new CustomEvent("workspace-changed", { detail: null }));
          }
        }
      } catch (err) {
        console.error("Failed to load workspaces", err);
      } finally {
        setLoading(false);
      }
    }
    fetchWorkspaces();
  }, []);

  const handleSelect = (ws: WorkspaceWithRole) => {
    setCurrentWorkspace(ws);
    localStorage.setItem("docuground_current_workspace_id", ws.id);
    localStorage.setItem("active_workspace", JSON.stringify(ws));
    setIsOpen(false);
    window.dispatchEvent(new CustomEvent("workspace-changed", { detail: ws }));
  };

  return (
    <>
      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex w-full items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-left shadow-sm transition hover:bg-accent"
        >
          <div className="flex items-center gap-2.5 truncate">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground text-xs font-semibold">
              {currentWorkspace ? currentWorkspace.name.charAt(0).toUpperCase() : "W"}
            </div>
            <div className="truncate">
              <div className="truncate text-xs font-semibold text-foreground">
                {currentWorkspace ? currentWorkspace.name : "Select Workspace"}
              </div>
              {currentWorkspace && (
                <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">
                  {currentWorkspace.currentUserRole}
                </div>
              )}
            </div>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground opacity-70" />
        </button>

        {isOpen && (
          <div className="absolute left-0 top-full z-40 mt-1.5 w-64 rounded-lg border border-border bg-card p-1 shadow-lg animate-in fade-in zoom-in-95">
            <div className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Workspaces ({workspaces.length})
            </div>

            <div className="max-h-56 overflow-y-auto space-y-0.5">
              {workspaces.map((ws) => {
                const isSelected = currentWorkspace?.id === ws.id;
                return (
                  <button
                    key={ws.id}
                    onClick={() => handleSelect(ws)}
                    className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs text-left transition hover:bg-accent"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="truncate font-medium text-foreground">
                        {ws.name}
                      </span>
                      <Badge variant="outline" className="text-[9px] px-1 py-0 font-mono">
                        {ws.currentUserRole}
                      </Badge>
                    </div>
                    {isSelected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                  </button>
                );
              })}

              {workspaces.length === 0 && !loading && (
                <div className="px-3 py-3 text-center text-xs text-muted-foreground">
                  No workspaces found. Create your first workspace below.
                </div>
              )}
            </div>

            <div className="mt-1 border-t border-border pt-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsOpen(false);
                  setShowCreateDialog(true);
                }}
                className="w-full justify-start text-xs font-medium text-primary hover:text-primary hover:bg-primary/10 h-8"
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Create New Workspace
              </Button>
            </div>
          </div>
        )}
      </div>

      <CreateWorkspaceDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onCreated={(newWs) => {
          setWorkspaces([...workspaces, newWs]);
          handleSelect(newWs);
        }}
      />
    </>
  );
}

