"use client";

import { useState, useRef } from "react";
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  FileCode,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface DocumentUploadDropzoneProps {
  workspaceId: string;
  onUploadComplete?: () => void;
}

interface QueuedFile {
  id: string;
  file: File;
  status: "idle" | "uploading" | "success" | "error";
  errorMessage?: string;
  progress: number;
}

const ALLOWED_EXTENSIONS = [".pdf", ".md", ".txt"];
const MAX_SIZE_MB = 25;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

export function DocumentUploadDropzone({
  workspaceId,
  onUploadComplete,
}: DocumentUploadDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [fileQueue, setFileQueue] = useState<QueuedFile[]>([]);
  const [isOverallUploading, setIsOverallUploading] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFile = (file: File): string | null => {
    const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return `Unsupported format '${ext}'. Allowed: PDF, Markdown (.md), Text (.txt).`;
    }
    if (file.size > MAX_SIZE_BYTES) {
      return `Exceeds ${MAX_SIZE_MB}MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`;
    }
    if (file.size === 0) {
      return "File is empty (0 bytes).";
    }
    return null;
  };

  const handleFilesAdded = (files: FileList | File[]) => {
    setGlobalError(null);
    const newItems: QueuedFile[] = [];

    Array.from(files).forEach((file) => {
      // Check if already in queue by name and size
      const exists = fileQueue.some(
        (q) => q.file.name === file.name && q.file.size === file.size
      );
      if (!exists) {
        const error = validateFile(file);
        newItems.push({
          id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
          file,
          status: error ? "error" : "idle",
          errorMessage: error ?? undefined,
          progress: 0,
        });
      }
    });

    if (newItems.length > 0) {
      setFileQueue((prev) => [...prev, ...newItems]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesAdded(e.dataTransfer.files);
    }
  };

  const removeFile = (id: string) => {
    setFileQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const clearQueue = () => {
    setFileQueue([]);
    setGlobalError(null);
  };

  const determineMimeType = (file: File): string => {
    if (file.type) return file.type;
    const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
    if (ext === ".pdf") return "application/pdf";
    if (ext === ".md") return "text/markdown";
    return "text/plain";
  };

  const uploadSingleFile = async (item: QueuedFile) => {
    const file = item.file;
    const mimeType = determineMimeType(file);

    // 1. Initiate upload via server API to get pre-signed upload URL and metadata record
    const initRes = await fetch(`/api/workspaces/${workspaceId}/documents/upload`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: file.name,
        mimeType,
        fileSize: file.size,
      }),
    });

    if (!initRes.ok) {
      const errorData = await initRes.json();
      throw new Error(errorData.error || "Failed to initiate document upload");
    }

    const { document, uploadUrl } = await initRes.json();

    // 2. Direct upload to storage bucket
    const uploadRes = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": mimeType },
      body: file,
    });

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      throw new Error(`Storage transfer failed: ${errText || uploadRes.statusText}`);
    }

    // 3. Confirm completion and trigger asynchronous ingestion pipeline
    const completeRes = await fetch(`/api/workspaces/${workspaceId}/documents/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        documentId: document.id,
      }),
    });

    if (!completeRes.ok) {
      const errData = await completeRes.json();
      throw new Error(errData.error || "Failed to confirm upload completion");
    }
  };

  const executeAllUploads = async () => {
    if (!workspaceId || fileQueue.length === 0) return;

    const pending = fileQueue.filter((q) => q.status === "idle");
    if (pending.length === 0) return;

    setIsOverallUploading(true);
    setGlobalError(null);

    let completedCount = 0;

    // Process files sequentially to maintain order and clean progress
    for (const item of pending) {
      setFileQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: "uploading", progress: 30 } : q))
      );

      try {
        await uploadSingleFile(item);
        completedCount++;

        setFileQueue((prev) =>
          prev.map((q) =>
            q.id === item.id ? { ...q, status: "success", progress: 100 } : q
          )
        );

        if (onUploadComplete) {
          onUploadComplete();
        }
      } catch (err: any) {
        setFileQueue((prev) =>
          prev.map((q) =>
            q.id === item.id
              ? { ...q, status: "error", errorMessage: err.message || "Upload failed" }
              : q
          )
        );
      }
    }

    setIsOverallUploading(false);

    // Auto-clean succeeded files after 4 seconds
    setTimeout(() => {
      setFileQueue((prev) => prev.filter((q) => q.status !== "success"));
    }, 4000);
  };

  const idleCount = fileQueue.filter((q) => q.status === "idle").length;
  const successCount = fileQueue.filter((q) => q.status === "success").length;
  const errorCount = fileQueue.filter((q) => q.status === "error").length;

  return (
    <div className="space-y-4">
      {/* Drag & Drop Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !isOverallUploading && fileInputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-xl p-6 sm:p-8 text-center cursor-pointer transition-colors ${
          isDragging
            ? "border-primary bg-primary/5"
            : "border-border hover:border-primary/50 hover:bg-muted/30"
        } ${isOverallUploading ? "pointer-events-none opacity-80" : ""}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.md,.txt"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              handleFilesAdded(e.target.files);
              e.target.value = ""; // Reset so same file can be selected again if removed
            }
          }}
        />

        <div className="flex flex-col items-center justify-center space-y-2">
          <div className="h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
            {isOverallUploading ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : (
              <UploadCloud className="h-6 w-6" />
            )}
          </div>

          <div className="text-sm font-semibold text-foreground">
            {isOverallUploading
              ? "Uploading and queueing documents..."
              : "Click to upload or drag and drop multiple files"}
          </div>

          <p className="text-xs text-muted-foreground max-w-sm">
            Supported formats: <span className="font-medium text-foreground">PDF</span>,{" "}
            <span className="font-medium text-foreground">Markdown (.md)</span>, or{" "}
            <span className="font-medium text-foreground">Text (.txt)</span> (up to 25 MB each)
          </p>
        </div>
      </div>

      {/* Global Error Banner */}
      {globalError && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{globalError}</span>
        </div>
      )}

      {/* File Queue List */}
      {fileQueue.length > 0 && (
        <div className="rounded-xl border border-border bg-card shadow-sm p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-foreground">
                Upload Queue ({fileQueue.length} {fileQueue.length === 1 ? "file" : "files"})
              </span>
              {idleCount > 0 && (
                <Badge variant="outline" className="text-[10px] text-muted-foreground">
                  {idleCount} ready
                </Badge>
              )}
              {successCount > 0 && (
                <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-300 bg-emerald-50">
                  {successCount} uploaded
                </Badge>
              )}
              {errorCount > 0 && (
                <Badge variant="outline" className="text-[10px] text-destructive border-destructive/30 bg-destructive/10">
                  {errorCount} failed
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-2">
              {!isOverallUploading && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearQueue}
                  className="h-7 text-xs text-muted-foreground hover:text-foreground"
                >
                  Clear Queue
                </Button>
              )}
              {idleCount > 0 && (
                <Button
                  size="sm"
                  onClick={executeAllUploads}
                  disabled={isOverallUploading}
                  className="h-7 text-xs font-medium gap-1.5"
                >
                  {isOverallUploading ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>Upload All ({idleCount})</>
                  )}
                </Button>
              )}
            </div>
          </div>

          <div className="divide-y divide-border/60 max-h-60 overflow-y-auto">
            {fileQueue.map((item) => (
              <div
                key={item.id}
                className="py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5 truncate flex-1">
                  {item.file.name.endsWith(".pdf") ? (
                    <FileText className="h-4 w-4 text-red-500 shrink-0" />
                  ) : (
                    <FileCode className="h-4 w-4 text-blue-500 shrink-0" />
                  )}
                  <div className="truncate">
                    <div className="font-medium text-foreground truncate" title={item.file.name}>
                      {item.file.name}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      {(item.file.size / 1024).toFixed(1)} KB
                      {item.errorMessage && (
                        <span className="text-destructive ml-2">• {item.errorMessage}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.status === "uploading" && (
                    <span className="flex items-center gap-1 text-[11px] text-primary">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Uploading...
                    </span>
                  )}
                  {item.status === "success" && (
                    <Badge variant="outline" className="text-[11px] text-emerald-600 bg-emerald-50 border-emerald-200 gap-1">
                      <CheckCircle2 className="h-3 w-3" /> Queued
                    </Badge>
                  )}
                  {item.status === "error" && (
                    <Badge variant="outline" className="text-[11px] text-destructive bg-destructive/10 border-destructive/20 gap-1">
                      <AlertCircle className="h-3 w-3" /> Error
                    </Badge>
                  )}
                  {!isOverallUploading && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeFile(item.id)}
                      className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                      title="Remove file"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
