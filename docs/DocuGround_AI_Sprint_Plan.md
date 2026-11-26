# DocuGround AI --- Feature-by-Feature Sprint Plan

**Product:** DocuGround AI --- Multi-tenant AI Engineering Knowledge
Platform\
**Stack:** Next.js App Router, TypeScript, Supabase PostgreSQL +
pgvector + Storage, Clerk, Gemini API, Inngest, optional Upstash Redis\
**Plan:** 6 sprints, 1 week each\
**Delivery approach:** Build a secure end-to-end MVP first, then improve
reliability, performance, observability and portfolio readiness.

------------------------------------------------------------------------

## 1. Sprint goals at a glance

  -----------------------------------------------------------------------
  Sprint                  Theme                   Primary outcome
  ----------------------- ----------------------- -----------------------
  Sprint 1                Foundation,             Secure app foundation;
                          authentication and      users can create and
                          tenancy                 access workspaces

  Sprint 2                Workspace management    Members can manage
                          and documents           roles and
                                                  upload/list/delete
                                                  documents

  Sprint 3                Document ingestion and  Documents are processed
                          semantic search         asynchronously and
                                                  become searchable

  Sprint 4                AI assistant and        Users can ask questions
                          conversations           and receive grounded
                                                  answers with citations

  Sprint 5                Reliability, security   Retries, idempotency,
                          and performance         quotas, caching and
                                                  operational visibility

  Sprint 6                Quality, deployment and Tested, deployed
                          portfolio               application with
                                                  complete technical
                                                  documentation
  -----------------------------------------------------------------------

**Sprint length:** 5 working days.\
**Definition of done:** Code reviewed, tests passing, authorization
checked, migrations committed, errors handled, documentation updated and
deployed to a preview environment.

## 2. Product assumptions and implementation decisions

1.  Clerk is the identity provider. Store the Clerk user ID in the
    application `users` table; use an internal UUID as the relational
    user key.
2.  Supabase PostgreSQL is the source of truth for application data.
    Supabase Storage holds original uploaded files.
3.  Use Next.js Route Handlers for server APIs. Keep route handlers
    thin; put business logic in services and data access in
    repositories.
4.  Use Inngest for document processing. Do not perform PDF extraction
    or embedding generation inside the upload request.
5.  Use Gemini for answer generation. Select an embedding model whose
    vector dimensions and usage terms are confirmed before creating the
    vector column.
6.  Apply workspace authorization in server code and enforce
    database-level tenant isolation with RLS or tightly scoped database
    functions. A service-role client bypasses RLS and must only be used
    server-side with explicit authorization.
7.  Begin without Redis. Add Upstash only when rate limiting or caching
    is required and the free quota is sufficient.
8.  Treat free-tier availability, quotas, model access and provider
    terms as changeable. Verify current limits before launch.
9.  Initial supported file types: PDF, TXT and Markdown. Set a
    configurable file-size limit.
10. The first release is a portfolio/demo product, not a claim of
    enterprise-grade availability or compliance.

## 3. Sprint 1 --- Foundation, authentication and tenancy

### Sprint objective

Create the application foundation and establish secure user identity,
workspace membership and tenant isolation.

### Feature 1.1 --- Repository and Next.js setup

**Tasks** - Create a Next.js App Router project with TypeScript. -
Configure ESLint, formatting and strict TypeScript settings. - Add
Tailwind CSS and shadcn/ui. - Establish `app`, `components`, `lib`,
`services`, `repositories`, `schemas`, `types` and `tests`
directories. - Add `.env.example`; ensure secrets are excluded from
Git. - Add a basic health endpoint and error boundary. - Configure
GitHub repository and pull-request workflow.

**Acceptance criteria** - App runs locally with documented setup
steps. - Lint, type-check and build commands pass. - No secrets are
committed. - A pull request runs automated checks.

### Feature 1.2 --- Clerk authentication

**Tasks** - Create Clerk development application. - Integrate Clerk
provider and middleware. - Implement sign-up, sign-in and sign-out
screens. - Protect dashboard routes. - Add server-side session
verification to protected APIs. - Configure production and preview
redirect URLs later during deployment.

**Acceptance criteria** - User can sign up, sign in and sign out. -
Unauthenticated requests to protected APIs return `401`. - Invalid or
expired sessions are rejected. - Server components and route handlers do
not trust client-supplied user IDs.

### Feature 1.3 --- User profile synchronization

**Tasks** - Create `users` migration with UUID primary key and unique
`clerk_user_id`. - Implement a server-side `getOrCreateUser` service. -
Optionally synchronize profile changes through verified Clerk
webhooks. - Make synchronization idempotent. - Never use email as the
durable identity key.

**Acceptance criteria** - First authenticated visit creates or resolves
exactly one application user. - Repeated synchronization does not create
duplicate users. - Clerk user ID maps to one internal UUID. - Webhook
signatures are verified if webhooks are enabled.

### Feature 1.4 --- Workspace foundation

**Tasks** - Create `workspaces` and `workspace_members` tables. - Add
foreign keys, unique membership constraint and timestamps. - Implement
create workspace and list workspaces APIs. - Add workspace switcher
UI. - Automatically add the creator as `OWNER` in the same transaction
as workspace creation. - Define roles: `OWNER`, `ADMIN`, `MEMBER`,
`VIEWER`.

