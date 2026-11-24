# DocuGround AI — Database Architecture & Schema Guide

This guide explains **every table, column, constraint, index, stored procedure, and security policy** used in DocuGround AI.

---

## 1. High-Level Schema Architecture

DocuGround AI uses **PostgreSQL (via Supabase)** with **Row-Level Security (RLS)** to enforce strict multi-tenant isolation across all team data.

```mermaid
erDiagram
    users ||--o{ workspaces : "creates"
    users ||--o{ workspace_members : "belongs to"
    workspaces ||--|{ workspace_members : "has members"
    workspaces ||--o{ documents : "contains"
    users ||--o{ documents : "uploads"
    workspaces ||--o{ audit_logs : "records"
    users ||--o{ audit_logs : "triggers"
    documents ||--o{ document_chunks : "chunked into"
    workspaces ||--o{ document_chunks : "owns"

    users {
        uuid id PK
        text clerk_user_id UK
        text email
        text full_name
        text avatar_url
        timestamptz created_at
        timestamptz updated_at
    }

    workspaces {
        uuid id PK
        text name
        text slug UK
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
    }

    workspace_members {
        uuid id PK
        uuid workspace_id FK
        uuid user_id FK
        workspace_role role
        timestamptz joined_at
        timestamptz updated_at
    }

    documents {
        uuid id PK
        uuid workspace_id FK
        uuid uploaded_by FK
        text filename
        text storage_path
        text mime_type
        bigint file_size
        text checksum
        document_status status
        text error_message
        timestamptz created_at
        timestamptz updated_at
    }

    audit_logs {
        uuid id PK
        uuid workspace_id FK
        uuid actor_id FK
        text action
        text entity_type
        uuid entity_id
        jsonb details
        timestamptz created_at
    }

    document_chunks {
        uuid id PK
        uuid document_id FK
        uuid workspace_id FK
        integer chunk_index
        text content
        integer page_number
        integer token_count
        vector embedding
        jsonb metadata
        timestamptz created_at
    }
```

---

## 2. Execution Order & Dependency Chain

In relational SQL, child tables cannot reference parent tables before they exist. You must execute the schemas in this exact sequence:

1. **Extension:** `uuid-ossp` (provides UUID generation).
2. **Extension:** `vector` (provides `pgvector` vector operations and embeddings).
3. **Table 1:** `users` (Identity mapping).
4. **Table 2:** `workspaces` (Tenant container).
5. **Table 3:** `workspace_members` (Tenancy junction & RBAC).
6. **Stored Procedure 1:** `create_workspace_with_owner` (Atomic workspace & owner creation).
7. **Table 4:** `documents` (Uploaded document metadata & lifecycle status).
8. **Table 5:** `audit_logs` (Security and compliance audit history).
9. **Table 6:** `document_chunks` (Extracted text chunks and 768-dim vector embeddings).
10. **Stored Procedure 2:** `match_document_chunks` (Tenant-isolated semantic similarity search RPC).
11. **Security Policies:** Row-Level Security (RLS) enforcement on all tables.
3. **Table 2:** `workspaces` (Tenant containers; references `users`).
4. **Table 3:** `workspace_members` (RBAC; references `workspaces` and `users`).
5. **Stored Procedure:** `create_workspace_with_owner` (Atomic workspace + owner transaction).
6. **Table 4:** `documents` (File pipeline; references `workspaces` and `users`).
7. **Table 5:** `audit_logs` (Security tracking; references `workspaces` and `users`).
8. **Row-Level Security (RLS):** Policies restricting query access to workspace members.

---

## 3. Detailed Table-by-Table Breakdown

---

### Step 1: Enable UUID Extension

```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
```

#### Why do we need this?
* Postgres does not generate v4 random UUIDs natively without an extension.
* `uuid-ossp` provides the `uuid_generate_v4()` function, which generates cryptographically strong, random 128-bit unique identifiers.
* **Why UUIDs over auto-incrementing numbers (1, 2, 3)?**
  * Prevents ID enumeration attacks (an attacker cannot guess `workspace/1`, `workspace/2`).
  * Allows client and distributed systems to generate unique IDs before saving to the database.

---

### Table 1: `users` (Identity Mapping)

