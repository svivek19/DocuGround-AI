# DocuGround AI — High-Performance System Architecture

**Document Version:** 2.1.0  
**Status:** Approved for Production  
**Last Updated:** November 2026  
**Classification:** Internal Engineering Specification

---

## 1. Executive Summary

DocuGround AI is a multi-tenant engineering knowledge platform engineered to provide verifiable, hallucination-free AI answers synthesized over technical documentation, architecture decision records (ADRs), and runbooks.

---

## 2. Core Architecture Components

### 2.1 Front-End Layer
* **Framework:** Next.js 15 (App Router with React Server Components)
* **Styling:** Tailwind CSS with an accessible B2B design system
* **Authentication:** Clerk Core 3 with session cookie verification and client-side modal handlers

### 2.2 Storage and Database
* **Database:** PostgreSQL (via Supabase) with the `vector` (pgvector) extension
* **Tenancy Isolation:** Row-Level Security (RLS) enforced at the database query layer
* **Object Storage:** Private Supabase Storage bucket scoped to `workspace_id/document_id/original_file`

---

## 3. Database Replication & Failover Policy

| Parameter | Threshold | Action Taken |
|---|---|---|
| **Replication Lag Alert** | `> 500ms` | Dispatches telemetry alert to `#infra-oncall` |
| **Read Routing Divert** | `> 750ms` | Diverts non-critical analytical queries to secondary replica pool |
| **Write Protection** | `> 1500ms` | Routes all reads directly to primary database cluster to prevent dirty reads |

```typescript
// Sample failover routing logic
export function routeQuery(lagMs: number): DatabaseTarget {
  if (lagMs > 1500) {
    return DatabaseTarget.PRIMARY_ONLY;
  }
  if (lagMs > 750) {
    return DatabaseTarget.SECONDARY_REPLICA;
  }
  return DatabaseTarget.LOAD_BALANCED_POOL;
}
```

---

## 4. Role-Based Access Control (RBAC) Matrix

* **OWNER:** Full workspace administration, billing, member invites, role changes, document management, and workspace deletion.
* **ADMIN:** Member management (cannot modify Owners or fellow Admins), document uploads, and document deletion.
* **MEMBER:** Document uploads and AI search query access.
* **VIEWER:** Read-only document search access.

