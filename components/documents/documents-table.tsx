"use client";

import { useState } from "react";
import { DocumentItem, DocumentStatus } from "@/types/documents";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DocumentChunkDrawer } from "./document-chunk-drawer";
import {
  FileText,
  Search,
  Trash2,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertTriangle,
  FileCode,
  Loader2,
  RotateCcw,
  CheckSquare,
  Square,
  MinusSquare,
  Layers,
} from "lucide-react";

interface DocumentsTableProps {
  documents: DocumentItem[];
  isLoading: boolean;
  onRefresh: () => void;
  onDeleteDocument: (docId: string) => Promise<void>;
  onReprocessDocument?: (docId: string) => Promise<void>;
  onBulkDeleteDocuments?: (docIds: string[]) => Promise<void>;
  onBulkReprocessDocuments?: (docIds: string[]) => Promise<void>;
  userRole?: string;
  workspaceId?: string;
}

export function DocumentsTable({
  documents,
  isLoading,
  onRefresh,
  onDeleteDocument,
  onReprocessDocument,
  onBulkDeleteDocuments,
  onBulkReprocessDocuments,
  userRole = "MEMBER",
  workspaceId,
}: DocumentsTableProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reprocessingId, setReprocessingId] = useState<string | null>(null);
  const [inspectDoc, setInspectDoc] = useState<DocumentItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDoc, setConfirmDoc] = useState<DocumentItem | null>(null);
  const [showBulkDeleteDialog, setShowBulkDeleteDialog] = useState(false);
  const [isBulkActionLoading, setIsBulkActionLoading] = useState(false);

  const canDelete = userRole === "OWNER" || userRole === "ADMIN";
  const canReprocess = userRole === "OWNER" || userRole === "ADMIN" || userRole === "MEMBER";

  const filtered = documents.filter((doc) => {
    const matchesSearch = doc.filename.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = selectedStatus === "ALL" || doc.status === selectedStatus;
    return matchesSearch && matchesStatus;
  });

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((doc) => selectedIds.includes(doc.id));
  const someFilteredSelected =
    filtered.some((doc) => selectedIds.includes(doc.id)) && !allFilteredSelected;

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((d) => d.id));
    }
  };

  const toggleSelect = (docId: string) => {
    setSelectedIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleDeleteConfirmed = async () => {
    if (!confirmDoc) return;
    setActionError(null);
    setDeletingId(confirmDoc.id);
    try {
      await onDeleteDocument(confirmDoc.id);
      setSelectedIds((prev) => prev.filter((id) => id !== confirmDoc.id));
      setConfirmDoc(null);
    } catch (err: any) {
      setActionError(err.message || "Failed to delete document");
    } finally {
      setDeletingId(null);
    }
  };

  const handleBulkDeleteConfirmed = async () => {
    if (selectedIds.length === 0) return;
    setActionError(null);
    setIsBulkActionLoading(true);
    try {
      if (onBulkDeleteDocuments) {
        await onBulkDeleteDocuments(selectedIds);
      } else {
        // Fallback: sequential delete
        for (const id of selectedIds) {
          await onDeleteDocument(id);
        }
      }
      setSelectedIds([]);
      setShowBulkDeleteDialog(false);
    } catch (err: any) {
      setActionError(err.message || "Failed to delete selected documents");
    } finally {
      setIsBulkActionLoading(false);
    }
  };

  const handleReprocessSingle = async (docId: string) => {
    if (!onReprocessDocument) return;
    setActionError(null);
    setReprocessingId(docId);
    try {
      await onReprocessDocument(docId);
    } catch (err: any) {
      setActionError(err.message || "Failed to reprocess document");
    } finally {
      setReprocessingId(null);
    }
  };

  const handleBulkReprocess = async () => {
    if (selectedIds.length === 0) return;
    setActionError(null);
    setIsBulkActionLoading(true);
    try {
      if (onBulkReprocessDocuments) {
        await onBulkReprocessDocuments(selectedIds);
      } else if (onReprocessDocument) {
        for (const id of selectedIds) {
          await onReprocessDocument(id);
        }
      }
      setSelectedIds([]);
    } catch (err: any) {
      setActionError(err.message || "Failed to reprocess selected documents");
    } finally {
      setIsBulkActionLoading(false);
    }
  };

  const getStatusBadge = (status: DocumentStatus) => {
    switch (status) {
      case "COMPLETED":
        return (
          <Badge variant="outline" className="text-emerald-600 bg-emerald-50 border-emerald-200 gap-1 text-[11px]">
            <CheckCircle2 className="h-3 w-3" /> Ready
          </Badge>
        );
      case "PROCESSING":
        return (
          <Badge variant="outline" className="text-purple-600 bg-purple-50 border-purple-200 gap-1 text-[11px] animate-pulse">
            <Loader2 className="h-3 w-3 animate-spin" /> Processing
          </Badge>
        );
      case "QUEUED":
        return (
          <Badge variant="outline" className="text-amber-600 bg-amber-50 border-amber-200 gap-1 text-[11px]">
            <Clock className="h-3 w-3" /> Queued
          </Badge>
        );
      case "UPLOADED":
        return (
          <Badge variant="outline" className="text-blue-600 bg-blue-50 border-blue-200 gap-1 text-[11px]">
            Uploaded
          </Badge>
        );
      case "FAILED":
        return (
          <Badge variant="outline" className="text-destructive bg-destructive/10 border-destructive/20 gap-1 text-[11px]">
            <AlertTriangle className="h-3 w-3" /> Failed
          </Badge>
        );
      case "DELETING":
        return (
          <Badge variant="outline" className="text-muted-foreground bg-muted border-border gap-1 text-[11px]">
            Deleting
          </Badge>
        );
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString("en-US", {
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
        <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs animate-in fade-in">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search documents by name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="h-9 rounded-md border border-input bg-card px-3 text-xs text-foreground shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="ALL">All Statuses</option>
            <option value="COMPLETED">Ready</option>
            <option value="PROCESSING">Processing</option>
            <option value="QUEUED">Queued</option>
            <option value="UPLOADED">Uploaded</option>
            <option value="FAILED">Failed</option>
          </select>

          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isLoading}
            className="h-9 gap-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Bulk Actions Banner (appears when documents are selected) */}
      {selectedIds.length > 0 && (
        <div className="flex items-center justify-between p-3 rounded-xl border border-primary/20 bg-primary/5 text-xs animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <span className="font-semibold text-foreground">
              {selectedIds.length} {selectedIds.length === 1 ? "document" : "documents"} selected
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds([])}
              className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
            >
              Clear
            </Button>
          </div>

          <div className="flex items-center gap-2">
            {canReprocess && onReprocessDocument && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleBulkReprocess}
                disabled={isBulkActionLoading}
                className="h-7 text-xs gap-1.5"
              >
                {isBulkActionLoading ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <RotateCcw className="h-3 w-3" />
                )}
                Reprocess Selected
              </Button>
            )}

            {canDelete && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setShowBulkDeleteDialog(true)}
                disabled={isBulkActionLoading}
                className="h-7 text-xs gap-1.5"
              >
                <Trash2 className="h-3 w-3" />
                Delete Selected
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Table Container */}
      <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-muted-foreground uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4 w-10">
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    disabled={filtered.length === 0}
                    className="flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-50"
                    title={allFilteredSelected ? "Deselect all" : "Select all"}
                  >
                    {allFilteredSelected ? (
                      <CheckSquare className="h-4 w-4 text-primary" />
                    ) : someFilteredSelected ? (
                      <MinusSquare className="h-4 w-4 text-primary" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                </th>
                <th className="py-3 px-4 font-semibold">Document Name</th>
                <th className="py-3 px-4 font-semibold">Size</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Date Added</th>
                <th className="py-3 px-4 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 text-foreground">
              {isLoading && documents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted-foreground">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-primary" />
                    Loading documents...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-muted-foreground">
                    <div className="max-w-xs mx-auto space-y-1.5">
                      <FileText className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                      <div className="font-semibold text-foreground text-sm">No documents found</div>
                      <p className="text-xs">
                        {searchQuery || selectedStatus !== "ALL"
                          ? "Try clearing your filters or search keywords."
                          : "Upload your first technical specification or guide using the dropzone above."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((doc) => {
                  const isSelected = selectedIds.includes(doc.id);
                  return (
                    <tr
                      key={doc.id}
                      className={`transition-colors ${
                        isSelected ? "bg-primary/5 hover:bg-primary/10" : "hover:bg-muted/30"
                      }`}
                    >
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => toggleSelect(doc.id)}
                          className="flex items-center justify-center text-muted-foreground hover:text-foreground"
                        >
                          {isSelected ? (
                            <CheckSquare className="h-4 w-4 text-primary" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setInspectDoc(doc)}
                          className="flex items-center gap-2.5 max-w-sm truncate text-left group hover:text-primary transition-colors"
                        >
                          {doc.filename.endsWith(".pdf") ? (
                            <FileText className="h-4 w-4 text-red-500 shrink-0" />
                          ) : (
                            <FileCode className="h-4 w-4 text-blue-500 shrink-0" />
                          )}
                          <span
                            className="font-medium truncate text-foreground group-hover:text-primary transition-colors"
                            title="Click to inspect vector chunks"
                          >
                            {doc.filename}
                          </span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-muted-foreground font-mono">
                        {formatFileSize(doc.fileSize)}
                      </td>
                      <td className="py-3 px-4">{getStatusBadge(doc.status)}</td>
                      <td className="py-3 px-4 text-muted-foreground">
                        {formatDate(doc.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setInspectDoc(doc)}
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-primary"
                            title="Inspect vector chunks"
                          >
                            <Layers className="h-3.5 w-3.5" />
                          </Button>

                          {canReprocess && onReprocessDocument && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleReprocessSingle(doc.id)}
                              disabled={
                                reprocessingId === doc.id ||
                                doc.status === "PROCESSING" ||
                                doc.status === "DELETING"
                              }
                              className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                              title="Reprocess embeddings"
                            >
                              {reprocessingId === doc.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                              ) : (
                                <RotateCcw className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          )}

                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmDoc(doc)}
                              disabled={deletingId === doc.id || doc.status === "DELETING"}
                              className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                              title="Delete document"
                            >
                              {deletingId === doc.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Single Delete Confirmation */}
      <ConfirmDialog
        open={!!confirmDoc}
        onOpenChange={(open) => !open && setConfirmDoc(null)}
        title="Delete Document"
        description={`Are you sure you want to delete "${confirmDoc?.filename}"? This will permanently remove all text chunks, vector embeddings, and storage files. This action cannot be undone.`}
        confirmText="Delete Document"
        variant="destructive"
        isLoading={deletingId === confirmDoc?.id}
        onConfirm={handleDeleteConfirmed}
      />

      {/* Bulk Delete Confirmation */}
      <ConfirmDialog
        open={showBulkDeleteDialog}
        onOpenChange={(open) => !open && setShowBulkDeleteDialog(false)}
        title={`Delete ${selectedIds.length} Documents`}
        description={`Are you sure you want to permanently delete ${selectedIds.length} selected documents? All associated text chunks, embeddings, and storage files will be removed. This action cannot be undone.`}
        confirmText={`Delete ${selectedIds.length} Documents`}
        variant="destructive"
        isLoading={isBulkActionLoading}
        onConfirm={handleBulkDeleteConfirmed}
      />

      {/* Vector Chunk Inspector Drawer */}
      <DocumentChunkDrawer
        open={!!inspectDoc}
        onClose={() => setInspectDoc(null)}
        workspaceId={workspaceId || (inspectDoc ? inspectDoc.workspaceId : "")}
        document={inspectDoc}
      />
    </div>
  );
}
