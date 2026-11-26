"use client";

import { useEffect, useState, useCallback } from "react";
import {
  ShieldCheck,
  Search,
  Filter,
  RefreshCw,
  Loader2,
  Calendar,
  FileText,
  User,
  Trash2,
  Sparkles,
  UserPlus,
  UserMinus,
  Settings,
  ChevronDown,
  Info,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuditLogEntry } from "@/types/audit";

export default function AuditTrailPage() {
  const [activeWorkspace, setActiveWorkspace] = useState<any>(null);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAction, setSelectedAction] = useState<string>("ALL");
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const fetchAuditLogs = useCallback(async (workspaceId: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/audit-logs?limit=100`);
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
      }
    } catch (err) {
      console.error("Failed to fetch audit logs", err);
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
          if (!active) active = list[0];
          setActiveWorkspace(active);
          fetchAuditLogs(active.id);
        } else {
          setActiveWorkspace(null);
          setLogs([]);
          setIsLoading(false);
        }
      })
      .catch(() => setIsLoading(false));

    const handleWorkspaceChanged = (e: any) => {
      if (e.detail) {
        setActiveWorkspace(e.detail);
        fetchAuditLogs(e.detail.id);
      } else {
        setActiveWorkspace(null);
        setLogs([]);
      }
    };

    window.addEventListener("workspace-changed", handleWorkspaceChanged);
    return () => window.removeEventListener("workspace-changed", handleWorkspaceChanged);
  }, [fetchAuditLogs]);

  const getActionBadge = (action: string) => {
    const formatted = action.replace(/_/g, " ");
    switch (action) {
      case "DOCUMENT_UPLOAD":
      case "DOCUMENT_UPLOAD_INITIATED":
        return (
          <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20 font-mono text-[10px] gap-1">
            <FileText className="h-3 w-3" />
            {formatted}
          </Badge>
        );
      case "DOCUMENT_PROCESSED":
        return (
          <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 font-mono text-[10px] gap-1">
            <Sparkles className="h-3 w-3" />
            {formatted}
          </Badge>
        );
      case "DOCUMENT_DELETE":
      case "MEMBER_REMOVED":
        return (
          <Badge className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20 font-mono text-[10px] gap-1">
            <Trash2 className="h-3 w-3" />
            {formatted}
          </Badge>
        );
      case "MEMBER_INVITED":
      case "MEMBER_INVITE":
        return (
          <Badge className="bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20 font-mono text-[10px] gap-1">
            <UserPlus className="h-3 w-3" />
            {formatted}
          </Badge>
        );
      case "ROLE_UPDATED":
      case "ROLE_UPDATE":
        return (
          <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 font-mono text-[10px] gap-1">
            <Settings className="h-3 w-3" />
            {formatted}
          </Badge>
        );
      case "CHAT_QUERY":
        return (
          <Badge className="bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20 font-mono text-[10px] gap-1">
            <Sparkles className="h-3 w-3" />
            {formatted}
          </Badge>
        );
      case "FEEDBACK_SUBMIT":
        return (
          <Badge className="bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20 font-mono text-[10px] gap-1">
            <ThumbsUp className="h-3 w-3" />
            {formatted}
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="font-mono text-[10px]">
            {formatted}
          </Badge>
        );
    }
  };

  const formatDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      });
    } catch {
      return iso;
    }
  };

  const filteredLogs = logs.filter((log) => {
    const matchesAction =
      selectedAction === "ALL" || log.action.toUpperCase().includes(selectedAction);

    const matchesSearch =
      !searchQuery ||
      log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.actorName && log.actorName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (log.actorEmail && log.actorEmail.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (log.resourceType && log.resourceType.toLowerCase().includes(searchQuery.toLowerCase())) ||
      JSON.stringify(log.metadata).toLowerCase().includes(searchQuery.toLowerCase());

    return matchesAction && matchesSearch;
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-primary" />
              Audit Trail & Governance
            </h1>
            <Badge variant="outline" className="text-xs font-mono">
              {activeWorkspace?.name || "Workspace"}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Immutable security ledger tracking document lifecycles, user access, and platform operations.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => activeWorkspace && fetchAuditLogs(activeWorkspace.id)}
          disabled={isLoading || !activeWorkspace}
          className="gap-2 h-9 text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
          Refresh Log
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by actor, action, or document filename..."
            className="pl-9 h-9 text-xs bg-card"
          />
        </div>

        <select
          value={selectedAction}
          onChange={(e) => setSelectedAction(e.target.value)}
          className="h-9 rounded-md border border-input bg-card px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
        >
          <option value="ALL">All Events ({logs.length})</option>
          <option value="DOCUMENT">Document Events</option>
          <option value="MEMBER">Member & Role Events</option>
          <option value="CHAT">Chat & Queries</option>
          <option value="FEEDBACK">Feedback Events</option>
        </select>
      </div>

      {/* Audit Log Table */}
      <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-muted-foreground uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4 font-semibold">Timestamp</th>
                <th className="py-3 px-4 font-semibold">Event / Action</th>
                <th className="py-3 px-4 font-semibold">Actor</th>
                <th className="py-3 px-4 font-semibold">Resource</th>
                <th className="py-3 px-4 text-right font-semibold">Payload</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-foreground">
              {isLoading && logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-primary" />
                    Loading workspace audit trail...
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-muted-foreground">
                    No matching audit records found.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const isExpanded = expandedLogId === log.id;
                  const hasMetadata = log.metadata && Object.keys(log.metadata).length > 0;

                  return (
                    <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                      <td className="py-3 px-4 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                        {formatDate(log.createdAt)}
                      </td>

                      <td className="py-3 px-4">
                        {getActionBadge(log.action)}
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="h-6 w-6 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-[10px] uppercase shrink-0">
                            {log.actorName
                              ? log.actorName.substring(0, 2)
                              : log.actorEmail
                              ? log.actorEmail.substring(0, 2)
                              : "SYS"}
                          </div>
                          <div className="truncate max-w-[150px]">
                            <div className="font-medium text-foreground text-xs truncate">
                              {log.actorName || log.actorEmail || "System Automation"}
                            </div>
                            {log.actorEmail && log.actorName && (
                              <div className="text-[10px] text-muted-foreground font-mono truncate">
                                {log.actorEmail}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-mono text-[11px] text-muted-foreground bg-muted/60 px-1.5 py-0.5 rounded border border-border/40">
                          {log.resourceType}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right">
                        {hasMetadata ? (
                          <div className="relative inline-block text-left">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                              className="h-7 px-2 text-[11px] font-mono gap-1 text-muted-foreground hover:text-foreground"
                            >
                              <Info className="h-3 w-3 text-primary" />
                              Details
                              <ChevronDown
                                className={`h-3 w-3 transition-transform ${
                                  isExpanded ? "rotate-180" : ""
                                }`}
                              />
                            </Button>

                            {isExpanded && (
                              <div className="absolute right-0 mt-1 z-20 w-80 p-3 rounded-lg border border-border bg-popover shadow-xl text-left text-xs">
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                                  Event Details
                                </div>
                                <pre className="p-2 rounded bg-muted/50 font-mono text-[11px] text-foreground overflow-x-auto whitespace-pre-wrap max-h-48">
                                  {JSON.stringify(log.metadata, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-muted-foreground italic">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

