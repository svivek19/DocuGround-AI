-- ==============================================================================
-- DocuGround AI - Vector Embeddings, Document Chunks & Grounded Semantic Search
-- Migration: 20261123000001_document_chunks_and_vector_search.sql
-- ==============================================================================

-- 1. Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- 2. Document Chunks Table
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

-- 3. Indexes for fast retrieval, tenant isolation, and vector search
CREATE INDEX IF NOT EXISTS idx_document_chunks_workspace ON public.document_chunks(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_document_chunks_doc_chunk ON public.document_chunks(document_id, chunk_index);

-- HNSW cosine distance index for sub-millisecond vector similarity search
CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding_hnsw 
ON public.document_chunks 
USING hnsw (embedding vector_cosine_ops);

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies
-- Workspace members can view chunks belonging to documents in their workspace
CREATE POLICY "Members can view workspace document chunks" ON public.document_chunks
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.workspace_members wm
            JOIN public.users u ON u.id = wm.user_id
            WHERE wm.workspace_id = document_chunks.workspace_id
            AND u.clerk_user_id = auth.jwt() ->> 'sub'
        )
    );

-- Allow server-side ingestion pipeline to insert and manage chunks
CREATE POLICY "Allow insert document chunks" ON public.document_chunks
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow delete document chunks" ON public.document_chunks
    FOR DELETE USING (true);

CREATE POLICY "Allow update document chunks" ON public.document_chunks
    FOR UPDATE USING (true) WITH CHECK (true);

-- 6. Match Document Chunks Function (RPC for Grounded Semantic Search)
-- Computes cosine similarity between query_embedding and stored chunk embeddings,
-- strictly filtered by tenant workspace_id and excluding documents marked as DELETING.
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

-- 7. Grant Permissions
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.document_chunks TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.match_document_chunks TO anon, authenticated, service_role;

