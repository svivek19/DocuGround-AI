"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, ShieldCheck, Key, Clock, FileText, Sun, Moon, Laptop, Palette } from "lucide-react";

export default function WorkspaceSettingsPage() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [activeWorkspace, setActiveWorkspace] = useState<any>(null);

  useEffect(() => {
    setMounted(true);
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
        } else {
          setActiveWorkspace(null);
          localStorage.removeItem("active_workspace");
        }
      })
      .catch(() => {});

    const handleWorkspaceChanged = (e: any) => {
      if (e.detail) {
        setActiveWorkspace(e.detail);
      } else {
        setActiveWorkspace(null);
      }
    };

    window.addEventListener("workspace-changed", handleWorkspaceChanged);
    return () => {
      window.removeEventListener("workspace-changed", handleWorkspaceChanged);
    };
  }, []);

  return (
    <div className="space-y-8 animate-in fade-in duration-300 max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Workspace Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configuration, tenant metadata, and administrative security details for this workspace.
        </p>
      </div>

      {activeWorkspace ? (
        <div className="space-y-6">
          {/* General Metadata Card */}
          <Card className="border-border">
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                Workspace Metadata
              </CardTitle>
              <CardDescription className="text-xs">
                Unique identifier and slug used for tenant-isolated routing.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3 rounded-lg border border-border bg-muted/30">
                  <span className="text-muted-foreground block mb-1">Workspace Name</span>
                  <span className="font-semibold text-foreground text-sm">
                    {activeWorkspace.name}
                  </span>
                </div>

                <div className="p-3 rounded-lg border border-border bg-muted/30">
                  <span className="text-muted-foreground block mb-1">URL Slug</span>
                  <code className="font-mono text-primary font-semibold text-xs">
                    {activeWorkspace.slug}
                  </code>
                </div>

                <div className="p-3 rounded-lg border border-border bg-muted/30">
                  <span className="text-muted-foreground block mb-1">Workspace ID (UUID)</span>
                  <code className="font-mono text-[11px] text-muted-foreground select-all">
                    {activeWorkspace.id}
                  </code>
                </div>

                <div className="p-3 rounded-lg border border-border bg-muted/30">
                  <span className="text-muted-foreground block mb-1">Your Role</span>
                  <Badge variant="outline" className="font-medium text-xs mt-0.5">
                    {activeWorkspace.currentUserRole || "MEMBER"}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Security & Tenancy Info Card */}
          <Card className="border-border">
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                Security & Data Isolation
              </CardTitle>
              <CardDescription className="text-xs">
                How your workspace data is partitioned in the database and storage.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-muted-foreground">
              <div className="flex items-start gap-3 p-3 rounded-lg border border-border bg-muted/20">
                <Key className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-foreground">PostgreSQL Row-Level Security</div>
                  <p className="mt-0.5">
                    Every document record, query chunk, and membership check is scoped by <code>workspace_id</code>. Direct cross-workspace queries are rejected by PostgreSQL.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-lg border border-border bg-muted/20">
                <FileText className="h-4 w-4 text-purple-500 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-foreground">Private Storage Buckets</div>
                  <p className="mt-0.5">
                    Uploaded specifications and PDFs are stored under private paths prefixed with <code>{activeWorkspace.id}/</code>. Access requires pre-signed authorization.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Appearance & Global Theme Card */}
          <Card className="border-border">
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Palette className="h-4 w-4 text-primary" />
                Appearance & Theme Preferences
              </CardTitle>
              <CardDescription className="text-xs">
                Customize your visual theme across the DocuGround AI interface.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {mounted ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setTheme("light")}
                    className={`flex items-center gap-3 p-3 rounded-lg border text-xs font-medium transition ${
                      theme === "light"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border hover:bg-muted/50 text-foreground"
                    }`}
                  >
                    <Sun className="h-4 w-4 text-amber-500" />
                    <div className="text-left">
                      <div className="font-semibold">Light Mode</div>
                      <div className="text-[10px] text-muted-foreground">Crisp light aesthetics</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTheme("dark")}
                    className={`flex items-center gap-3 p-3 rounded-lg border text-xs font-medium transition ${
                      theme === "dark"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border hover:bg-muted/50 text-foreground"
                    }`}
                  >
                    <Moon className="h-4 w-4 text-blue-400" />
                    <div className="text-left">
                      <div className="font-semibold">Dark Mode</div>
                      <div className="text-[10px] text-muted-foreground">High contrast deep dark</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTheme("system")}
                    className={`flex items-center gap-3 p-3 rounded-lg border text-xs font-medium transition ${
                      theme === "system"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border hover:bg-muted/50 text-foreground"
                    }`}
                  >
                    <Laptop className="h-4 w-4 text-muted-foreground" />
                    <div className="text-left">
                      <div className="font-semibold">System Default</div>
                      <div className="text-[10px] text-muted-foreground">Sync with OS settings</div>
                    </div>
                  </button>
                </div>
              ) : (
                <div className="h-14 flex items-center justify-center text-xs text-muted-foreground">
                  Loading theme settings...
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="p-12 text-center border border-border rounded-xl bg-card">
          <p className="text-sm text-muted-foreground">
            Please create or select a workspace to view settings.
          </p>
        </div>
      )}
    </div>
  );
}