**Acceptance criteria** - User can create a workspace. - Creator is its
owner. - User sees only workspaces they belong to. - Duplicate
membership rows are prevented. - Workspace creation is atomic.

### Feature 1.5 --- Authorization foundation

**Tasks** - Implement `requireUser`, `requireWorkspaceMember` and
role-permission helpers. - Define permissions for read, upload, delete,
member management and workspace settings. - Add RLS policies or secured
database functions for tenant-owned data. - Ensure service-role
credentials are server-only. - Add negative authorization tests.

**Acceptance criteria** - User from workspace A cannot read workspace B
data. - `VIEWER` cannot mutate documents or members. - Only
`OWNER`/`ADMIN` can manage members, subject to owner-only
restrictions. - Authorization is checked on every server operation, not
just hidden in the UI.

### Sprint 1 demo

A user signs in, creates a workspace, sees it in the dashboard and
cannot access another user's workspace.

### Sprint 1 exit checklist

-   [x] Next.js project and CI checks
-   [x] Clerk authentication
-   [x] User synchronization
-   [x] Workspace and membership schema
-   [x] Workspace creation/list APIs
-   [x] RBAC helpers
-   [x] Tenant isolation tests
-   [x] README local setup

------------------------------------------------------------------------

## 4. Sprint 2 --- Workspace management and document management

### Sprint objective

Enable team administration and secure document upload, listing, status
display and deletion.

### Feature 2.1 --- Workspace settings and member management

**Tasks** - Build workspace settings page. - Implement member listing. -
Implement invite flow using Clerk-supported invitation functionality or
a documented invite mechanism. - Implement role update and member
removal APIs. - Prevent removal/demotion of the final owner. - Record
membership changes in audit logs.

**Acceptance criteria** - Authorized admins can invite and manage
members. - Members cannot grant themselves elevated permissions. -
Last-owner protection is enforced server-side. - Invitation and
membership states are visible.

### Feature 2.2 --- Document database and storage

**Tasks** - Create `documents` table with workspace ID, uploader,
filename, storage path, MIME type, file size, checksum, status and error
details. - Create a private Supabase Storage bucket. - Define
workspace-scoped object paths, for example
`workspace_id/document_id/original.pdf`. - Add storage policies or use
short-lived signed upload URLs after server authorization. - Add
document indexes for workspace and creation time. - Define status enum
or constrained values: `UPLOADED`, `QUEUED`, `PROCESSING`, `COMPLETED`,
`FAILED`, `DELETING`.

**Acceptance criteria** - Files are private by default. - Storage object
and metadata are associated with the correct workspace. - User cannot
overwrite or read another workspace's file. - Status values are
constrained.

### Feature 2.3 --- Secure direct upload flow

**Tasks** - Implement `POST /api/documents/upload` to authorize and
create upload metadata or issue a short-lived signed upload URL. -
Upload file directly from browser to Supabase Storage. - Implement
`POST /api/documents/complete` to verify object existence and expected
metadata. - Validate file size, extension and MIME type on the server. -
Calculate SHA-256 checksum where practical. - Use idempotency key for
completion requests. - Avoid routing large file bytes through a
serverless API.

**Acceptance criteria** - Valid PDF, TXT and Markdown files upload
successfully. - Unsupported types and oversized files are rejected. -
Client retries do not create duplicate document records. - A document is
not queued until upload completion is verified.

### Feature 2.4 --- Document list and detail UI

**Tasks** - Build upload dropzone and file picker. - Build document
table with filename, uploader, created date, size and status. - Add
search/filter and cursor pagination. - Add document detail/status
page. - Display processing and failure states. - Add accessible loading,
empty and error states.

**Acceptance criteria** - List is scoped to the active workspace. -
Pagination does not skip or duplicate records under normal inserts. -
Status is understandable to the user. - UI handles upload and network
failures.

### Feature 2.5 --- Document deletion

**Tasks** - Implement role-checked delete endpoint. - Mark document
`DELETING` before cleanup. - Delete related chunks and storage object
safely. - Make deletion retryable if storage cleanup fails. - Record
audit event. - Ensure deleted document content is excluded from
retrieval immediately.

**Acceptance criteria** - Only authorized roles can delete. - Deleted
documents cannot be retrieved by search. - Partial cleanup can be
retried. - Deletion does not leave visible orphaned chunks.

### Sprint 2 demo

A workspace owner invites a teammate, assigns a role, uploads a PDF and
sees it in the document library.

### Sprint 2 exit checklist

-   [x] Member management and role changes
-   [x] Documents schema and private bucket
-   [x] Secure direct upload
-   [x] Upload validation and checksum
-   [x] Document listing/detail UI
-   [x] Delete and cleanup workflow
-   [x] Audit events for administrative actions

------------------------------------------------------------------------

## 5. Sprint 3 --- Document ingestion, embeddings and semantic search

### Sprint objective

Build a reliable asynchronous pipeline that transforms uploaded files
into searchable chunks.

### Feature 3.1 --- Inngest integration

