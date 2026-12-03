# DocuGround AI — Multi-Tenant AI Engineering Knowledge Platform

> **Ask your docs. Get answers with proof.**

DocuGround AI is a multi-tenant B2B AI knowledge platform featuring database-enforced tenant isolation (PostgreSQL Row Level Security), Clerk authentication, pgvector semantic search, grounded Gemini RAG responses with inline citations, real-time SSE streaming, and full audit & observability instrumentation.

---

## 🛠️ Stack & Architecture

- **Framework:** Next.js 15 App Router, React 18, TypeScript (Strict), Tailwind CSS
- **Authentication:** Clerk (`clerkMiddleware`, `auth()`, `currentUser()`, Svix webhook sync)
- **Database & Vector Search:** Supabase PostgreSQL + `pgvector` (768-dim cosine similarity) + Supabase Storage
- **AI / RAG:** Google Gemini (`gemini-3.5-flash-lite` with multi-model failover + `:streamGenerateContent?alt=sse`, `gemini-embedding-001`)
- **RBAC:** 4-tier workspace role hierarchy (`OWNER`, `ADMIN`, `MEMBER`, `VIEWER`) enforced at both API/service and database layers
- **Reliability & Observability:** Sliding-window rate limiting, idempotency deduplication, tenant-scoped retrieval cache, structured JSON logging with automatic secret redaction, and `/api/health` metrics
- **Testing & CI:** Vitest unit, security, reliability, and RAG evaluation suites + GitHub Actions CI (`lint`, `type-check`, `test`, `build`)

### System Architecture

```mermaid
flowchart LR
  User["Browser (Next.js App Router)"] -->|Clerk JWT| Middleware["Clerk Middleware & RBAC"]
  Middleware --> API["Thin Route Handlers (/api/workspaces/...)"]
  API --> Services["Service Layer (Document, Ingestion, RAG, Audit, RateLimit)"]
  Services --> Cache["Tenant Retrieval Cache & Idempotency Store"]
  Services --> Repos["Repository Layer"]
  Repos --> Supabase["Supabase PostgreSQL + pgvector + Storage"]
  Services -->|Embed / Stream SSE| Gemini["Google Gemini API"]
```

### Entity Relationship Overview

```mermaid
erDiagram
  users ||--o{ workspace_members : belongs_to
  workspaces ||--o{ workspace_members : has
  workspaces ||--o{ documents : owns
  documents ||--o{ document_chunks : splits_into
  workspaces ||--o{ conversations : contains
  conversations ||--o{ messages : has
  messages ||--o{ message_citations : grounds_with
  workspaces ||--o{ audit_logs : records
```

---

## 📁 Repository Structure

```
├── app/
│   ├── (dashboard)/               # Authenticated workspace pages (overview, documents, chat, settings, members, audit)
│   └── api/
│       ├── health/route.ts        # Health check + live API/LLM/job metrics snapshot
│       ├── webhooks/clerk/        # Svix-verified Clerk user sync webhook
│       └── workspaces/[id]/       # Tenant-scoped endpoints (documents, chunks, reprocess, search, chat, feedback, members, audit-logs)
├── components/                    # UI primitives, app shell, document chunk drawer, chat, workspace modals
├── lib/
│   ├── auth/                      # RBAC permission matrix & session helpers
│   ├── cache/                     # Tenant-scoped semantic retrieval cache
│   ├── observability/             # Structured JSON logger (with secret redaction) & metrics collector
│   ├── reliability/               # Idempotency & in-flight request deduplication
│   └── supabase/                  # Supabase client & service-role helpers
├── repositories/                  # Data access layer (workspaces, members, documents, chunks, conversations, audit)
├── schemas/                       # Zod input validation schemas
├── services/                      # Business logic (ingestion, extraction, chunking, embedding, RAG, rate-limit, audit)
├── supabase/migrations/           # Ordered PostgreSQL DDL, pgvector RPC & RLS policies
├── docs/                          # Schema guide, benchmarks, evaluation dataset & manual test guide
└── tests/                         # Vitest RBAC, tenant isolation, security, reliability, RAG & observability suites
```

---

## 🚀 Local Development Setup

### 1. Prerequisites
- Node.js >= 20.x
- npm >= 10.x

### 2. Environment Variables
```bash
cp .env.example .env.local
```

Configure the required keys in `.env.local`:
```env
# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
CLERK_WEBHOOK_SECRET=whsec_...

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Gemini AI
GEMINI_API_KEY=your-gemini-api-key
GEMINI_CHAT_MODEL=gemini-3.5-flash-lite
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
```

### 3. Database Migrations
Apply the migrations in `supabase/migrations/` in chronological order in your Supabase SQL Editor:
1. `20261122000001_foundation.sql`
2. `20261122000002_workspace_members_and_documents.sql`
3. `20261123000001_document_chunks_and_vector_search.sql`
4. `20261124000001_conversations_messages_and_citations.sql`
5. `20261124000002_audit_logs.sql`

### 4. Run Locally
```bash
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## 🧪 Verification & Quality Checks

```bash
npm run lint        # ESLint check
npm run type-check  # TypeScript strict check
npm test            # Vitest unit, security, reliability, RAG eval & observability suites
npm run build       # Production Next.js build verification
```

---

## 🚢 Release & Rollback Notes
- **CI Gate:** `.github/workflows/ci.yml` runs lint, type-check, Vitest, and production build on every push and PR to `main`.
- **Migrations:** Always apply forward SQL migrations before deploying new application code that references new tables or columns. Avoid destructive `DROP` migrations without a prior backup/rollback plan.
- **Rollback:** Revert the Vercel deployment to the previous healthy build; keep additive database columns backward-compatible during rollouts.