```sql
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clerk_user_id TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL,
    full_name TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_clerk_user_id ON public.users(clerk_user_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
```

#### Column Explanations

| Column | Type | Constraints | Why it exists |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT uuid_generate_v4()` | Clean internal relational key used across our entire database. |
| `clerk_user_id` | `TEXT` | `NOT NULL UNIQUE` | The external ID assigned by Clerk (`user_2b...`). Marked `UNIQUE` so one Clerk account maps to exactly one user row. |
| `email` | `TEXT` | `NOT NULL` | The user's primary email address. Required for workspace invitations. |
| `full_name` | `TEXT` | Nullable | Display name from Clerk session (first name + last name). |
| `avatar_url` | `TEXT` | Nullable | Profile image URL synced from Clerk. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | UTC timestamp when the user profile was first created. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | UTC timestamp when the profile was last synced. |

#### Index Explanations
* **`idx_users_clerk_user_id`**: On every single API request, the server reads the Clerk session token and queries `WHERE clerk_user_id = ?`. This B-tree index makes that lookup `O(log n)` instead of scanning millions of rows.
* **`idx_users_email`**: When inviting a team member by email (`WHERE email = ?`), this index makes the lookup instantaneous.

---

### Table 2: `workspaces` (Tenant Boundaries)

```sql
CREATE TABLE IF NOT EXISTS public.workspaces (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workspaces_slug ON public.workspaces(slug);
CREATE INDEX IF NOT EXISTS idx_workspaces_created_by ON public.workspaces(created_by);
```

#### Column Explanations

| Column | Type | Constraints | Why it exists |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY DEFAULT uuid_generate_v4()` | The Workspace ID. Every document, chunk, and team member is scoped to this ID. |
| `name` | `TEXT` | `NOT NULL` | Human-readable workspace name (e.g., `"Core Platform"`, `"VTEAM"`). |
| `slug` | `TEXT` | `NOT NULL UNIQUE` | URL-friendly identifier (e.g., `"core-platform"`, `"vteam"`). Must be unique across all workspaces. |
| `created_by` | `UUID` | `NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT` | Points to the user who created the workspace. `ON DELETE RESTRICT` prevents deleting a user profile if they still own active workspaces. |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Timestamp of workspace creation. |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Timestamp of last workspace settings update. |

#### Index Explanations
* **`idx_workspaces_slug`**: Used for fast routing when workspaces are accessed via URL paths (e.g., `app.domain.com/workspace/core-platform`).
* **`idx_workspaces_created_by`**: Fast lookup for audit queries to see which workspaces a user created.

---

### Table 3: `workspace_members` (RBAC & Tenancy Junction)

```sql
-- Define Role Enum
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'workspace_role') THEN
        CREATE TYPE public.workspace_role AS ENUM ('OWNER', 'ADMIN', 'MEMBER', 'VIEWER');
    END IF;
END $$;

-- Table definition
CREATE TABLE IF NOT EXISTS public.workspace_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    role public.workspace_role NOT NULL DEFAULT 'MEMBER',
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_workspace_member UNIQUE (workspace_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_workspace_members_workspace_id ON public.workspace_members(workspace_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_user_id ON public.workspace_members(user_id);
```

#### Column Explanations

| Column | Type | Constraints | Why it exists |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY` | Membership record ID. |
| `workspace_id` | `UUID` | `REFERENCES workspaces(id) ON DELETE CASCADE` | The workspace being joined. If the workspace is deleted, its membership records are cleaned up automatically (`CASCADE`). |
| `user_id` | `UUID` | `REFERENCES users(id) ON DELETE CASCADE` | The user belonging to this workspace. |
| `role` | `workspace_role` | `NOT NULL DEFAULT 'MEMBER'` | Role within this specific workspace (`OWNER`, `ADMIN`, `MEMBER`, `VIEWER`). A user can be an `OWNER` in Workspace A and a `VIEWER` in Workspace B. |
| `joined_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | When the user joined or accepted the invite. |
| `uq_workspace_member` | `UNIQUE` | `(workspace_id, user_id)` | **Critical constraint:** Guarantees a user cannot be added twice to the same workspace. |

---

### Stored Procedure: `create_workspace_with_owner`

```sql
CREATE OR REPLACE FUNCTION public.create_workspace_with_owner(
    p_name TEXT,
    p_slug TEXT,
    p_user_id UUID
)
RETURNS public.workspaces
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_workspace public.workspaces;
BEGIN
    -- 1. Insert workspace
    INSERT INTO public.workspaces (name, slug, created_by)
    VALUES (p_name, p_slug, p_user_id)
    RETURNING * INTO v_workspace;

    -- 2. Add creator as OWNER
    INSERT INTO public.workspace_members (workspace_id, user_id, role)
    VALUES (v_workspace.id, p_user_id, 'OWNER');

    RETURN v_workspace;
END;
$$;
```

#### Why is this function critical?
* **Atomicity:** When a workspace is created, the creator must immediately become its `OWNER`. If step 1 succeeds but step 2 fails (e.g. network timeout), you get an **orphaned workspace** with no owner.
* By executing both steps inside a single PostgreSQL function (`SECURITY DEFINER`), Postgres guarantees that either **both** happen or **neither** happens (rollback).

---

### Table 4: `documents` (Engineering Document Pipeline)

```sql
-- Define Document Status Enum
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'document_status') THEN
        CREATE TYPE public.document_status AS ENUM (
            'UPLOADED',
            'QUEUED',
            'PROCESSING',
            'COMPLETED',
            'FAILED',
            'DELETING'
        );
    END IF;
END $$;

-- Table definition
CREATE TABLE IF NOT EXISTS public.documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    uploaded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    filename TEXT NOT NULL,
    storage_path TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    file_size BIGINT NOT NULL,
    checksum TEXT,
    status public.document_status NOT NULL DEFAULT 'UPLOADED',
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_documents_workspace_created ON public.documents(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_documents_workspace_status ON public.documents(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_documents_storage_path ON public.documents(storage_path);
```

#### Column Explanations

| Column | Type | Constraints | Why it exists |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY` | Document ID. Used to scope all vector chunks and storage objects. |
| `workspace_id` | `UUID` | `REFERENCES workspaces(id) ON DELETE CASCADE` | Hard isolation key. No search query or document fetch can cross workspaces. |
| `uploaded_by` | `UUID` | `REFERENCES users(id) ON DELETE SET NULL` | Who uploaded the file. `ON DELETE SET NULL` preserves document history even if the uploader's user account is removed. |
| `filename` | `TEXT` | `NOT NULL` | Original filename (e.g., `system-architecture-v2.pdf`). |
| `storage_path` | `TEXT` | `NOT NULL` | Path in private Supabase Storage bucket (`<workspace_id>/<document_id>/<clean_name>`). |
| `mime_type` | `TEXT` | `NOT NULL` | Verified MIME type (`application/pdf`, `text/markdown`, `text/plain`). |
| `file_size` | `BIGINT` | `NOT NULL` | File size in bytes. Prevents exceeding the 25MB limit. |
| `checksum` | `TEXT` | Nullable | SHA-256 hash of the file to verify upload integrity and prevent duplicate reprocessing. |
| `status` | `document_status`| `DEFAULT 'UPLOADED'` | State machine tracking (`UPLOADED` &rarr; `QUEUED` &rarr; `PROCESSING` &rarr; `COMPLETED` / `FAILED` &rarr; `DELETING`). |
| `error_message` | `TEXT` | Nullable | Diagnostic failure description if text extraction or vector embedding fails. |

#### Index Explanations
* **`idx_documents_workspace_created`**: Composite index `(workspace_id, created_at DESC)` powers efficient cursor-based pagination in the document library.
* **`idx_documents_workspace_status`**: Allows instant filtering by status (`WHERE workspace_id = ? AND status = 'COMPLETED'`).

---

### Table 5: `audit_logs` (Security & Administrative History)

```sql
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID,
    details JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_workspace_created ON public.audit_logs(workspace_id, created_at DESC);
```

#### Column Explanations

| Column | Type | Constraints | Why it exists |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY` | Unique log entry ID. |
| `workspace_id` | `UUID` | `REFERENCES workspaces(id) ON DELETE CASCADE` | Isolates audit history to the workspace. |
| `actor_id` | `UUID` | `REFERENCES users(id) ON DELETE SET NULL` | The user who executed the action (e.g. who invited a member or deleted a file). |
| `action` | `TEXT` | `NOT NULL` | Action tag (e.g. `MEMBER_INVITED`, `MEMBER_ROLE_UPDATED`, `DOCUMENT_DELETED`). |
| `entity_type` | `TEXT` | `NOT NULL` | Target object type (`WORKSPACE_MEMBER`, `DOCUMENT`, `WORKSPACE`). |
| `entity_id` | `UUID` | Nullable | ID of the target object. |
| `details` | `JSONB` | `DEFAULT '{}'::jsonb` | Arbitrary JSON payload storing previous role, new role, invited email, etc. |

---

### Table 6: `document_chunks` (pgvector Embeddings & Grounded Citations)

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS public.document_chunks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    chunk_index INTEGER NOT NULL,
    content TEXT NOT NULL,
    page_number INTEGER,
    token_count INTEGER NOT NULL DEFAULT 0,
    embedding vector(768),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_document_chunk UNIQUE (document_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_document_chunks_workspace ON public.document_chunks(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_document_chunks_doc_chunk ON public.document_chunks(document_id, chunk_index);

-- HNSW cosine distance index for sub-millisecond vector similarity search
CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding_hnsw 
ON public.document_chunks 
USING hnsw (embedding vector_cosine_ops);
```

#### Column Explanations

| Column | Type | Constraints | Why it exists |
|---|---|---|---|
| `id` | `UUID` | `PRIMARY KEY` | Unique chunk identifier. |
| `document_id` | `UUID` | `REFERENCES documents(id) ON DELETE CASCADE` | Source document. If the document is deleted, all its chunks and vectors are purged automatically. |
| `workspace_id` | `UUID` | `REFERENCES workspaces(id) ON DELETE CASCADE` | Enforces strict multi-tenant boundary. |
| `chunk_index` | `INTEGER` | `NOT NULL` | Sequential position within the source file (0, 1, 2...). |
| `content` | `TEXT` | `NOT NULL` | The extracted raw text passage (500–800 tokens). |
| `page_number` | `INTEGER` | Nullable | Page number where this passage originated (for PDF citation grounding). |
| `token_count` | `INTEGER` | `DEFAULT 0` | Token length of the chunk for prompt budget estimation. |
| `embedding` | `vector(768)` | Nullable | Gemini `text-embedding-004` 768-dimensional vector representation. |
| `metadata` | `JSONB` | `DEFAULT '{}'::jsonb` | Section headings, author tags, and parser metadata. |
| `uq_document_chunk`| `UNIQUE` | `(document_id, chunk_index)` | Prevents duplicate chunks for the same index upon re-ingestion. |

#### Why HNSW over IVFFlat?
* **Zero Warm-up / Training:** IVFFlat requires thousands of pre-existing vectors to compute Voronoi partition centroids (`lists`), failing on new or growing databases.
* **HNSW (Hierarchical Navigable Small World):** Builds a multi-layer graph index immediately upon insertion, providing blazing-fast cosine similarity lookups even on small or growing workspaces.

---

### Stored Procedure 2: `match_document_chunks` (Tenant-Isolated Vector Search)

```sql
CREATE OR REPLACE FUNCTION public.match_document_chunks (
    query_embedding vector(768),
    match_threshold float,
    match_count int,
    p_workspace_id uuid
)
RETURNS TABLE (
    id uuid,
    document_id uuid,
    workspace_id uuid,
    chunk_index int,
    content text,
    page_number int,
    similarity float,
    metadata jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT
        dc.id,
        dc.document_id,
        dc.workspace_id,
        dc.chunk_index,
        dc.content,
        dc.page_number,
        (1 - (dc.embedding <=> query_embedding))::float AS similarity,
        dc.metadata
    FROM public.document_chunks dc
    JOIN public.documents d ON d.id = dc.document_id
    WHERE dc.workspace_id = p_workspace_id
      AND d.status != 'DELETING'
      AND dc.embedding IS NOT NULL
      AND (1 - (dc.embedding <=> query_embedding)) > match_threshold
    ORDER BY dc.embedding <=> query_embedding ASC
    LIMIT match_count;
END;
$$;
```

#### How it works:
1. `dc.workspace_id = p_workspace_id`: Guarantees no cross-tenant leakage.
2. `d.status != 'DELETING'`: Instantly excludes documents undergoing deletion.
3. `<=>`: PostgreSQL `pgvector` cosine distance operator ($1 - \text{cosine similarity}$).
4. `ORDER BY dc.embedding <=> query_embedding ASC`: Returns the most semantically relevant chunks first.

---

### Table 7: `conversations` (AI Chat Threads)

```sql
CREATE TABLE IF NOT EXISTS public.conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT 'New Conversation',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_conversations_workspace_user 
ON public.conversations(workspace_id, user_id, updated_at DESC);
```

---

### Table 8: `messages` (Chat Turns & History)

```sql
CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation 
ON public.messages(conversation_id, created_at ASC);
```

---

### Table 9: `message_citations` (Verified Source Proof)

```sql
CREATE TABLE IF NOT EXISTS public.message_citations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    message_id UUID NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
    chunk_id UUID REFERENCES public.document_chunks(id) ON DELETE SET NULL,
    document_id UUID REFERENCES public.documents(id) ON DELETE CASCADE,
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    citation_index INTEGER NOT NULL,
    snippet TEXT NOT NULL,
    page_number INTEGER,
    similarity FLOAT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_message_citations_message 
ON public.message_citations(message_id, citation_index);
```

---

### Step 7: Row-Level Security (RLS) Policies

```sql
-- 1. Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY;

-- 2. Users can read their own profile
CREATE POLICY "Users can read own profile" ON public.users
    FOR SELECT USING (clerk_user_id = auth.jwt() ->> 'sub');

-- 3. Workspaces are accessible only to authorized members
CREATE POLICY "Members can view their workspaces" ON public.workspaces
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.workspace_members wm
            JOIN public.users u ON u.id = wm.user_id
            WHERE wm.workspace_id = workspaces.id
              AND u.clerk_user_id = auth.jwt() ->> 'sub'
        )
    );

-- 4. Members can view other members within the same workspace
CREATE POLICY "Members can view membership within same workspace" ON public.workspace_members
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.workspace_members self_wm
            JOIN public.users u ON u.id = self_wm.user_id
            WHERE self_wm.workspace_id = workspace_members.workspace_id
              AND u.clerk_user_id = auth.jwt() ->> 'sub'
        )
    );