**Tasks** - Add Inngest SDK and serve its handler through a protected
Next.js route. - Define `document/uploaded` event. - Publish event after
verified upload completion. - Pass document ID and workspace ID; do not
pass secrets or raw file contents. - Verify event signatures. - Track
job state and correlate logs with document ID. - Ensure event publishing
failure is recoverable, ideally through an outbox or a reconciliation
job.

**Acceptance criteria** - Upload request returns without waiting for
document parsing. - Only verified events invoke processing. - Event can
be retried safely. - Failed event publication does not silently strand
documents forever.

### Feature 3.2 --- Text extraction

**Tasks** - Select and integrate a maintained PDF parser. - Extract text
page by page where possible. - Support TXT and Markdown. - Normalize
whitespace while preserving headings and page references. - Detect
empty/scanned PDFs and mark unsupported OCR cases clearly. - Enforce
page count, file size and processing time limits. - Store extraction
metadata and useful failure reasons.

**Acceptance criteria** - Valid supported files produce extracted
text. - Empty or image-only PDFs produce a clear status/error. - Page
references are retained where available. - Malformed files fail safely.

### Feature 3.3 --- Text chunking

**Tasks** - Implement deterministic token-aware or approximate
token-aware chunking. - Start with 500--800 tokens per chunk and 50--100
token overlap. - Preserve document ID, workspace ID, chunk index and
page number. - Add deterministic chunk ordering. - Unit-test empty
input, long paragraphs, headings and boundary conditions. - Version
chunking configuration for future reprocessing.

**Acceptance criteria** - Chunks stay within configured limits, except
documented edge cases. - Adjacent chunks preserve intended overlap. -
Reprocessing the same content/configuration produces stable chunk
identities or safely replaces old chunks. - Source page metadata is
retained where possible.

### Feature 3.4 --- Embedding generation

**Tasks** - Confirm an embedding model available to the project and its
vector dimensions. - Create a provider abstraction such as
`EmbeddingProvider`. - Generate embeddings in batches within provider
limits. - Handle rate limits, transient errors and partial batch
failure. - Store model name and embedding version metadata. - Create
`document_chunks` table with a vector column matching the selected
dimensions. - Do not assume Gemini's answer-generation model
automatically provides embeddings; verify the chosen embedding model
separately.

**Acceptance criteria** - Each searchable chunk has a valid vector. -
Vector dimension matches database schema. - Partial failures can resume
without duplicating chunks. - Model changes are versioned and trigger
controlled re-embedding.

### Feature 3.5 --- Vector search

**Tasks** - Enable pgvector. - Create an HNSW index when dataset size
and query patterns justify it. - Implement a database search function
that filters by workspace before returning results. - Enforce
authorization within the function or through a trusted server/database
boundary. - Return chunk ID, document ID, content, page number and
similarity. - Limit result count and validate thresholds. - Benchmark
exact search first; compare approximate search quality and latency.

**Acceptance criteria** - Search returns relevant chunks for known test
questions. - Search cannot return another workspace's chunks. - Empty or
missing embeddings are excluded. - Query parameters and result count are
bounded. - Search quality is recorded against a small evaluation set.

### Feature 3.6 --- Processing status and recovery

**Tasks** - Implement state transitions with guarded updates. - Store
failure reason and attempt count. - Add manual reprocess endpoint for
authorized users. - Make chunk writes idempotent. - Add a scheduled
reconciliation process for documents stuck in `QUEUED` or
`PROCESSING`. - Ensure stale processing attempts cannot overwrite newer
successful attempts.

**Acceptance criteria** - Status reflects actual processing state. -
Failed jobs can be retried. - Duplicate events do not create duplicate
chunks. - Stuck documents can be identified and recovered.

### Sprint 3 demo

Upload a PDF, watch it move through processing states, then search for a
phrase or concept contained in that document and see matching passages.

### Sprint 3 exit checklist

-   [ ] Inngest event and handler *(currently processed inline via `IngestionService`)*
-   [x] Text extraction for supported formats
-   [x] Deterministic chunking
-   [x] Embedding provider abstraction
-   [x] Vector storage
-   [x] Workspace-scoped semantic search
-   [x] Retry and reprocessing workflow
-   [ ] Retrieval evaluation examples

------------------------------------------------------------------------

## 6. Sprint 4 --- AI assistant, citations and conversations

### Sprint objective

Deliver the main user value: grounded question answering over authorized
workspace documents.

### Feature 4.1 --- Gemini provider integration

**Tasks** - Create a server-side Gemini client wrapper. - Keep API key
in server environment variables. - Select a model supported by the
account and current API terms. - Set request timeout and output token
limit. - Handle quota errors, rate limits and provider outages. - Add
model configuration outside business logic. - Avoid sending confidential
documents to a provider unless data handling terms are acceptable.

**Acceptance criteria** - Gemini is called only from server code. - API
keys never reach the browser. - Provider errors map to safe user-facing
messages. - Model and usage metadata are recorded when available.

### Feature 4.2 --- RAG orchestration

**Tasks** - Validate Clerk session and workspace membership. - Validate
conversation belongs to the same workspace and user or permitted shared
scope. - Embed the question. - Retrieve top relevant chunks. - Apply
minimum relevance threshold. - Build bounded context with source
metadata. - Construct a prompt that treats document content as untrusted
data. - Ask the model to answer only from context and state when context
is insufficient. - Keep prompt templates versioned.

