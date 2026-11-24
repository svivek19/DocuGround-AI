"use client";

import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface CreateWorkspaceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (workspace: any) => void;
}

export function CreateWorkspaceDialog({
  open,
  onOpenChange,
  onCreated,
}: CreateWorkspaceDialogProps) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [hasManuallyEditedSlug, setHasManuallyEditedSlug] = useState(false);
  const [loading, setLoading] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      setName("");
      setSlug("");
      setHasManuallyEditedSlug(false);
      setGeneralError(null);
      setFieldErrors({});
    }
    onOpenChange(isOpen);
  };

  const handleNameChange = (val: string) => {
    setName(val);
    setFieldErrors((prev) => ({ ...prev, name: [] }));
    setGeneralError(null);

    // Automatically derive slug if user hasn't manually edited slug
    if (!hasManuallyEditedSlug) {
      const generated = val
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");
      setSlug(generated);
      setFieldErrors((prev) => ({ ...prev, slug: [] }));
    }
  };

  const handleSlugChange = (val: string) => {
    setSlug(val.toLowerCase());
    setHasManuallyEditedSlug(true);
    setFieldErrors((prev) => ({ ...prev, slug: [] }));
    setGeneralError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedSlug = slug.trim().toLowerCase();

    // Reset previous errors
    setGeneralError(null);
    setFieldErrors({});

    // Client-side validation checks
    const errors: Record<string, string[]> = {};
    if (trimmedName.length < 2) {
      errors.name = ["Workspace name must be at least 2 characters"];
    }
    if (trimmedSlug.length > 0) {
      if (trimmedSlug.length < 2) {
        errors.slug = ["Slug must be at least 2 characters"];
      } else if (!/^[a-z0-9-]+$/.test(trimmedSlug)) {
        errors.slug = ["Slug can only contain lowercase alphanumeric characters and hyphens"];
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      const first = Object.values(errors).flat()[0];
      setGeneralError(first);
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          ...(trimmedSlug ? { slug: trimmedSlug } : {}),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.details?.fieldErrors) {
          setFieldErrors(data.details.fieldErrors);
          const firstFieldMsg = Object.values(data.details.fieldErrors).flat()[0] as string;
          setGeneralError(firstFieldMsg || data.error || "Validation failed");
          return;
        }
        setGeneralError(data.error || "Failed to create workspace");
        return;
      }

      handleOpenChange(false);
      if (onCreated) {
        onCreated(data.workspace);
      }
      window.location.reload();
    } catch (err: any) {
      setGeneralError(err.message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-foreground">
          Create Workspace
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Workspaces isolate your team&apos;s documents, vector indexes, and AI
          conversations.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-muted-foreground mb-1.5">
              Workspace Name
            </label>
            <Input
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Core Engineering"
              required
              disabled={loading}
              className={cn(
                "bg-background",
                fieldErrors.name?.length && "border-destructive focus-visible:ring-destructive"
              )}
            />
            {fieldErrors.name && fieldErrors.name.length > 0 && (
              <p className="mt-1.5 text-xs text-destructive flex items-center gap-1 font-medium">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {fieldErrors.name[0]}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium uppercase tracking-wider text-muted-foreground">
                URL Slug (Optional)
              </label>
              {hasManuallyEditedSlug && (
                <button
                  type="button"
                  onClick={() => {
                    setHasManuallyEditedSlug(false);
                    const generated = name
                      .toLowerCase()
                      .replace(/[^a-z0-9]/g, "-")
                      .replace(/-+/g, "-")
                      .replace(/^-|-$/g, "");
                    setSlug(generated);
                    setFieldErrors((prev) => ({ ...prev, slug: [] }));
                  }}
                  className="text-[10px] text-primary hover:underline"
                >
                  Reset to auto-generated
                </button>
              )}
            </div>
            <Input
              value={slug}
              onChange={(e) => handleSlugChange(e.target.value)}
              placeholder="core-engineering"
              disabled={loading}
              className={cn(
                "bg-background font-mono text-xs",
                fieldErrors.slug?.length && "border-destructive focus-visible:ring-destructive"
              )}
            />
            {fieldErrors.slug && fieldErrors.slug.length > 0 ? (
              <p className="mt-1.5 text-xs text-destructive flex items-center gap-1 font-medium">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {fieldErrors.slug[0]}
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-muted-foreground">
                Must be at least 2 characters (lowercase letters, numbers, and hyphens).
              </p>
            )}
          </div>

          {generalError && (
            <div className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-destructive" />
              <div className="font-medium">{generalError}</div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading || !name.trim()}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Workspace
            </Button>
          </div>
        </form>
      </div>
    </Dialog>
  );
}
