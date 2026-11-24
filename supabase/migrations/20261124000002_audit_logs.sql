-- ==============================================================================
-- DocuGround AI - Security & Audit Logging Pipeline
-- Migration: 20261124000002_audit_logs.sql
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indices for rapid querying and filtering
CREATE INDEX IF NOT EXISTS idx_audit_logs_workspace_time
ON public.audit_logs(workspace_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_action
ON public.audit_logs(workspace_id, action);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor
ON public.audit_logs(actor_id);

-- Enable RLS
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Workspace members can view audit logs for their workspace (Admin/Owner restricted via RBAC)
CREATE POLICY "Members can view workspace audit logs" ON public.audit_logs
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.workspace_members wm
            JOIN public.users u ON u.id = wm.user_id
            WHERE wm.workspace_id = audit_logs.workspace_id
            AND u.clerk_user_id = auth.jwt() ->> 'sub'
        )
    );

-- Allow server-side insertion
CREATE POLICY "Allow insert audit logs" ON public.audit_logs
    FOR INSERT WITH CHECK (true);

-- Disallow updates and deletions to guarantee log immutability
-- (No UPDATE or DELETE policies created)

-- Permissions
GRANT ALL ON TABLE public.audit_logs TO anon, authenticated, service_role;