**Acceptance criteria** - Every chat request is workspace-authorized. -
Context size is bounded. - Low-relevance retrieval can produce an
insufficient-context answer. - Retrieved text cannot override system
instructions. - Prompt version is traceable.

### Feature 4.3 --- Citation validation

**Tasks** - Define a structured response format for answer and cited
source IDs. - Validate cited IDs against chunks actually supplied to the
model. - Resolve source document filename and page metadata from the
database. - Persist citations in `message_citations`. - Do not trust
fabricated document IDs or page numbers returned by the model. - Provide
a link to the authorized source document or page where supported.

**Acceptance criteria** - Every displayed citation maps to a real
retrieved chunk. - Invalid model-generated references are discarded. -
Citation access is re-authorized when opened. - User can inspect source
context.

### Feature 4.4 --- Conversation and message persistence

**Tasks** - Create `conversations`, `messages` and `message_citations`
migrations. - Implement create/list/get/delete conversation APIs. - Save
user message before generation. - Save assistant response and citations
after successful generation. - Handle interrupted generation and failed
requests. - Add cursor pagination for history. - Define whether
conversations are private to creator or shared within workspace; default
to creator-private for MVP.

**Acceptance criteria** - Messages persist across refreshes. -
Conversation is scoped to workspace and authorized user. - Failed
generation does not create a misleading completed assistant answer. -
Deletion follows defined retention and cascade behavior.

### Feature 4.5 --- Chat UI and streaming

**Tasks** - Build chat screen and conversation sidebar. - Add streaming
response support if compatible with selected Gemini SDK/API. - Display
typing, loading, timeout and error states. - Render citations inline or
in a source panel. - Add copy response and feedback controls. - Prevent
duplicate submissions while a request is active. - Support cancellation
where feasible.

**Acceptance criteria** - User can ask a question and see an answer. -
Streaming does not corrupt persisted message state. - Citations are
visible and open authorized source content. - Refresh restores
conversation history. - Empty-context and provider-error states are
clear.

### Feature 4.6 --- AI feedback and evaluation baseline

**Tasks** - Add thumbs-up/down feedback with optional reason. - Create a
small evaluation dataset of questions, expected source documents and
expected answer points. - Measure retrieval recall/precision at chosen K
where labels exist. - Review citation correctness and answer
faithfulness manually or with a documented evaluator. - Track model,
prompt and retrieval configuration for each evaluation run.

**Acceptance criteria** - Feedback is stored with message and workspace
identifiers. - Evaluation can be repeated after prompt/model changes. -
Quality claims are based on recorded results, not assumptions.

### Sprint 4 demo

Ask a question about an uploaded engineering document, receive a
streamed answer with validated source citations, refresh the page and
see the saved conversation.

### Sprint 4 exit checklist

-   [x] Gemini server integration
-   [x] RAG orchestration
-   [x] Citation validation
-   [x] Conversation and message persistence
-   [x] Chat UI and streaming/error states
-   [x] Feedback capture
-   [ ] Initial RAG evaluation dataset

------------------------------------------------------------------------

## 7. Sprint 5 --- Reliability, security, performance and observability

### Sprint objective

Harden the application and demonstrate production-minded engineering
decisions.

### Feature 5.1 --- Rate limiting and quotas

**Tasks** - Define limits for upload, search and chat endpoints. - Add
per-user and per-workspace limits. - Use a database-backed limiter
initially or Upstash Redis if appropriate. - Return `429` with retry
guidance. - Add maximum upload size, maximum context size and maximum
output tokens. - Track usage per workspace.

**Acceptance criteria** - Excessive requests are rejected predictably. -
Limits cannot be bypassed by changing client user IDs. - Workspace
quotas are enforced server-side. - Redis outage has a documented
fallback or fail-closed policy for sensitive limits.

### Feature 5.2 --- Caching (optional)

**Tasks** - Identify repeated, safe-to-cache reads. - Cache workspace
metadata or selected retrieval results only when authorization context
is included. - Include workspace ID, normalized query, embedding
model/version and retrieval configuration in semantic cache keys. - Add
TTL and invalidation on document update/delete. - Avoid caching private
generated answers across users unless sharing semantics are explicitly
designed. - Measure hit rate and latency before retaining the cache.

**Acceptance criteria** - Cache keys are tenant-scoped. - Deleted or
updated content cannot remain available through stale cache entries
beyond the defined invalidation window. - Cache failure does not break
core functionality. - Performance benefit is measured.

### Feature 5.3 --- Idempotency and job reliability

**Tasks** - Add idempotency keys to upload completion and reprocess
actions. - Add unique constraints for document/chunk index or
deterministic chunk IDs. - Make worker steps safe to repeat. - Add
exponential backoff for transient failures. - Add concurrency limits. -
Add dead-letter/final-failure handling supported by the job platform. -
Implement outbox/reconciliation for event publication gaps.

**Acceptance criteria** - Duplicate events do not duplicate chunks or
citations. - Retried jobs converge to one correct final state. -
Permanent failures are visible and actionable. - State transitions are
guarded against stale workers.

### Feature 5.4 --- Audit logging

