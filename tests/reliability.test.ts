import { describe, it, expect, beforeEach, vi } from "vitest";
import { idempotencyStore } from "@/lib/reliability/idempotency";
import { retrievalCache } from "@/lib/cache/retrieval-cache";
import { SearchResultChunk } from "@/types/documents";

describe("IdempotencyStore", () => {
  beforeEach(() => {
    idempotencyStore.reset();
  });

  it("executes once and replays cached result for duplicate idempotency keys", async () => {
    const op = vi.fn().mockResolvedValue({ id: "doc-1", status: "QUEUED" });

    const first = await idempotencyStore.execute("complete:ws-1:u-1:doc-1", "key-123", op);
    const second = await idempotencyStore.execute("complete:ws-1:u-1:doc-1", "key-123", op);

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(second.result).toEqual(first.result);
    expect(op).toHaveBeenCalledTimes(1);
  });

  it("isolates idempotency keys by tenant/actor scope", async () => {
    const opA = vi.fn().mockResolvedValue({ workspace: "ws-A" });
    const opB = vi.fn().mockResolvedValue({ workspace: "ws-B" });

    const resA = await idempotencyStore.execute("complete:ws-A:u-1:doc-1", "same-key", opA);
    const resB = await idempotencyStore.execute("complete:ws-B:u-1:doc-1", "same-key", opB);

    expect(resA.replayed).toBe(false);
    expect(resB.replayed).toBe(false);
    expect(resA.result).toEqual({ workspace: "ws-A" });
    expect(resB.result).toEqual({ workspace: "ws-B" });
  });

  it("deduplicates concurrent in-flight requests sharing the same key", async () => {
    let resolveOp!: (val: string) => void;
    const op = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveOp = resolve;
        })
    );

    const p1 = idempotencyStore.execute("reprocess:ws-1:u-1:doc-1", "inflight-key", op);
    const p2 = idempotencyStore.execute("reprocess:ws-1:u-1:doc-1", "inflight-key", op);

    resolveOp("done");
    const [r1, r2] = await Promise.all([p1, p2]);

    expect(op).toHaveBeenCalledTimes(1);
    expect(r1.result).toBe("done");
    expect(r2.result).toBe("done");
    expect(r2.replayed).toBe(true);
  });
});

describe("TenantRetrievalCache", () => {
  const sampleChunks: SearchResultChunk[] = [
    {
      id: "chunk-1",
      documentId: "doc-1",
      workspaceId: "ws-A",
      chunkIndex: 0,
      content: "Postgres RLS isolates tenant rows.",
      pageNumber: 1,
      metadata: {},
      similarity: 0.92,
    },
  ];

  beforeEach(() => {
    retrievalCache.reset();
  });

  it("caches normalized queries per workspace and isolates tenants", () => {
    retrievalCache.set(
      {
        workspaceId: "ws-A",
        query: "How does RLS work?",
        matchThreshold: 0.5,
        matchCount: 5,
      },
      sampleChunks
    );

    const hit = retrievalCache.get({
      workspaceId: "ws-A",
      query: "  how does   rls work? ",
      matchThreshold: 0.5,
      matchCount: 5,
    });
    expect(hit).toHaveLength(1);

    const crossTenantMiss = retrievalCache.get({
      workspaceId: "ws-B",
      query: "How does RLS work?",
      matchThreshold: 0.5,
      matchCount: 5,
    });
    expect(crossTenantMiss).toBeNull();
  });

  it("invalidates only the target workspace entries on document changes", () => {
    retrievalCache.set(
      { workspaceId: "ws-A", query: "rls", matchThreshold: 0.5, matchCount: 5 },
      sampleChunks
    );
    retrievalCache.set(
      { workspaceId: "ws-B", query: "rls", matchThreshold: 0.5, matchCount: 5 },
      sampleChunks
    );

    const removed = retrievalCache.invalidateWorkspace("ws-A");
    expect(removed).toBe(1);
    expect(
      retrievalCache.get({ workspaceId: "ws-A", query: "rls", matchThreshold: 0.5, matchCount: 5 })
    ).toBeNull();
    expect(
      retrievalCache.get({ workspaceId: "ws-B", query: "rls", matchThreshold: 0.5, matchCount: 5 })
    ).toHaveLength(1);
  });
});
