"use client";

import { useEffect, useState, useCallback } from "react";
import {
  X,
  Layers,
  FileText,
  Search,
  Copy,
  Check,
  Loader2,
  Sparkles,
  Hash,
  BookOpen,
  Calendar,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DocumentItem, DocumentChunk } from "@/types/documents";

interface DocumentChunkDrawerProps {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  document: DocumentItem | null;
}

export function DocumentChunkDrawer({
  open,
  onClose,
  workspaceId,
  document,
}: DocumentChunkDrawerProps) {
  const [chunks, setChunks] = useState<DocumentChunk[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedChunkId, setCopiedChunkId] = useState<string | null>(null);

  const fetchChunks = useCallback(async () => {
    if (!document || !workspaceId) return;
    setIsLoading(true);
    try {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/documents/${document.id}/chunks`
      );
      if (res.ok) {
        const data = await res.json();
        setChunks(data.chunks || []);
      }
    } catch (err) {
      console.error("Failed to fetch chunks", err);
    } finally {
      setIsLoading(false);
    }
  }, [document, workspaceId]);

  useEffect(() => {
    if (open && document) {
      setSearchQuery("");
      fetchChunks();
    } else {
      setChunks([]);
    }
  }, [open, document, fetchChunks]);

  const copyToClipboard = (text: string, chunkId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedChunkId(chunkId);
    setTimeout(() => setCopiedChunkId(null), 2000);
  };

  const filteredChunks = chunks.filter((c) =>
    searchQuery
      ? c.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.chunkIndex.toString() === searchQuery.trim() ||
        (c.pageNumber && c.pageNumber.toString() === searchQuery.trim())
      : true
  );

  const totalTokens = chunks.reduce((acc, c) => acc + (c.tokenCount || 0), 0);

  if (!open || !document) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-xl h-full bg-card border-l border-border shadow-2xl flex flex-col animate-in slide-in-from-right duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-border flex items-start justify-between gap-3 bg-muted/20">
          <div className="space-y-1 truncate">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary shrink-0" />
              <h2 className="font-semibold text-sm text-foreground truncate" title={document.filename}>
                {document.filename}
              </h2>
            </div>
            <div className="text-xs text-muted-foreground flex items-center gap-2">
              <span>Vector Chunk Inspector</span>
              <span>•</span>
              <Badge variant="outline" className="text-[10px] uppercase font-mono">
                {document.status}
              </Badge>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground shrink-0 rounded-full"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Stats Strip */}
        <div className="grid grid-cols-3 gap-2 p-3 border-b border-border bg-muted/10 text-xs">
          <div className="p-2.5 rounded-lg border border-border/60 bg-card">
            <span className="text-[10px] text-muted-foreground uppercase font-semibold block">
              Total Chunks
            </span>
            <span className="text-base font-bold font-mono text-primary">
              {isLoading ? "—" : chunks.length}
            </span>
          </div>

          <div className="p-2.5 rounded-lg border border-border/60 bg-card">
            <span className="text-[10px] text-muted-foreground uppercase font-semibold block">
              Est. Tokens
            </span>
            <span className="text-base font-bold font-mono text-foreground">
              {isLoading ? "—" : totalTokens.toLocaleString()}
            </span>
          </div>

          <div className="p-2.5 rounded-lg border border-border/60 bg-card">
            <span className="text-[10px] text-muted-foreground uppercase font-semibold block">
              Vector Index
            </span>
            <span className="text-xs font-semibold font-mono text-emerald-600 dark:text-emerald-400 mt-1 block">
              768-dim HNSW
            </span>
          </div>
        </div>

        {/* Search filter inside chunks */}
        <div className="p-3 border-b border-border bg-card">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search within chunks (keywords, page #, chunk #)..."
              className="pl-8 h-8 text-xs bg-muted/30"
            />
          </div>
        </div>

        {/* Chunks List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {isLoading ? (
            <div className="py-20 text-center text-xs text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-primary" />
              Retrieving document chunks and vector embeddings...
            </div>
          ) : chunks.length === 0 ? (
            <div className="py-20 text-center text-xs text-muted-foreground space-y-2">
              <BookOpen className="h-8 w-8 mx-auto text-muted-foreground/30" />
              <div className="font-semibold text-foreground">No chunks found</div>
              <p className="max-w-xs mx-auto text-muted-foreground text-[11px]">
                {document.status === "COMPLETED"
                  ? "This document produced 0 extractable chunks."
                  : `Document is currently ${document.status.toLowerCase()}. Chunks will appear once processing completes.`}
              </p>
            </div>
          ) : filteredChunks.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              No chunks match query &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            filteredChunks.map((chunk) => (
              <div
                key={chunk.id}
                className="rounded-xl border border-border bg-muted/10 p-3.5 space-y-2.5 hover:border-border/80 transition-colors"
              >
                {/* Chunk Header */}
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Badge variant="outline" className="font-mono text-[10px] bg-primary/5 text-primary border-primary/20">
                      Chunk #{chunk.chunkIndex + 1}
                    </Badge>
                    {chunk.pageNumber && (
                      <Badge variant="secondary" className="font-mono text-[10px]">
                        Page {chunk.pageNumber}
                      </Badge>
                    )}
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {chunk.tokenCount} tokens
                    </span>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyToClipboard(chunk.content, chunk.id)}
                    className="h-6 px-1.5 text-[10px] text-muted-foreground hover:text-foreground gap-1"
                    title="Copy chunk text"
                  >
                    {copiedChunkId === chunk.id ? (
                      <>
                        <Check className="h-2.5 w-2.5 text-emerald-500" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-2.5 w-2.5" /> Copy
                      </>
                    )}
                  </Button>
                </div>

                {/* Chunk Content Preview */}
                <div className="p-3 rounded-lg bg-card border border-border/60 text-xs text-foreground leading-relaxed whitespace-pre-wrap font-sans selection:bg-primary/20">
                  {chunk.content}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-border bg-muted/20 flex items-center justify-between text-[11px] text-muted-foreground">
          <span>
            Showing {filteredChunks.length} of {chunks.length} chunks
          </span>
          <Button variant="outline" size="sm" onClick={onClose} className="h-7 text-xs">
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