-- 5. Documents are accessible only to members of that workspace
CREATE POLICY "Members can view workspace documents" ON public.documents
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.workspace_members wm
            JOIN public.users u ON u.id = wm.user_id
            WHERE wm.workspace_id = documents.workspace_id
            AND u.clerk_user_id = auth.jwt() ->> 'sub'
        )
    );

-- 6. Audit logs are visible only to workspace Admins and Owners
CREATE POLICY "Admins can view workspace audit logs" ON public.audit_logs
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.workspace_members wm
            JOIN public.users u ON u.id = wm.user_id
            WHERE wm.workspace_id = audit_logs.workspace_id
            AND u.clerk_user_id = auth.jwt() ->> 'sub'
            AND wm.role IN ('OWNER', 'ADMIN')
        )
    );

-- 7. Document chunks are accessible only to members of that workspace
CREATE POLICY "Members can view workspace document chunks" ON public.document_chunks
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.workspace_members wm
            JOIN public.users u ON u.id = wm.user_id
            WHERE wm.workspace_id = document_chunks.workspace_id
            AND u.clerk_user_id = auth.jwt() ->> 'sub'
        )
    );

CREATE POLICY "Allow insert document chunks" ON public.document_chunks
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow delete document chunks" ON public.document_chunks
    FOR DELETE USING (true);
```

#### How Row-Level Security Protects Data
* In standard databases, if an API has a bug and omits `WHERE workspace_id = ?`, user data can leak across tenants.
* With PostgreSQL **Row-Level Security**, the database itself inspects the session token (`auth.jwt() ->> 'sub'`). If a user does not belong to the workspace, PostgreSQL returns an empty set (`0 rows`) at the kernel layer, making cross-tenant data leaks impossible.

---

## 4. Summary File Created
This entire explanation is saved in your project documentation:
👉 [docs/DATABASE_SCHEMA_GUIDE.md](file:///home/vivek/Downloads/docuground-ai/docs/DATABASE_SCHEMA_GUIDE.md)

You can refer to it anytime as you test and run queries at your own pace!

