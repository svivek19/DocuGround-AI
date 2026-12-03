# DocuGround AI — Launch Video Plan

## Core Angle
- **One-liner:** Multi-tenant AI engineering knowledge platform where teams upload docs and get grounded answers with verifiable source citations.
- **Audience:** Engineering leads, platform teams, and developers building secure internal knowledge bases.
- **Differentiator:** Database-enforced tenant isolation (PostgreSQL RLS + 4-tier RBAC) combined with pgvector chunk inspection and streaming cited answers.
- **Tone:** `polished` — clean, restrained, high-contrast B2B engineering aesthetic using DocuGround AI's exact palette (`#050811` / `#0b1120` dark slate, `#2563eb` / `#3b82f6` primary blue, `#f8fafc` text).
- **Privacy Stand-ins:** Uses fictional workspace `Core Platform` and sample docs `architecture-v2.md` / `onboarding-guide.pdf` (no real user names, emails, or secrets).

## Storyboard (18.0s @ 30fps, 120 BPM = 0.5s/beat)
1. **0.0s – 3.0s (Hook):** Bold reveal — *"Ask your docs. Get answers with proof."* with subtle citation badge pulse `[1]` `[2]`.
2. **3.0s – 7.0s (Highlight 1 — Ingestion & Chunk Inspector):** Document Library row `architecture-v2.md` (`COMPLETED`) opens the Chunk Inspector Drawer showing token-bounded chunks, page numbers, and 768-dim vector badges.
3. **7.0s – 11.5s (Highlight 2 — Grounded Streaming Chat):** AI Assistant streams a response to *"How is tenant isolation enforced?"* with live `[1]` `[2]` inline citations and verified source cards.
4. **11.5s – 15.0s (Highlight 3 — Tenancy, RBAC & Audit Trail):** 4-tier RBAC matrix (`OWNER`, `ADMIN`, `MEMBER`, `VIEWER`) + Last-Owner Protection + live Audit Trail feed (`DOCUMENT_PROCESSED`, `CHAT_QUERY`).
5. **15.0s – 18.0s (Outro / Punchline):** **DocuGround AI** — *Multi-Tenant RAG. Row Level Security. Verifiable Citations.*

