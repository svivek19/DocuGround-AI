import { User, Workspace, WorkspaceMember, WorkspaceRole } from "@/types/auth";
import { DocumentItem } from "@/types/documents";

/**
 * In-Memory Development Store
 * Automatically bridges local development when Supabase credentials are placeholder values
 * (e.g. 'https://your-project.supabase.co'), ensuring developer experience is never blocked.
 */
class LocalMockStore {
  private users: Map<string, User> = new Map();
  private workspaces: Map<string, Workspace> = new Map();
  private members: WorkspaceMember[] = [];
  private documents: DocumentItem[] = [];

  isPlaceholderConfigured(): boolean {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    return !url || url.includes("your-project.supabase.co") || url.includes("placeholder");
  }

  // Users
  getUserByClerkId(clerkUserId: string): User | undefined {
    return Array.from(this.users.values()).find((u) => u.clerkUserId === clerkUserId);
  }

  getUserById(id: string): User | undefined {
    return this.users.get(id);
  }

  upsertUser(user: User): User {
    this.users.set(user.id, user);
    return user;
  }

  // Workspaces
  createWorkspace(workspace: Workspace, ownerId: string): Workspace {
    this.workspaces.set(workspace.id, workspace);
    const member: WorkspaceMember = {
      id: crypto.randomUUID(),
      workspaceId: workspace.id,
      userId: ownerId,
      role: "OWNER",
      joinedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.members.push(member);
    return workspace;
  }

  getWorkspace(id: string): Workspace | undefined {
    return this.workspaces.get(id);
  }

  getUserWorkspaces(userId: string): { workspace: Workspace; role: WorkspaceRole }[] {
    const userMembers = this.members.filter((m) => m.userId === userId);
    return userMembers
      .map((m) => {
        const ws = this.workspaces.get(m.workspaceId);
        return ws ? { workspace: ws, role: m.role } : null;
      })
      .filter((item): item is { workspace: Workspace; role: WorkspaceRole } => item !== null);
  }

  // Members
  getMember(workspaceId: string, userId: string): WorkspaceMember | undefined {
    return this.members.find((m) => m.workspaceId === workspaceId && m.userId === userId);
  }

  getMemberById(workspaceId: string, memberId: string): WorkspaceMember | undefined {
    return this.members.find((m) => m.workspaceId === workspaceId && m.id === memberId);
  }

  listMembers(workspaceId: string): { member: WorkspaceMember; user: User }[] {
    const wsMembers = this.members.filter((m) => m.workspaceId === workspaceId);
    return wsMembers
      .map((m) => {
        const u = this.users.get(m.userId);
        return u ? { member: m, user: u } : null;
      })
      .filter((item): item is { member: WorkspaceMember; user: User } => item !== null);
  }

  countOwners(workspaceId: string): number {
    return this.members.filter((m) => m.workspaceId === workspaceId && m.role === "OWNER").length;
  }

  addMember(workspaceId: string, userId: string, role: WorkspaceRole): WorkspaceMember {
    const existing = this.members.find((m) => m.workspaceId === workspaceId && m.userId === userId);
    if (existing) {
      existing.role = role;
      existing.updatedAt = new Date().toISOString();
      return existing;
    }
    const member: WorkspaceMember = {
      id: crypto.randomUUID(),
      workspaceId,
      userId,
      role,
      joinedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.members.push(member);
    return member;
  }

  updateMemberRole(workspaceId: string, memberId: string, role: WorkspaceRole): void {
    const member = this.getMemberById(workspaceId, memberId);
    if (member) {
      member.role = role;
      member.updatedAt = new Date().toISOString();
    }
  }

  removeMember(workspaceId: string, memberId: string): void {
    this.members = this.members.filter((m) => !(m.workspaceId === workspaceId && m.id === memberId));
  }

  // Documents
  createDocument(doc: DocumentItem): DocumentItem {
    this.documents.push(doc);
    return doc;
  }

  listDocuments(
    workspaceId: string,
    options: { status?: string; search?: string } = {}
  ): DocumentItem[] {
    return this.documents.filter((d) => {
      if (d.workspaceId !== workspaceId) return false;
      if (d.status === "DELETING") return false;
      if (options.status && d.status !== options.status) return false;
      if (options.search && !d.filename.toLowerCase().includes(options.search.toLowerCase())) return false;
      return true;
    });
  }

  getDocument(workspaceId: string, documentId: string): DocumentItem | undefined {
    return this.documents.find((d) => d.workspaceId === workspaceId && d.id === documentId);
  }

  updateDocumentStatus(
    workspaceId: string,
    documentId: string,
    status: any,
    errorMessage?: string | null
  ): DocumentItem | undefined {
    const doc = this.getDocument(workspaceId, documentId);
    if (doc) {
      doc.status = status;
      doc.errorMessage = errorMessage || null;
      doc.updatedAt = new Date().toISOString();
    }
    return doc;
  }

  deleteDocument(workspaceId: string, documentId: string): void {
    this.documents = this.documents.filter(
      (d) => !(d.workspaceId === workspaceId && d.id === documentId)
    );
  }
}

// Global singleton across server invocations in development
const globalForMock = global as unknown as { mockStore?: LocalMockStore };
export const mockStore = globalForMock.mockStore || new LocalMockStore();
if (process.env.NODE_ENV !== "production") {
  globalForMock.mockStore = mockStore;
}

