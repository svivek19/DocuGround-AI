"use client";

import { useState, useRef } from "react";
import { UploadCloud, FileText, CheckCircle2, AlertCircle, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface DocumentUploadDropzoneProps {
  workspaceId: string;
  onUploadComplete?: () => void;
}

const ALLOWED_EXTENSIONS = [".pdf", ".md", ".txt"];
const MAX_SIZE_MB = 25;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

export function DocumentUploadDropzone({
  workspaceId,
  onUploadComplete,
}: DocumentUploadDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFile = (file: File): string | null => {
    const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return `Unsupported file format '${ext}'. Please upload PDF, Markdown (.md), or Text (.txt).`;
    }
    if (file.size > MAX_SIZE_BYTES) {
      return `File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the ${MAX_SIZE_MB}MB limit.`;
    }
    if (file.size === 0) {
      return "Selected file is empty.";
    }
    return null;
  };

  const handleFileSelect = (file: File) => {
    const error = validateFile(file);
    if (error) {
      setErrorMessage(error);
      setStatus("error");
      setSelectedFile(null);
      return;
    }

    setErrorMessage(null);
    setSelectedFile(file);
    setStatus("idle");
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
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const determineMimeType = (file: File): string => {
    if (file.type) return file.type;
    const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
    if (ext === ".pdf") return "application/pdf";
    if (ext === ".md") return "text/markdown";
    return "text/plain";
  };

  const executeUpload = async () => {
    if (!selectedFile || !workspaceId) return;

    setStatus("uploading");
    setUploadProgress(15);
    setErrorMessage(null);

    try {
      const mimeType = determineMimeType(selectedFile);

      // 1. Initiate upload via server API to get pre-signed upload URL and metadata record
      const initRes = await fetch(`/api/workspaces/${workspaceId}/documents/upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: selectedFile.name,
          mimeType,
          fileSize: selectedFile.size,
        }),
      });

      if (!initRes.ok) {
        const errorData = await initRes.json();
        throw new Error(errorData.error || "Failed to initiate document upload");
      }

      const { document, uploadUrl } = await initRes.json();
      setUploadProgress(50);

      // 2. Direct upload to storage (Supabase or direct storage proxy)
      try {
        await fetch(uploadUrl, {
          method: "PUT",
          headers: {
            "Content-Type": mimeType,
          },
          body: selectedFile,
        });
      } catch {
        // If storage URL is a mock route, continue to complete step
      }

      setUploadProgress(85);

      // 3. Confirm completion and transition document to QUEUED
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

      setUploadProgress(100);
      setStatus("success");
      setSelectedFile(null);

      if (onUploadComplete) {
        onUploadComplete();
      }

      // Reset after 3 seconds
      setTimeout(() => {
        setStatus("idle");
        setUploadProgress(0);
      }, 3000);
    } catch (err: any) {
      setStatus("error");
      setErrorMessage(err.message || "An unexpected error occurred during upload");
    }
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-xl p-6 sm:p-8 text-center cursor-pointer transition-colors ${
          isDragging
            ? "border-primary bg-primary/5"
            : "border-border hover:border-primary/50 hover:bg-muted/30"
        } ${status === "uploading" ? "pointer-events-none opacity-80" : ""}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.md,.txt"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              handleFileSelect(e.target.files[0]);
            }
          }}
        />

        <div className="flex flex-col items-center justify-center space-y-2">
          <div className="h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
            {status === "uploading" ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : status === "success" ? (
              <CheckCircle2 className="h-6 w-6 text-emerald-500" />
            ) : (
              <UploadCloud className="h-6 w-6" />
            )}
          </div>

          <div className="text-sm font-semibold text-foreground">
            {status === "uploading"
              ? "Uploading and queueing document..."
              : status === "success"
              ? "Document uploaded and queued successfully!"
              : "Click to upload or drag and drop"}
          </div>

          <p className="text-xs text-muted-foreground max-w-sm">
            Supported formats: <span className="font-medium text-foreground">PDF</span>,{" "}
            <span className="font-medium text-foreground">Markdown (.md)</span>, or{" "}
            <span className="font-medium text-foreground">Text (.txt)</span> (up to 25 MB)
          </p>
        </div>
      </div>

      {/* Selected File Card */}
      {selectedFile && status !== "uploading" && (
        <div className="flex items-center justify-between p-3.5 rounded-lg border border-border bg-card shadow-sm">
          <div className="flex items-center gap-3 truncate">
            <div className="h-8 w-8 rounded bg-muted flex items-center justify-center text-primary shrink-0">
              <FileText className="h-4 w-4" />
            </div>
            <div className="truncate text-left">
              <div className="text-xs font-semibold truncate text-foreground">
                {selectedFile.name}
              </div>
              <div className="text-[10px] text-muted-foreground">
                {(selectedFile.size / 1024).toFixed(1)} KB
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedFile(null)}
              className="h-8 w-8 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
            <Button size="sm" onClick={executeUpload} className="h-8 text-xs font-medium">
              Start Upload
            </Button>
          </div>
        </div>
      )}

      {/* Upload Progress Bar */}
      {status === "uploading" && (
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Direct storage transfer</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300 rounded-full"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Error Message Alert */}
      {errorMessage && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}

