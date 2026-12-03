# Performance & Vector Search Benchmarks

## 1. pgvector Index & `EXPLAIN ANALYZE` Verification

All semantic searches execute the tenant-scoped RPC `match_document_chunks(query_embedding, match_threshold, match_count, p_workspace_id)` defined in `supabase/migrations/20261123000001_document_chunks_and_vector_search.sql`.

Run the following SQL in the Supabase SQL Editor to verify index usage and query latency on live data:

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT
  dc.id,
  dc.document_id,
  dc.workspace_id,
  dc.chunk_index,
  dc.content,
  dc.page_number,
  dc.token_count,
  1 - (dc.embedding <=> (SELECT embedding FROM document_chunks LIMIT 1)) AS similarity
FROM document_chunks dc
JOIN documents d ON d.id = dc.document_id
WHERE dc.workspace_id = '<workspace-uuid>'
  AND d.status = 'COMPLETED'
  AND 1 - (dc.embedding <=> (SELECT embedding FROM document_chunks LIMIT 1)) > 0.35
ORDER BY dc.embedding <=> (SELECT embedding FROM document_chunks LIMIT 1)
LIMIT 8;
```

### Index Strategy
- **`document_chunks_workspace_idx`** on `(workspace_id, document_id)` narrows candidate chunks to a single tenant before vector distance evaluation.
- **`document_chunks_embedding_idx`** (`ivfflat` / `hnsw` with `vector_cosine_ops`) accelerates cosine similarity `<=>` lookups on 768-dimensional `gemini-embedding-001` vectors.

## 2. Application-Layer Latency Optimizations
- **Tenant-Safe Retrieval Cache (`lib/cache/retrieval-cache.ts`):** Caches repeated normalized workspace queries for 5 minutes, avoiding redundant Gemini embedding calls (`~150–350ms`) and pgvector RPC round-trips (`~20–60ms`). Invalidated automatically on document completion, reprocessing, or deletion.
- **Idempotency & In-Flight Deduplication (`lib/reliability/idempotency.ts`):** Prevents duplicate ingestion pipelines and redundant embedding API calls when clients retry upload-completion or reprocess requests.
- **Navigation Route Caching (`next.config.mjs`):** Configured `experimental.staleTimes` (`dynamic: 60s`, `static: 300s`) and `onDemandEntries` memory retention to eliminate route-switch recompilation lag.