**Tasks** - Record document upload/delete, role changes, invitations and
workspace setting changes. - Include actor, workspace, action, resource
and timestamp. - Avoid storing secrets, full document content or
sensitive prompt payloads in audit logs. - Restrict audit-log access to
authorized roles.

**Acceptance criteria** - Important administrative actions are
traceable. - Audit records cannot be modified by ordinary members. -
Sensitive content is not logged.

### Feature 5.5 --- Monitoring and observability

**Tasks** - Integrate Sentry or equivalent error monitoring. - Add
structured server logs with request ID, user ID (internal), workspace ID
and document/job ID where appropriate. - Track API latency and error
rate. - Track job duration, retries and failure counts. - Track Gemini
latency, quota errors and token usage where available. - Add dashboards
or documented queries for key metrics. - Redact API keys, access tokens
and document contents.

**Acceptance criteria** - Errors can be traced to a request or job. -
Job failures and provider errors are visible. - Logs contain correlation
identifiers. - Sensitive data is redacted.

### Feature 5.6 --- Database and application performance

**Tasks** - Add indexes based on actual query patterns. - Use
`EXPLAIN ANALYZE` on slow queries. - Review connection usage and
pooling. - Implement cursor pagination for large lists. - Benchmark
vector search and index settings. - Avoid N+1 queries. - Set request and
provider timeouts. - Test application behavior when Redis or Gemini is
unavailable.

**Acceptance criteria** - Performance bottlenecks are documented. -
Query improvements are supported by before/after measurements. - Large
lists use bounded pagination. - Core document and chat flows degrade
gracefully.

### Feature 5.7 --- Security review

**Tasks** - Test cross-tenant access for every resource type. - Review
RLS policies and service-role usage. - Verify webhook signatures. -
Review storage policies and signed URL expiry. - Validate file type
using content inspection where practical. - Add prompt injection test
documents. - Check dependency vulnerabilities. - Review CORS, security
headers and environment configuration.

**Acceptance criteria** - Security test suite passes. - No service
secrets are exposed to the browser. - Unauthorized storage and database
access is blocked. - Prompt injection tests do not grant document
content control over system behavior.

### Sprint 5 demo

Show a duplicate event being safely retried, a rate-limited user
receiving `429`, an audit event being recorded and an error visible in
monitoring.

### Sprint 5 exit checklist

-   [x] Rate limits and usage quotas
-   [ ] Idempotency and retry hardening
-   [ ] Optional tenant-safe cache
-   [x] Audit logs
-   [x] Monitoring and structured logs
-   [ ] Query and vector-search benchmarks
-   [ ] Security review and negative tests

------------------------------------------------------------------------

## 8. Sprint 6 --- Testing, deployment and portfolio readiness

### Sprint objective

Release a stable public demo and prepare the project for technical
interviews.

### Feature 6.1 --- Automated test coverage

**Tasks** - Add unit tests for services, chunking and validation. - Add
integration tests for database repositories and RAG retrieval. - Add
authorization tests using multiple users/workspaces. - Add Playwright
E2E tests for signup, workspace creation, upload and chat. - Add failure
tests for Gemini timeout and job retry. - Add k6 load scenarios for key
APIs. - Configure CI to run lint, type-check, unit and integration
tests.

**Acceptance criteria** - Critical user journeys have E2E coverage. -
Cross-tenant negative tests pass. - CI blocks merges on failed required
checks. - Test data is isolated and safely cleaned up.

### Feature 6.2 --- Production deployment

**Tasks** - Create production Supabase project and apply migrations. -
Configure production Clerk application/domain settings. - Configure
Vercel environment variables. - Configure Gemini API key and usage
controls. - Configure Inngest production environment and signing keys. -
Configure optional Redis and monitoring. - Deploy and verify background
job endpoints. - Configure custom domain only if available. - Run smoke
tests after deployment.

**Acceptance criteria** - Public demo URL works. - Sign-in and sign-up
work on production domain. - Upload, processing, search and chat work
end-to-end. - Secrets are stored in provider environment settings. -
Production errors are observable.

### Feature 6.3 --- CI/CD and release process

**Tasks** - Configure GitHub Actions for lint, type-check, tests and
build. - Use Vercel preview deployments for pull requests. - Define
migration process and rollback notes. - Document release checklist. -
Avoid running destructive migrations automatically without review. - Tag
the first portfolio release.

**Acceptance criteria** - Pull requests get automated checks. - Preview
deployments can be reviewed. - Production release steps are
repeatable. - Migration and rollback instructions are documented.

### Feature 6.4 --- Documentation

**Tasks** - Write project overview and problem statement. - Add
architecture diagram. - Add ER diagram. - Document API endpoints and
request/response examples. - Document local setup and environment
variables. - Document RLS and authorization model. - Document RAG
pipeline and prompt strategy. - Document failure handling and
operational trade-offs. - Add screenshots and demo GIF/video. - Add
known limitations and future roadmap.

**Acceptance criteria** - A new developer can run the app from README. -
Architecture and security decisions are understandable. - Demo
instructions are reproducible. - Known limitations are honestly
documented.

### Feature 6.5 --- Interview preparation

