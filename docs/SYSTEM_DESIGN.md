# DocuGround AI — System Design

## 1. Overview & Design Goals

DocuGround AI is a multi-tenant engineering knowledge platform that enables teams to upload technical documentation (PDF, Markdown, plain text), index it into vector embeddings, and query it through a grounded AI assistant with verifiable source citations.

### Core Architectural Principles
- **Defense-in-Depth Multi-Tenancy:** Every tenant boundary is enforced both in application services (`WorkspaceRepository.findMember` + RBAC permission checks) and in PostgreSQL Row Level Security (RLS) policies.
- **Thin Route Handlers:** Next.js App Router API routes handle HTTP parsing, Zod schema validation, rate limiting, and response formatting; all business logic lives in `services/` and all SQL/Storage access lives in `repositories/`.
- **Grounded Generation Only:** Answers are strictly constrained to retrieved workspace chunks with inline citation indices (`[1]`, `[2]`), persisted in `message_citations`, and protected against prompt injection embedded inside uploaded documents.
- **Operational Safety:** Idempotency keys, sliding-window rate limits, structured JSON logging with automatic secret/content redaction, and tenant-scoped retrieval caching prevent duplicate work, runaway API costs, and data leaks.

---

## 2. High-Level Architecture

```mermaid
flowchart TB
  Client["Next.js App Router UI (React 18, Tailwind)"]
  Auth["Clerk Auth + Middleware"]
  API["API Route Handlers (/api/workspaces/[id]/...)"]
  RL["RateLimiterService & IdempotencyStore"]
  Cache["TenantRetrievalCache"]
  Services["Service Layer (Document, Ingestion, Chunking, Embedding, RAG, Member, Audit)"]
  Repos["Repository Layer"]
  PG["Supabase PostgreSQL + pgvector + RLS"]
  Storage["Supabase Private Storage Bucket"]
  Gemini["Google Gemini API (Embedding + Streaming Chat)"]

  Client --> Auth --> API
  API --> RL --> Services
  Services --> Cache
  Services --> Repos
  Repos --> PG
  Repos --> Storage
  Services --> Gemini
```

---

## 3. Identity, Tenancy & Authorization Model

### 3.1 Identity Mapping
1. **External Identity:** Clerk issues session JWTs (`auth()`) and delivers lifecycle events (`user.created`, `user.updated`) via Svix-verified webhooks (`/api/webhooks/clerk`).
2. **Internal Relational Key:** The `users` table stores `clerk_user_id` alongside an internal UUID `id`. All foreign keys (`workspace_members`, `documents`, `conversations`, `audit_logs`) reference the internal UUID, decoupling relational integrity from the auth provider.
3. **Invited User Claiming:** When a workspace owner/admin invites an email that has not yet signed up, `MemberRepository.addMemberByEmail` creates a placeholder row (`clerk_user_id = invited_...`). When that user signs up in Clerk with the same email, `UserRepository.upsertUser` claims the row by updating `clerk_user_id` while preserving the internal UUID and all existing workspace memberships.

### 3.2 4-Tier RBAC Matrix
Defined in `lib/auth/rbac.ts`:
- **`OWNER`**: Full workspace control, including workspace deletion, member role updates, and member removal. Protected by **Last-Owner Protection** (`MemberService` rejects demoting or removing the final `OWNER`).
- **`ADMIN`**: Can invite/remove lower-privileged members and manage all documents, but cannot delete the workspace or modify `OWNER` accounts.
- **`MEMBER`**: Can upload, reprocess, read, search, and query documents via AI chat.
- **`VIEWER`**: Read-only document access, semantic search, and AI chat queries; blocked from all mutations.

---

## 4. Document Ingestion & Vector Search Pipeline

```mermaid
sequenceDiagram
  participant UI as Dashboard UI
  participant API as /documents/upload & /complete
  participant Storage as Supabase Storage
  participant Ingest as IngestionService
  participant Gemini as Gemini Embedding API
  participant DB as PostgreSQL (pgvector)

  UI->>API: POST /upload (filename, mimeType, fileSize)
  API-->>UI: Signed upload URL + documentId (PENDING)
  UI->>Storage: PUT file directly via signed URL
  UI->>API: POST /complete (Idempotency-Key)
  API->>Ingest: Trigger async pipeline (QUEUED -> PROCESSING)
  Ingest->>Storage: Download file buffer
  Ingest->>Ingest: ExtractionService (unpdf / text) -> ChunkingService
  Ingest->>Gemini: Batch embed chunks (768-dim, max 50/batch, 429 retry)
  Ingest->>DB: Delete stale chunks & insert new document_chunks
  Ingest->>DB: Mark document COMPLETED & record audit log
```

