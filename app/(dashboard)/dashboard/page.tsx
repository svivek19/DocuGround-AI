"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Database, KeyRound, Server, ArrowRight } from "lucide-react";
import Link from "next/link";

export default function DashboardPage() {
  const [activeWorkspace, setActiveWorkspace] = useState<any>(null);

  useEffect(() => {
    const handleWorkspaceChanged = (e: any) => {
      setActiveWorkspace(e.detail);
    };

    window.addEventListener("workspace-changed", handleWorkspaceChanged);
    return () => {
      window.removeEventListener("workspace-changed", handleWorkspaceChanged);
    };
  }, []);

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Workspace Overview
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tenant-isolated engineering workspace with database-enforced RBAC and cryptographic session verification.
        </p>
      </div>

      {/* Status Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase tracking-wider font-semibold">
              Tenancy Boundary
            </CardDescription>
            <CardTitle className="text-lg flex items-center justify-between">
              <span>Row-Level Security</span>
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Workspaces isolate data at PostgreSQL query layer.
            </p>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase tracking-wider font-semibold">
              Identity Provider
            </CardDescription>
            <CardTitle className="text-lg flex items-center justify-between">
              <span>Clerk Auth</span>
              <KeyRound className="h-4 w-4 text-primary" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Durable UUID mapped to Clerk user ID via session tokens.
            </p>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase tracking-wider font-semibold">
              Storage & Vectors
            </CardDescription>
            <CardTitle className="text-lg flex items-center justify-between">
              <span>pgvector Ready</span>
              <Database className="h-4 w-4 text-purple-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Supabase PostgreSQL vector extension configured.
            </p>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase tracking-wider font-semibold">
              API Health
            </CardDescription>
            <CardTitle className="text-lg flex items-center justify-between">
              <span>Online</span>
              <Server className="h-4 w-4 text-emerald-500" />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Next.js 14 Route Handlers operational.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Role Matrix Overview */}
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Role-Based Access Control (RBAC) Architecture
          </CardTitle>
          <CardDescription className="text-xs">
            Permissions are checked on every server mutation and database query.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border text-muted-foreground uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Read Docs</th>
                  <th className="py-2.5 px-3">Upload Docs</th>
                  <th className="py-2.5 px-3">Delete Docs</th>
                  <th className="py-2.5 px-3">Manage Members</th>
                  <th className="py-2.5 px-3">Workspace Settings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50 text-foreground">
                <tr>
                  <td className="py-2.5 px-3 font-semibold text-primary">OWNER</td>
                  <td className="py-2.5 px-3 text-emerald-600">✓ Granted</td>
                  <td className="py-2.5 px-3 text-emerald-600">✓ Granted</td>
                  <td className="py-2.5 px-3 text-emerald-600">✓ Granted</td>
                  <td className="py-2.5 px-3 text-emerald-600">✓ All Roles</td>
                  <td className="py-2.5 px-3 text-emerald-600">✓ Full Control</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-semibold">ADMIN</td>
                  <td className="py-2.5 px-3 text-emerald-600">✓ Granted</td>
                  <td className="py-2.5 px-3 text-emerald-600">✓ Granted</td>
                  <td className="py-2.5 px-3 text-emerald-600">✓ Granted</td>
                  <td className="py-2.5 px-3 text-emerald-600">✓ Member/Viewer</td>
                  <td className="py-2.5 px-3 text-amber-600">⚠️ Limited</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-semibold">MEMBER</td>
                  <td className="py-2.5 px-3 text-emerald-600">✓ Granted</td>
                  <td className="py-2.5 px-3 text-emerald-600">✓ Granted</td>
                  <td className="py-2.5 px-3 text-muted-foreground">✗ Denied</td>
                  <td className="py-2.5 px-3 text-muted-foreground">✗ Denied</td>
                  <td className="py-2.5 px-3 text-muted-foreground">✗ Denied</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-semibold">VIEWER</td>
                  <td className="py-2.5 px-3 text-emerald-600">✓ Granted</td>
                  <td className="py-2.5 px-3 text-muted-foreground">✗ Denied</td>
                  <td className="py-2.5 px-3 text-muted-foreground">✗ Denied</td>
                  <td className="py-2.5 px-3 text-muted-foreground">✗ Denied</td>
                  <td className="py-2.5 px-3 text-muted-foreground">✗ Denied</td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Knowledge Base Navigation */}
      <div className="rounded-lg border border-border bg-card p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <Badge variant="outline" className="text-xs mb-2">Knowledge Base</Badge>
          <h3 className="text-base font-semibold text-foreground">
            Document Management & Engineering Intelligence
          </h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-xl">
            Upload technical specifications, architectural decision records, and API contracts to enable verified RAG citations.
          </p>
        </div>
        <Link href="/documents">
          <Button className="shrink-0">
            Go to Documents <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </Link>
      </div>
    </div>
  );
}