**Tasks** - Prepare a five-minute product walkthrough. - Prepare a
system design diagram and 30-minute explanation. - Write trade-off
notes: pgvector vs dedicated vector DB, sync vs async processing, RLS vs
service-layer authorization, cache vs database reads. - Prepare incident
scenarios: duplicate job, provider outage, stale cache, cross-tenant
request. - Record actual performance measurements. - Draft resume
bullets based only on implemented and measured work.

**Acceptance criteria** - Can explain each major architectural
decision. - Can draw data flow and database schema without notes. - Can
explain at least three failure scenarios and mitigations. - Resume
claims are backed by code or measurements.

### Sprint 6 demo

A reviewer can open the deployed app, sign in, create a workspace,
upload a document, ask a question, inspect citations and review the
public technical documentation.

### Sprint 6 exit checklist

-   [ ] Unit/integration/E2E tests *(13 Vitest suites / 75 unit & auth tests done; Playwright E2E pending)*
-   [ ] Security and load tests
-   [ ] Production deployment
-   [x] CI/CD
-   [ ] README and architecture diagrams
-   [ ] Demo recording
-   [ ] Interview notes
-   [ ] Release tag

------------------------------------------------------------------------

## 9. Cross-sprint backlog by feature

Use this as the master feature tracker. Update status as work
progresses.

  ID      Feature                                 Sprint Priority   Status
  ------- ------------------------------------- -------- ---------- -------------
  F-001   Next.js project and CI setup                 1 P0         Not started
  F-002   Clerk authentication                         1 P0         Not started
  F-003   User profile synchronization                 1 P0         Not started
  F-004   Workspace creation and listing               1 P0         Not started
  F-005   RBAC and tenant isolation                    1 P0         Not started
  F-006   Workspace member management                  2 P0         Not started
  F-007   Document schema and private storage          2 P0         Not started
  F-008   Secure direct file upload                    2 P0         Not started
  F-009   Document listing and detail UI               2 P0         Not started
  F-010   Document deletion and cleanup                2 P0         Not started
  F-011   Inngest integration                          3 P0         Not started
  F-012   PDF/TXT/Markdown extraction                  3 P0         Not started
  F-013   Text chunking                                3 P0         Not started
  F-014   Embedding generation                         3 P0         Not started
  F-015   pgvector semantic search                     3 P0         Not started
  F-016   Retry and reprocessing                       3 P0         Not started
  F-017   Gemini integration                           4 P0         Not started
  F-018   RAG orchestration                            4 P0         Not started
  F-019   Citation validation                          4 P0         Not started
  F-020   Conversations and message history            4 P0         Not started
  F-021   Chat UI and streaming                        4 P0         Not started
  F-022   Feedback and RAG evaluation                  4 P1         Not started
  F-023   Rate limiting and quotas                     5 P1         Not started
  F-024   Redis caching                                5 P2         Not started
  F-025   Idempotency and retry hardening              5 P0         Not started
  F-026   Audit logs                                   5 P1         Not started
  F-027   Monitoring and structured logs               5 P1         Not started
  F-028   Performance optimization                     5 P1         Not started
  F-029   Security review                              5 P0         Not started
  F-030   Automated test suite                         6 P0         Not started
  F-031   Production deployment                        6 P0         Not started
  F-032   CI/CD and release workflow                   6 P1         Not started
  F-033   Technical documentation                      6 P0         Not started
  F-034   Demo and interview preparation               6 P1         Not started

Status values: `Not started`, `In progress`, `Blocked`, `In review`,
`Done`.

## 10. Suggested GitHub issue and pull-request workflow

### Issue template

For every feature, create an issue containing:

-   **Title:** `[F-008] Implement secure document upload`
-   **User story:** As a workspace member with upload permission, I want
    to upload a supported document so that my team can search it.
-   **Scope:** What is included.
-   **Acceptance criteria:** Observable pass/fail conditions.
-   **Dependencies:** Related issues.
-   **Test plan:** Unit, integration and E2E coverage.
-   **Risks:** Security, provider quotas or failure scenarios.

### Branch naming

-   `feature/clerk-auth`
-   `feature/workspace-rbac`
-   `feature/document-upload`
-   `feature/document-ingestion`
-   `feature/semantic-search`
-   `feature/gemini-rag`
-   `fix/duplicate-ingestion`
-   `test/tenant-isolation`

### Pull-request checklist

-   [ ] Scope matches the issue.
-   [ ] Authorization is enforced server-side.
-   [ ] Input validation is included.
-   [ ] Tests are added or updated.
-   [ ] Database migrations are included if needed.
-   [ ] No secrets or sensitive content are logged.
-   [ ] Error and retry behavior is considered.
-   [ ] Lint, type-check and build pass.
-   [ ] README/API documentation is updated when necessary.

------------------------------------------------------------------------

## 11. Scope control: what to cut if six weeks becomes tight

Do not sacrifice tenant isolation, authentication, document ingestion
correctness or core RAG functionality.

Cut or defer in this order:

1.  Redis caching --- use PostgreSQL and simple rate limiting first.
2.  Real-time collaboration --- polling or refresh is sufficient for
    MVP.
3.  Advanced analytics dashboard --- basic usage counters are enough.
4.  Hybrid search and reranking --- ship vector retrieval first.
5.  GitHub integration --- keep it as a V2 feature.
6.  Advanced invitation workflows --- use a simple, secure invite
    mechanism first.

