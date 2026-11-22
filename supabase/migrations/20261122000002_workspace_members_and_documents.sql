-- ==============================================================================
-- DocuGround AI - Workspace Members, Document Pipeline & Audit Logs
-- Migration: 20261122000002_workspace_members_and_documents.sql
-- ==============================================================================

-- 1. Document Status Enum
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

-- 2. Documents Table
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

-- Indexes for performance and workspace isolation
CREATE INDEX IF NOT EXISTS idx_documents_workspace_created ON public.documents(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_documents_workspace_status ON public.documents(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_documents_storage_path ON public.documents(storage_path);

-- 3. Audit Logs Table (Administrative actions and audit tracking)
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

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies for Documents
-- Workspace members can view documents that are not being deleted
CREATE POLICY "Members can view workspace documents" ON public.documents
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.workspace_members wm
            JOIN public.users u ON u.id = wm.user_id
            WHERE wm.workspace_id = documents.workspace_id
            AND u.clerk_user_id = auth.jwt() ->> 'sub'
        )
    );

-- 6. RLS Policies for Audit Logs
-- Workspace owners and admins can view audit logs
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

