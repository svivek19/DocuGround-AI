"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCw } from "lucide-react";

function getSafeErrorMessage(error: Error): string {
  const msg = error?.message || "";
  if (msg.includes("ENOENT") || msg.includes(".next") || msg.includes("ChunkLoadError")) {
    return "The application was recently updated or rebuilt. Please reload the page to load the latest assets.";
  }
  return msg || "An unexpected application error occurred. Please try again.";
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global application error:", error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <div className="max-w-md w-full rounded-lg border border-border bg-card p-6 shadow-lg text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-foreground">Something went wrong</h2>
        <p className="text-xs text-muted-foreground">
          {getSafeErrorMessage(error)}
        </p>
        <div className="flex items-center gap-2 pt-2">
          <Button variant="outline" onClick={() => reset()} className="flex-1">
            Try again
          </Button>
          <Button onClick={() => window.location.reload()} className="flex-1 gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" />
            Reload page
          </Button>
        </div>
      </div>
    </div>
  );
}

