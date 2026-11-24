# DocuGround AI — Comprehensive Manual Testing Guide

**Document Purpose:** A living, step-by-step manual testing guide for every feature in DocuGround AI.  
**Maintained Status:** Continuously updated as each feature milestone completes.  
**Last Updated:** November 2026 (Phase 1 & Phase 2 Verified)

---

## 1. Quick Test Environment Setup

Before starting manual tests, ensure your local development server is running:

```bash
# In your terminal inside docuground-ai:
npm run dev
```

* **Local App URL:** [http://localhost:3000](http://localhost:3000)
* **Sample Test Files Directory:** [docs/sample-documents/](file:///home/vivek/Downloads/docuground-ai/docs/sample-documents)
  * `api-security-policy.pdf` (PDF format test)
  * `system-architecture.md` (Markdown format test)
  * `incident-response-runbook.txt` (Plain text format test)

---

## 2. Foundation, Authentication & Tenancy Verification

### Test Case 1.1: Landing Page & Public Navigation
* **URL:** `http://localhost:3000/`
* **Steps:**
  1. Open the home page.
  2. Verify the hero headline: *"Ask your project docs anything. Get instant answers you can trust."*
  3. Click **Live Demo** in the top navigation bar &rarr; the page smoothly scrolls to the live document mockup.
  4. Click **How It Works** and **FAQ** &rarr; verify anchor links jump to the respective sections.
* **Expected Result:** Clean responsive layout, clear value-driven copy with zero broken links.

---

### Test Case 1.2: Clerk Authentication Modal
* **URL:** `http://localhost:3000/`
* **Steps:**
  1. Click the **Get Started** button in the hero or top navbar.
  2. A Clerk modal will appear with options to sign up via Email or OAuth.
  3. Click **Sign In** &rarr; modal toggles to the login interface.
* **Expected Result:** Authentication modals open smoothly without full-page reloads.

---

### Test Case 1.3: Workspace Creation & Atomic Owner Assignment
* **URL:** `http://localhost:3000/dashboard`
* **Steps:**
  1. Sign in to your account.
  2. In the left sidebar, click the **Workspace Switcher** dropdown.
  3. Click **+ Create Workspace**.
  4. Enter:
     * **Workspace Name:** `Engineering Core`
     * **URL Slug (optional):** `eng-core`
  5. Click **Create Workspace**.
* **Expected Result:**
  * Workspace is created immediately.
  * Your account is atomically assigned as the **Owner** (`OWNER` role).
  * The switcher updates and reflects `Engineering Core` as the active workspace.

---

### Test Case 1.4: Operational API Health Check
* **URL:** `http://localhost:3000/api/health`
* **Steps:**
  1. Open the URL in a fresh browser tab.
* **Expected Result:** Returns HTTP 200 with JSON payload:
  ```json
  {
    "status": "ok",
    "service": "docuground-api",
    "timestamp": "2026-..."
  }
  ```

---

### Test Case 1.5: User Avatar & Session Management in Dashboard
* **URL:** `http://localhost:3000/dashboard`
* **Steps:**
  1. Look at the top-right corner of the dashboard navigation bar.
  2. Notice the **User Avatar** matching the landing page (`UserButton`), accompanied by your full name, primary email address, and active security status.
  3. Look at the **Overview** banner on `/dashboard` &rarr; verify the avatar and personalized greeting (*"Welcome, [Name]!"*) with active workspace badge.
  4. Click the **User Avatar** &rarr; verify the Clerk account management popover opens with account settings and sign-out options.
* **Expected Result:** Consistent avatar presence across both the public landing page and authenticated dashboard views.

---

### Test Case 1.6: Global Theme Switching (Light, Dark, System)
* **URL:** `http://localhost:3000/` and `http://localhost:3000/dashboard`
* **Steps:**
  1. On the landing page header or dashboard top navbar, click the **Theme Toggle** (Sun/Moon icon).
  2. Select **Dark** &rarr; verify instantaneous smooth switch to deep dark theme across all cards, typography, and borders.
  3. Select **Light** &rarr; verify clean, high-contrast light theme.
  4. Select **System** &rarr; verify automatic synchronization with operating system theme preference.
  5. Navigate to **Workspace Settings** (`/settings`) &rarr; test the **Appearance & Theme Preferences** card.
* **Expected Result:** Immediate, persistent global theme switching across the entire application without page reload.

---

## 3. Workspace Management & Document Pipeline Verification

### Test Case 2.1: Workspace Settings Inspection
* **URL:** `http://localhost:3000/settings`
* **Steps:**
  1. In the sidebar, click **Workspace Settings**.
  2. Verify the workspace metadata card:
     * Workspace Name displays correctly.
     * URL slug is formatted properly (`eng-core`).
     * Workspace UUID is displayed.
     * Current user role badge displays `OWNER`.
* **Expected Result:** Clear tenant metadata with active security indicators (Row-Level Security, Scoped Storage).

---

### Test Case 2.2: Team Member Listing
* **URL:** `http://localhost:3000/settings/members`
* **Steps:**
  1. Click **Team & Roles** in the sidebar.
  2. Inspect the member table.
* **Expected Result:**
  * Your user account is listed with your name, email, avatar/initials, joined date, and `OWNER` role badge.
  * A `You` badge identifies your current session.

---

### Test Case 2.3: Inviting a Teammate
* **URL:** `http://localhost:3000/settings/members`
* **Steps:**
  1. Click the **Invite Teammate** button in the top right.
  2. Enter email: `alex.dev@company.com`.
  3. Select role: **Member (Upload and query docs)**.
  4. Click **Send Invitation**.
* **Expected Result:**
  * Dialog closes.
  * `alex.dev@company.com` appears immediately in the table with role badge `MEMBER`.

---

### Test Case 2.4: Role Updating with Role Hierarchy Rules
* **URL:** `http://localhost:3000/settings/members`
* **Steps:**
  1. Find `alex.dev@company.com` in the members table.
  2. Use the role dropdown to change their role from `Member` to `Admin`.
* **Expected Result:** Role updates immediately and the badge reflects `ADMIN`.

---

### Test Case 2.5: Last-Owner Protection Enforcement via Custom Confirmation Modal
* **URL:** `http://localhost:3000/settings/members`
* **Steps:**
  1. On your own account (the only `OWNER`), click **Remove**.
  2. Notice the custom **Leave Workspace** confirmation modal appears with title, warning, and confirmation buttons.
  3. Click **Leave Workspace**.
* **Expected Result:**
  * The server rejects the action.
  * A red alert displays:  
    `"Action rejected: Cannot remove the last owner of the workspace"`.
  * The workspace is safely protected from becoming an orphaned workspace without an owner.

---

### Test Case 2.6: File Upload Dropzone Format Validation (Negative Test)
* **URL:** `http://localhost:3000/documents`
* **Steps:**
  1. Click **Document Library** in the sidebar.
  2. Try selecting or dragging an unsupported file (e.g., an image `.png` or archive `.zip`).
* **Expected Result:** The dropzone rejects the file immediately with the message:  
  `"Unsupported file format. Please upload PDF, Markdown (.md), or Text (.txt)."`

---

### Test Case 2.7: Uploading Supported Documents (PDF, Markdown, TXT)
* **URL:** `http://localhost:3000/documents`
* **Steps:**
  1. Drag and drop [docs/sample-documents/api-security-policy.pdf](file:///home/vivek/Downloads/docuground-ai/docs/sample-documents/api-security-policy.pdf) into the dropzone.
  2. Click **Start Upload**.
  3. Repeat for [docs/sample-documents/system-architecture.md](file:///home/vivek/Downloads/docuground-ai/docs/sample-documents/system-architecture.md) and [docs/sample-documents/incident-response-runbook.txt](file:///home/vivek/Downloads/docuground-ai/docs/sample-documents/incident-response-runbook.txt).
* **Expected Result:**
  * Progress bar animates to 100%.
  * Success message displays: `"Document uploaded and queued successfully!"`.
  * All 3 files appear in the **All Documents** table with their respective file sizes, icons, upload dates, and a `Queued` status badge.

---

### Test Case 2.8: Document Search and Status Filter
* **URL:** `http://localhost:3000/documents`
* **Steps:**
  1. In the search bar above the table, type `architecture`.
     * **Expected Result:** Table instantly filters to show only `system-architecture.md`.
  2. Clear the search bar.
  3. In the status dropdown, select `Queued`.
     * **Expected Result:** Shows all documents with status `QUEUED`.

---

### Test Case 2.9: Safe Document Deletion via Custom Confirmation Modal
* **URL:** `http://localhost:3000/documents`
* **Steps:**
  1. Click the trash can icon on the row for `incident-response-runbook.txt`.
  2. Notice the **Custom Confirmation Modal** appears (replacing default browser dialogs) with warning badge, document title, and destructive action description.
  3. Click **Cancel** &rarr; verify dialog dismisses and document remains intact.
  4. Click the trash can icon again and click **Delete Document** in the modal.
* **Expected Result:**
  * Modal animates a loading spinner during deletion.
  * Document is removed from the table and deleted from storage.
  * If an error occurs, a styled red alert banner appears above the search bar (no browser alerts).

---

## 4. Document Ingestion, Embeddings & Semantic Search Verification

### Test Case 3.1: Document Upload & End-to-End Ingestion
* **URL:** `http://localhost:3000/documents`
* **Sample Test File:** `docs/sample-documents/api-security-policy.pdf`
* **Steps:**
  1. Ensure dev server is running (`npm run dev`).
  2. Navigate to `http://localhost:3000/documents`.
  3. Drag and drop or upload `docs/sample-documents/api-security-policy.pdf`.
  4. Once upload completes, the file enters the asynchronous processing pipeline:
     * Immediately transitions from `UPLOADED` &rarr; `QUEUED`.
     * The ingestion pipeline downloads the file, extracts text page-by-page, generates 500–800 token overlapping chunks, calls Gemini for 768-dim embeddings, and stores them in `document_chunks`.
     * On completion, the document badge updates to **`COMPLETED`**.
* **Expected Result:** Document smoothly processes to `COMPLETED` without manual intervention or UI freezing.

---

### Test Case 3.2: Inspecting Chunks in Supabase Table Editor
* **URL:** [Supabase Dashboard &rarr; Table Editor &rarr; `document_chunks`](https://supabase.com/dashboard/project/auuoquxeitxascnuyorb/editor)
* **Steps:**
  1. Open the Supabase Table Editor for `document_chunks`.
  2. Locate the rows generated for your uploaded document.
* **Expected Result:**
  * Multiple rows created with sequential `chunk_index` (0, 1, 2...).
  * `page_number` correctly reflects the source PDF page (e.g. `1`).
  * `embedding` column contains 768-dimensional float arrays.
  * `workspace_id` strictly matches the active workspace.

---

### Test Case 3.3: Semantic Similarity Search via API
* **Endpoint:** `POST /api/workspaces/[workspaceId]/search`
* **Test via Terminal (curl):**
  ```bash
  # In your terminal, test a natural language question:
  curl -X POST http://localhost:3000/api/workspaces/<YOUR_WORKSPACE_ID>/search \
    -H "Content-Type: application/json" \
    -d '{
      "query": "What is the token expiration policy?",
      "matchThreshold": 0.3,
      "matchCount": 5
    }'
  ```
* **Expected Result:**
  * Returns HTTP 200 with matching chunks ordered by cosine similarity (`similarity` score between 0.0 and 1.0).
  * Returns the exact paragraph from Section 1 (*"Tokens expire after exactly 60 minutes..."*) with `page_number: 1`.

---

### Test Case 3.4: Workspace Isolation & Security Boundary
* **Steps:**
  1. Query the search endpoint using a different `workspaceId` (or an unauthenticated session).
* **Expected Result:**
  * Returns HTTP 403 Forbidden (*"Access denied: You do not have permission to search documents"*).
  * Chunks from Workspace A can never leak or be retrieved by Workspace B.

---

### Test Case 3.5: Document Reprocessing
* **Endpoint:** `POST /api/workspaces/[workspaceId]/documents/[docId]/reprocess`
* **Steps:**
  1. Trigger reprocess for an existing document:
     ```bash
     curl -X POST http://localhost:3000/api/workspaces/<YOUR_WORKSPACE_ID>/documents/<DOC_ID>/reprocess
     ```
* **Expected Result:**
  * Previous chunks for that document are cleared.
  * Document transitions to `QUEUED` &rarr; `PROCESSING` &rarr; `COMPLETED`.
  * New embeddings are generated and re-inserted cleanly without duplicate chunk index errors.

---

## 5. Automated Verification Commands

Run these automated commands anytime before deploying or committing changes:

```bash
# 1. Type check the entire codebase:
npm run type-check

# 2. Run all unit and integration test suites:
npm test

# 3. Verify production Next.js build:
npm run build
```