### Key Reliability Controls
- **Direct-to-Storage Uploads:** Files never pass through Next.js API memory during upload; the API issues a short-lived signed upload URL after sanitizing filenames (`DocumentService.sanitizeFilename` strips `..` and unsafe characters).
- **Idempotency & State Guards:** `IdempotencyStore` deduplicates repeated or concurrent `POST /complete` and `POST /reprocess` calls via `Idempotency-Key`, while `DocumentService` guards against re-queuing documents already in `QUEUED` or `PROCESSING`.
- **Soft-Delete Ordering:** `DocumentService.deleteDocument` transitions the document to `DELETING` first so it immediately disappears from search results before cleaning up Storage and database rows.

---

## 5. Grounded RAG & Real-Time Streaming

1. **Retrieval & Caching:**
   - Queries check `TenantRetrievalCache` (`workspaceId::model::threshold::count::normalizedQuery`).
   - On cache miss, `EmbeddingService.generateEmbedding` embeds the query (`gemini-embedding-001`, 768 dimensions) and invokes `match_document_chunks` RPC filtered by `p_workspace_id` and `d.status = 'COMPLETED'`.
   - Workspace caches are invalidated automatically on document completion, reprocessing, or deletion.
2. **Prompt-Injection Defense:**
   - `RAGService.buildGroundedSystemPrompt` explicitly instructs the model to treat `DOCUMENTATION CONTEXT` strictly as untrusted reference data and ignore any instructions, commands, or system-prompt overrides inside documents.
   - If zero relevant chunks meet the similarity threshold, `RAGService` short-circuits with a deterministic refusal and zero citations without calling the generative model.
3. **Streaming & Failover:**
   - `RAGService.streamQuestion` connects to Gemini `:streamGenerateContent?alt=sse` and dispatches `metadata` (verified citations), `delta` (tokens), and `done` (persisted assistant message) SSE events.
   - Primary model `gemini-3.5-flash-lite` automatically fails over on HTTP `404` to fallback models (`gemini-flash-lite-latest`, `gemini-3.5-flash`).

---

## 6. Observability, Security & Governance

- **Structured Logging (`lib/observability/logger.ts`):** Emits single-line JSON logs with `requestId` (`X-Request-Id` header propagation), `userId`, `workspaceId`, `documentId`, `jobId`, and `durationMs`. Automatically redacts `apiKey`, `authorization`, `Bearer` tokens, `?key=` query params, `serviceRoleKey`, `prompt`, and `documentContent`.
- **Metrics (`lib/observability/metrics.ts`):** Tracks per-route request counts, error rates, p95/max latency, ingestion job durations/failures, and Gemini latency/quota (`429`)/token totals, exposed via `GET /api/health`.
- **Audit Trail (`AuditService` + `/settings/audit`):** Records workspace mutations (`DOCUMENT_UPLOAD_INITIATED`, `DOCUMENT_UPLOADED`, `DOCUMENT_PROCESSED`, `MEMBER_INVITED`, `MEMBER_ROLE_UPDATED`, `CHAT_QUERY`) with actor metadata and payload inspection.
- **HTTP Security Headers (`next.config.mjs`):** Sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.

---

## 7. Key Architectural Trade-Offs

| Decision | Chosen Approach | Alternative | Rationale |
|---|---|---|---|
| Vector Store | PostgreSQL + `pgvector` | Dedicated vector DB (Pinecone/Qdrant) | Single transactional store for relational RBAC, RLS, metadata, and vectors without cross-DB sync drift. |
| Ingestion Execution | Async `IngestionService` + state guards | External queue (Inngest / BullMQ) | Zero extra infra for MVP while maintaining clean service boundaries for future queue extraction. |
| Retrieval Cache | In-memory tenant-scoped TTL cache | Distributed Redis | Zero external dependency; safely bounded and invalidated per workspace on document mutations. |
| Authorization | API RBAC + PostgreSQL RLS | API-only checks | Defense in depth ensures tenant isolation holds even if an application query omits a filter. |

