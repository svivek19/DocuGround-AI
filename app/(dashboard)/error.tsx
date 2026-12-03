"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCw } from "lucide-react";

function getSafeErrorMessage(error: Error): string {
  const msg = error?.message || "";
  if (msg.includes("ENOENT") || msg.includes(".next") || msg.includes("ChunkLoadError")) {
    return "The application was recently updated or rebuilt. Please reload the page to load the latest assets.";
  }
  return msg || "An unexpected error occurred while loading this view.";
}

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard route error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="max-w-md w-full rounded-lg border border-border bg-card p-6 shadow-sm text-center space-y-4">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-base font-semibold text-foreground">Unable to load this page</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {getSafeErrorMessage(error)}
          </p>
          {error.digest && (
            <p className="text-[11px] font-mono text-muted-foreground/70">
              Reference: {error.digest}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 pt-1">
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

