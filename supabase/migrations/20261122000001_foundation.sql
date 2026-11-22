-- ==============================================================================
-- DocuGround AI - Foundation, Authentication, Tenancy & RBAC
-- Migration: 20261122000001_foundation.sql
-- ==============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users Table (relational user key mapped to durable Clerk ID)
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

-- 2. Workspaces Table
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

-- 3. Workspace Role Type
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'workspace_role') THEN
        CREATE TYPE public.workspace_role AS ENUM ('OWNER', 'ADMIN', 'MEMBER', 'VIEWER');
    END IF;
END $$;

-- 4. Workspace Members Table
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

-- 5. Atomic Workspace Creation Function
-- Guarantees that workspace creation and creator assignment as OWNER happen in a single transaction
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
    -- Insert workspace
    INSERT INTO public.workspaces (name, slug, created_by)
    VALUES (p_name, p_slug, p_user_id)
    RETURNING * INTO v_workspace;

    -- Add creator as OWNER
    INSERT INTO public.workspace_members (workspace_id, user_id, role)
    VALUES (v_workspace.id, p_user_id, 'OWNER');

    RETURN v_workspace;
END;
$$;

-- 6. Enable Row Level Security (RLS)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;

-- 7. RLS Policies
-- Users: users can view their own profile
CREATE POLICY "Users can read own profile" ON public.users
    FOR SELECT USING (clerk_user_id = auth.jwt() ->> 'sub');

-- Workspaces: members can select their workspaces
CREATE POLICY "Members can view their workspaces" ON public.workspaces
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.workspace_members wm
            JOIN public.users u ON u.id = wm.user_id
            WHERE wm.workspace_id = workspaces.id
              AND u.clerk_user_id = auth.jwt() ->> 'sub'
        )
    );

-- Workspace Members: users can view their own membership
CREATE POLICY "Users can view their own membership" ON public.workspace_members
    FOR SELECT USING (
        user_id IN (SELECT id FROM public.users WHERE clerk_user_id = auth.jwt() ->> 'sub')
    );

-- Permissions: grant access to schema and tables
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