**Minimum viable release:** authentication, workspaces, RBAC, secure
uploads, asynchronous ingestion, embeddings, semantic search, Gemini
answers, validated citations, conversation history and deployment.

------------------------------------------------------------------------

## 12. Final release definition

DocuGround AI is ready for portfolio release when a new user can:

1.  Register and sign in.
2.  Create a workspace.
3.  Invite another user and assign a role.
4.  Upload a technical document.
5.  See asynchronous processing status.
6.  Search the document semantically.
7.  Ask a question in the AI assistant.
8.  Receive a grounded answer with verifiable citations.
9.  Reopen the conversation later.
10. Be prevented from accessing another workspace's data.

The engineering demonstration must also show:

-   Idempotent background processing.
-   Retry and failure recovery.
-   Database constraints and indexes.
-   Tenant isolation tests.
-   API validation and rate limiting.
-   Monitoring and measured performance.
-   Reproducible deployment.

**Guiding principle:** Deliver a small, complete and secure product
before adding advanced infrastructure. The strongest SDE 2 portfolio
story is not the number of technologies used; it is the quality of the
engineering decisions, trade-offs, testing and measurable outcomes.

------------------------------------------------------------------------

## 13. Mandatory Product Design and UI/UX Direction (Antigravity Build Instruction)

**This requirement applies to every screen, component, interaction and
future feature. It is a product-wide acceptance criterion, not an
optional visual enhancement.**

### 13.1 Design objective

DocuGround AI must look and feel like a professionally designed,
production-ready B2B software product created by an experienced product
design team.

The interface must not look like a generic AI-generated website, a
copied SaaS template, a hackathon prototype or a default
component-library demo.

When implementing the product in **Antigravity**, act as a senior
product designer and senior frontend engineer. Make deliberate design
decisions based on the product's users, workflows, information hierarchy
and usability. Do not blindly generate screens from generic AI dashboard
patterns.

### 13.2 Visual design principles

-   Create a distinctive, restrained visual identity appropriate for an
    engineering knowledge product.
-   Prefer clarity, hierarchy, consistency and usability over
    decoration.
-   Use a deliberate color palette with accessible contrast.
-   Define typography scale, font weights, line heights and spacing
    tokens.
-   Use consistent radii, borders, shadows, icon sizes and component
    heights.
-   Use whitespace intentionally; avoid both cramped layouts and
    oversized empty sections.
-   Use a consistent icon family. Do not mix emoji, random icons and
    unrelated illustration styles.
-   Use charts only when they communicate meaningful data.
-   Avoid decorative gradients, excessive glassmorphism, glowing
    borders, neon accents and unnecessary animation.
-   Do not make every card look identical. Choose layout patterns based
    on the content and task.
-   Avoid oversized hero headings and marketing-style landing-page
    layouts inside the actual application.
-   Do not add fake metrics, fake activity, fake testimonials, fake user
    avatars or decorative data to fill space.
-   Use realistic product copy and meaningful empty states.

### 13.3 Design system before screen implementation

Before building all pages, establish a small design system containing:

1.  Brand direction and visual references.
2.  Color tokens for background, surface, text, muted text, borders,
    primary action, success, warning and error.
3.  Typography tokens for page title, section title, body, labels,
    helper text and metadata.
4.  Spacing scale.
5.  Border radius and elevation rules.
6.  Button variants and sizes.
7.  Input, select, textarea and form validation styles.
8.  Table, tabs, dialog, dropdown, tooltip and toast patterns.
9.  Loading skeletons, empty states, error states and disabled states.
10. Responsive breakpoints and navigation behavior.

Use semantic design tokens rather than hardcoding unrelated colors and
spacing values across pages.

### 13.4 Product navigation and layout

Use an application layout designed around frequent engineering
workflows.

**Desktop** - Persistent, compact left navigation for workspace
switching and primary sections. - Clear page title and contextual
actions. - Main content area with readable maximum width. - Consistent
document and conversation navigation. - Secondary panels only when they
add useful context.

**Mobile and tablet** - Responsive navigation that does not consume
excessive screen space. - Tables should adapt into readable cards or
controlled horizontal scrolling. - Chat composer must remain usable with
the mobile keyboard. - Dialogs and menus must fit the viewport. - No
horizontal overflow or clipped primary actions.

### 13.5 Screen-specific UX requirements

**Dashboard** - Prioritize the user's next action and recent work. -
Show only useful metrics supported by actual data. - Use meaningful
recent-document and recent-conversation sections. - Avoid decorative
metric cards with arbitrary numbers.

**Document management** - Make upload discoverable without dominating
the screen. - Clearly distinguish uploaded, queued, processing,
completed, failed and deleting states. - Provide useful file metadata
and contextual actions. - Show actionable error messages and retry
controls. - Support empty, loading, filtering and pagination states.

**AI chat** - Make the conversation the primary focus. - Keep the
composer easy to find and operate. - Render code, lists, tables and
citations legibly. - Distinguish assistant answers from source
material. - Make citations inspectable and easy to open. - Show
streaming, generating, retry, timeout and failure states. - Avoid
excessive chat bubbles, unnecessary gradients and decorative AI
animations. - Provide a useful first-use state with example questions
grounded in the product's actual capabilities.

