# DocuGround AI — Document Upload & Feature Testing Checklist

This checklist tracks verification of all application features and provides ready-to-upload sample test documents.

---

## 1. Sample Test Documents Ready to Upload

You can upload these documents directly from this directory at **[http://localhost:3000/documents](http://localhost:3000/documents)**:

| File Name | Format | Size | Purpose in Testing |
|---|---|---|---|
| **[`api-security-policy.pdf`](file:///home/vivek/Downloads/docuground-ai/docs/sample-documents/api-security-policy.pdf)** | PDF | ~1.2 KB | Validates PDF parsing, page numbering, and token expiration policies. |
| **[`system-architecture.md`](file:///home/vivek/Downloads/docuground-ai/docs/sample-documents/system-architecture.md)** | Markdown | ~1.5 KB | Validates Markdown header extraction, tables, and failover policy specs. |
| **[`incident-response-runbook.txt`](file:///home/vivek/Downloads/docuground-ai/docs/sample-documents/incident-response-runbook.txt)** | Text | ~1.4 KB | Validates plain-text parsing, SEV definitions, and SQL remediation commands. |

---

## 2. Feature Verification Checklist

### Phase 1: Foundation, Authentication & Tenancy
- [x] **Next.js 15 Project Setup:** TypeScript strict mode, ESLint, Tailwind CSS design system.
- [x] **Clerk Core 3 Authentication:** Sign In and Sign Up modal flows, session protection.
- [x] **User Synchronization:** Idempotent mapping between Clerk ID and relational UUIDs.
- [x] **Workspace & Membership Schema:** Multi-tenant database foundation.
- [x] **Atomic Workspace Creation:** Stored procedure guaranteeing creator is assigned as `OWNER`.
- [x] **Granular RBAC Helpers:** 4-tier role permissions (`OWNER`, `ADMIN`, `MEMBER`, `VIEWER`).
- [x] **Operational Health Endpoint:** `/api/health` returning operational JSON status.

### Phase 2: Workspace Management & Document Pipeline
- [x] **Team Member Management:** Member listing API and responsive members table.
- [x] **Colleague Invitations:** Invite teammate modal with role selection and email validation.
- [x] **Role Hierarchy Enforcement:** Admins cannot promote users to Admin or Owner.
- [x] **Last-Owner Protection:** Prevents removing or demoting the final workspace Owner.
- [x] **Document Database Schema:** `documents` table with status enum and storage paths.
- [x] **Pre-Signed Direct Uploads:** Direct-to-storage browser upload workflow.
- [x] **Upload Validation:** Enforces supported formats (`.pdf`, `.md`, `.txt`) and 25MB file size limit.
- [x] **Document Library UI:** Drag-and-drop dropzone with progress bar and status badges.
- [x] **Search & Filter:** Client-side real-time filtering by document name and status.
- [x] **Safe Document Deletion:** Role-checked cascade cleanup of storage files and database rows.
- [x] **Automated Test Suite:** 40 unit and integration tests passing (`vitest run`).

### Phase 3: Document Ingestion & Semantic Search (Next)
- [ ] **Background Processing Pipeline:** Queueing documents for asynchronous worker processing.
- [ ] **Page-Aware Text Extraction:** Text parsing retaining exact page numbers from PDFs.
- [ ] **Deterministic Chunking:** 500–800 token passages with 50–100 token overlap.
- [ ] **Gemini Vector Embeddings:** Generating 768-dimensional embeddings via Gemini API.
- [ ] **pgvector Similarity Search:** Sub-second cosine similarity search scoped by `workspace_id`.
- [ ] **Interactive Citation UI:** Search bar returning matching passages with source page tags.

