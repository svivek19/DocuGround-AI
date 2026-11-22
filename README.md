# DocuGround AI --- Multi-Tenant AI Engineering Knowledge Platform

DocuGround AI is an enterprise-grade AI knowledge platform featuring database-enforced multi-tenant isolation, Clerk authentication, Supabase PostgreSQL, and granular Role-Based Access Control (RBAC).

---

## 🛠️ Stack & Architecture

- **Frontend / Framework:** Next.js 14 App Router, TypeScript (Strict), Tailwind CSS
- **Authentication:** Clerk with server-side session verification (`clerkMiddleware`, `auth()`, `currentUser()`)
- **Database & Isolation:** Supabase PostgreSQL with Row Level Security (RLS) & atomic database functions
- **RBAC:** 4-tier role hierarchy (`OWNER`, `ADMIN`, `MEMBER`, `VIEWER`) enforced at API and database layers
- **Testing:** Vitest for positive/negative authorization and cross-tenant isolation testing

---

## 📁 Repository Structure

```
├── app/
│   ├── (dashboard)/
│   │   ├── dashboard/page.tsx     # Workspace overview & RBAC visualizer
│   │   └── layout.tsx             # App shell with persistent navigation
│   ├── api/
│   │   ├── health/route.ts        # Health check endpoint
│   │   ├── workspaces/route.ts    # Workspaces listing & atomic creation
│   │   ├── workspaces/[id]/...    # Tenant-checked workspace details
│   │   └── webhooks/clerk/...     # Cryptographic user sync webhook
│   ├── sign-in/[[...sign-in]]/    # Clerk Sign-In route
│   ├── sign-up/[[...sign-up]]/    # Clerk Sign-Up route
│   ├── layout.tsx                 # Root layout with ClerkProvider
│   ├── page.tsx                   # Landing page
│   └── globals.css                # Semantic B2B design system tokens
├── components/
│   ├── layout/app-shell.tsx       # Compact B2B navigation shell
│   ├── ui/                        # Reusable UI components (button, card, input, badge, dialog)
│   └── workspace/                 # Workspace switcher & creation modal
├── lib/
│   ├── auth/                      # RBAC matrix & session verification helpers
│   ├── supabase/                  # Supabase clients (client & service-role)
│   └── utils.ts                   # Tailwind utility helpers
├── repositories/                  # Clean database data access layer
├── schemas/                       # Zod validation schemas
├── services/                      # Business logic layer
├── supabase/migrations/           # SQL DDL & Row Level Security policies
└── tests/                         # Vitest RBAC, Tenant Isolation & API test suites
```

---

## 🚀 Local Development Setup

### 1. Prerequisites
- Node.js >= 20.x
- npm >= 10.x

### 2. Environment Variables
Copy the example environment file:
```bash
cp .env.example .env.local
```

Configure your credentials:
```env
# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

### 3. Database Migration
Apply the database foundation migration located at:
`supabase/migrations/20261122000001_foundation.sql` in your Supabase SQL Editor.

### 4. Running the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🧪 Verification & Automated Testing

### Automated Test Suite
Run the unit and tenant isolation tests:
```bash
npm test
```
The test suite validates:
1. **RBAC Matrix Tests (`tests/rbac.test.ts`):**
   - OWNER permissions: full deletion, member role updates, workspace settings.
   - ADMIN permissions: member invites, document operations, blocked from workspace deletion or managing OWNER.
   - MEMBER permissions: read, upload, chat query, blocked from deletion or member management.
   - VIEWER permissions: strict read-only and chat, blocked from all mutations.
2. **Tenant Isolation Tests (`tests/workspace.test.ts`):**
   - User from Workspace B is blocked when attempting to read Workspace A.
   - User only receives workspaces they belong to.
   - Atomic creator assignment as OWNER upon workspace creation.
3. **Health Check Endpoint (`tests/health.test.ts`):**
   - Confirms HTTP 200 and operational API status.

### Manual Verification Checklist
1. **Health Check:**
   - Run `curl http://localhost:3000/api/health` → returns `{"status":"ok",...}`.
2. **Unauthenticated API Access:**
   - Run `curl -X GET http://localhost:3000/api/workspaces` → returns HTTP `401 Unauthorized`.
3. **Workspace Creation & Switching:**
   - Sign in via `/sign-in`.
   - Open `/dashboard`.
   - Click the Workspace Switcher in the top-left sidebar and select **"Create New Workspace"**.
   - Enter name (e.g., `Core Platform`) and submit.
   - Verify the workspace displays in the switcher with the role `OWNER`.

