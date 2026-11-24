-- ==============================================================================
-- DocuGround AI - AI Conversations, Messages & Grounded Citations
-- Migration: 20261124000001_conversations_messages_and_citations.sql
-- ==============================================================================

-- 1. Conversations Table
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

-- 2. Messages Table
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

CREATE INDEX IF NOT EXISTS idx_messages_workspace 
ON public.messages(workspace_id, created_at DESC);

-- 3. Message Citations Table (Stores verified chunk grounding for each assistant answer)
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

CREATE INDEX IF NOT EXISTS idx_message_citations_document 
ON public.message_citations(document_id);

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_citations ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies: Conversations
-- Users can view their own conversations within workspaces they belong to
CREATE POLICY "Users can view own conversations" ON public.conversations
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.id = conversations.user_id
            AND u.clerk_user_id = auth.jwt() ->> 'sub'
        )
    );

-- Allow server-side and client operations for conversations
CREATE POLICY "Allow insert conversations" ON public.conversations
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow update conversations" ON public.conversations
    FOR UPDATE USING (true) WITH CHECK (true);

CREATE POLICY "Allow delete conversations" ON public.conversations
    FOR DELETE USING (true);

-- 6. RLS Policies: Messages
CREATE POLICY "Users can view conversation messages" ON public.messages
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.conversations c
            JOIN public.users u ON u.id = c.user_id
            WHERE c.id = messages.conversation_id
            AND u.clerk_user_id = auth.jwt() ->> 'sub'
        )
    );

CREATE POLICY "Allow insert messages" ON public.messages
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow delete messages" ON public.messages
    FOR DELETE USING (true);

-- 7. RLS Policies: Message Citations
CREATE POLICY "Users can view message citations" ON public.message_citations
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.messages m
            JOIN public.conversations c ON c.id = m.conversation_id
            JOIN public.users u ON u.id = c.user_id
            WHERE m.id = message_citations.message_id
            AND u.clerk_user_id = auth.jwt() ->> 'sub'
        )
    );

CREATE POLICY "Allow insert message citations" ON public.message_citations
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow delete message citations" ON public.message_citations
    FOR DELETE USING (true);

-- 8. Grant Permissions
GRANT ALL ON TABLE public.conversations TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.messages TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.message_citations TO anon, authenticated, service_role;