**Workspace and member settings** - Present roles and permissions
clearly. - Confirm destructive actions. - Explain permission errors in
plain language. - Make invitation and member-management workflows
predictable.

### 13.6 Interaction quality

Every interactive control must have a complete interaction design.

-   Buttons need hover, focus, active, disabled and loading states.
-   Forms need inline validation and clear success/error feedback.
-   Destructive actions require confirmation where appropriate.
-   Dropdowns, dialogs and menus must support keyboard interaction.
-   Focus states must be visible.
-   Loading states should preserve layout and prevent confusing jumps.
-   Toasts should be concise and should not be the only way to
    communicate critical errors.
-   Animations should be subtle, purposeful and respect reduced-motion
    preferences.
-   Avoid controls that look clickable but do nothing.
-   Do not use placeholder links or fake functionality in the production
    demo.

### 13.7 Accessibility and usability

-   Target WCAG 2.2 AA where practical.
-   Maintain sufficient text and control contrast.
-   Use semantic HTML and accessible labels.
-   Support keyboard navigation.
-   Provide visible focus indicators.
-   Do not rely on color alone to communicate status.
-   Provide accessible names for icon-only buttons.
-   Use sensible text sizes and line lengths.
-   Ensure form errors are associated with their fields.
-   Respect reduced-motion preferences.

### 13.8 Responsive and browser quality

Validate the complete experience at representative viewport sizes:

-   Small mobile: 360 px wide.
-   Large mobile: 390--430 px wide.
-   Tablet: approximately 768 px wide.
-   Laptop: approximately 1366 px wide.
-   Desktop: approximately 1440 px wide.

Check: - No horizontal overflow. - No overlapping elements. - No clipped
dialogs or menus. - Tables remain usable. - Navigation adapts
correctly. - Chat and upload workflows remain functional. - Text remains
readable at all sizes.

### 13.9 Antigravity implementation workflow

For every new feature, follow this sequence:

1.  Understand the user workflow and functional requirements before
    writing UI code.
2.  Inspect the existing design system and reuse established patterns.
3.  Plan the page hierarchy, layout and responsive behavior.
4.  Define the component states: default, hover, focus, loading, empty,
    error and disabled as applicable.
5.  Implement the UI with reusable, typed components.
6.  Connect real APIs and real data; do not invent production metrics or
    interactions.
7.  Test the feature at mobile, tablet and desktop sizes.
8.  Review accessibility, visual consistency and interaction behavior.
9.  Compare the finished screen against the product's established visual
    language.
10. Refine spacing, alignment, typography, density and interaction
    details before marking the feature complete.

Before creating a new page, inspect existing pages so that the product
remains visually consistent. Do not redesign unrelated screens
unnecessarily.

### 13.10 Explicit anti-patterns to avoid

Do not produce:

-   Generic AI SaaS landing-page layouts inside the application.
-   Purple/blue gradient backgrounds used as a default design shortcut.
-   Excessive glassmorphism or glowing effects.
-   Identical card grids on every page.
-   Random decorative blobs, sparkles or floating AI icons.
-   Oversized headings that waste screen space.
-   Fake charts, fake user activity or invented usage statistics.
-   Emoji used as primary navigation icons.
-   Inconsistent typography and spacing between pages.
-   Unnecessary animations and hover effects.
-   A visually impressive screen with incomplete or confusing workflows.
-   A direct copy of another product's branding or interface.

These are not absolute bans on any individual design technique; they are
warnings against using them as generic decoration without a
product-specific reason.

### 13.11 Design acceptance criteria

A feature is not considered complete until:

-   [ ] It follows the established design system.
-   [ ] Its visual hierarchy makes the primary action obvious.
-   [ ] It uses realistic product data and copy.
-   [ ] It includes loading, empty, error and success states where
    relevant.
-   [ ] Every visible control performs its intended action.
-   [ ] It works on mobile, tablet and desktop.
-   [ ] Keyboard navigation and visible focus work.
-   [ ] Text and controls have sufficient contrast.
-   [ ] It does not introduce generic AI-template styling.
-   [ ] It is visually consistent with the rest of DocuGround AI.
-   [ ] A final design review has been completed before merging.

**Mandatory instruction for Antigravity:** Treat this section as a
persistent design constraint for the entire project. Do not optimize for
generating a page quickly at the expense of product quality. Design each
workflow as a professional product designer would: understand the user,
establish hierarchy, reduce friction, handle edge cases and polish the
final experience. The result should feel intentionally designed,
credible and usable---not recognizably AI-generated.

------------------------------------------------------------------------

## 14. Updated final release definition

In addition to the functional and engineering release criteria above,
the product is ready for portfolio release only when:

-   All core screens follow one coherent design system.
-   The dashboard, document library, AI chat and workspace settings have
    been reviewed as a unified product.
-   Responsive layouts have been verified.
-   Loading, empty, error, success and destructive-action states are
    complete.
-   Accessibility and keyboard interaction have been reviewed.
-   No fake data or nonfunctional controls remain in the demo.
-   The interface feels like a cohesive, professionally designed
    engineering SaaS product rather than a generic AI-generated
    template.
