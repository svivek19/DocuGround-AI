"use client";

import { useEffect, useState, useCallback } from "react";
import { DocumentUploadDropzone } from "@/components/documents/document-upload-dropzone";
import { DocumentsTable } from "@/components/documents/documents-table";
import { DocumentItem } from "@/types/documents";
import { Badge } from "@/components/ui/badge";
import { Files, ShieldCheck } from "lucide-react";

export default function DocumentsPage() {
  const [activeWorkspace, setActiveWorkspace] = useState<any>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch documents for the active workspace
  const fetchDocuments = useCallback(async (workspaceId: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/documents`);
      if (res.ok) {
        const data = await res.json();
        setDocuments(data.items || []);
      }
    } catch {
      // Fallback empty list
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
          fetchDocuments(active.id);
        } else {
          setActiveWorkspace(null);
          setDocuments([]);
          localStorage.removeItem("active_workspace");
          setIsLoading(false);
        }
      })
      .catch(() => setIsLoading(false));

    const handleWorkspaceChanged = (e: any) => {
      if (e.detail) {
        setActiveWorkspace(e.detail);
        fetchDocuments(e.detail.id);
      } else {
        setActiveWorkspace(null);
        setDocuments([]);
      }
    };

    window.addEventListener("workspace-changed", handleWorkspaceChanged);
    return () => {
      window.removeEventListener("workspace-changed", handleWorkspaceChanged);
    };
  }, [fetchDocuments]);

  const handleDeleteDocument = async (docId: string) => {
    if (!activeWorkspace) return;
    const res = await fetch(`/api/workspaces/${activeWorkspace.id}/documents/${docId}`, {
      method: "DELETE",
    });

    if (res.ok) {
      // Optimistic update
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
    } else {
      const err = await res.json();
      throw new Error(err.error || "Failed to delete document");
    }
  };

  const handleReprocessDocument = async (docId: string) => {
    if (!activeWorkspace) return;
    const res = await fetch(
      `/api/workspaces/${activeWorkspace.id}/documents/${docId}/reprocess`,
      { method: "POST" }
    );

    if (res.ok) {
      // Refresh documents
      fetchDocuments(activeWorkspace.id);
    } else {
      const err = await res.json();
      throw new Error(err.error || "Failed to reprocess document");
    }
  };

  const handleBulkDelete = async (docIds: string[]) => {
    if (!activeWorkspace || docIds.length === 0) return;
    for (const docId of docIds) {
      await fetch(`/api/workspaces/${activeWorkspace.id}/documents/${docId}`, {
        method: "DELETE",
      });
    }
    setDocuments((prev) => prev.filter((d) => !docIds.includes(d.id)));
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Document Library
            </h1>
            <Badge variant="outline" className="text-xs font-mono">
              {activeWorkspace?.name || "Workspace"}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Upload and manage engineering documentation, specifications, and architecture decision records.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground self-start sm:self-auto">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          <span>Workspace Scoped Storage</span>
        </div>
      </div>

      {activeWorkspace ? (
        <>
          {/* Upload Dropzone Section */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Add New Documentation</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Files are stored in private bucket storage and queued for grounded semantic search.
                </p>
              </div>
            </div>

            <DocumentUploadDropzone
              workspaceId={activeWorkspace.id}
              onUploadComplete={() => fetchDocuments(activeWorkspace.id)}
            />
          </div>

          {/* Documents Table Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
                <Files className="h-4 w-4 text-primary" />
                All Documents ({documents.length})
              </h3>
            </div>

            <DocumentsTable
              documents={documents}
              isLoading={isLoading}
              workspaceId={activeWorkspace.id}
              onRefresh={() => fetchDocuments(activeWorkspace.id)}
              onDeleteDocument={handleDeleteDocument}
              onReprocessDocument={handleReprocessDocument}
              onBulkDeleteDocuments={handleBulkDelete}
              userRole={activeWorkspace.currentUserRole}
            />
          </div>
        </>
      ) : (
        <div className="p-12 text-center border border-border rounded-xl bg-card">
          <p className="text-sm text-muted-foreground">
            Please create or select a workspace to view and upload documents.
          </p>
        </div>
      )}
    </div>
  );
}

