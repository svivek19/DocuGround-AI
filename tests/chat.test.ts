import { describe, it, expect, vi, beforeEach } from "vitest";
import { ConversationRepository } from "@/repositories/conversation.repository";
import { getServiceRoleClient } from "@/lib/supabase/client";

vi.mock("@/lib/supabase/client", () => {
  const mockInsert = vi.fn();
  const mockSelect = vi.fn();
  const mockFrom = vi.fn();

  return {
    getServiceRoleClient: vi.fn(() => ({
      from: mockFrom,
    })),
  };
});

describe("ConversationRepository", () => {
  const workspaceId = "11111111-1111-1111-1111-111111111111";
  const userId = "22222222-2222-2222-2222-222222222222";
  const conversationId = "33333333-3333-3333-3333-333333333333";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates a new conversation record", async () => {
    const mockDb = getServiceRoleClient() as any;
    const mockRow = {
      id: conversationId,
      workspace_id: workspaceId,
      user_id: userId,
      title: "API Questions",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    mockDb.from.mockReturnValue({
      insert: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: mockRow, error: null }),
        }),
      }),
    });

    const result = await ConversationRepository.createConversation(
      workspaceId,
      userId,
      "API Questions"
    );

    expect(result.id).toBe(conversationId);
    expect(result.title).toBe("API Questions");
    expect(result.workspaceId).toBe(workspaceId);
  });

  it("inserts a message into the conversation", async () => {
    const mockDb = getServiceRoleClient() as any;
    const mockMsgRow = {
      id: "msg-123",
      conversation_id: conversationId,
      workspace_id: workspaceId,
      role: "user",
      content: "What is the token expiration policy?",
      metadata: {},
      created_at: new Date().toISOString(),
    };

    mockDb.from.mockImplementation((table: string) => {
      if (table === "messages") {
        return {
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({ data: mockMsgRow, error: null }),
            }),
          }),
        };
      }
      return {
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({ error: null }),
        }),
      };
    });

    const msg = await ConversationRepository.createMessage({
      conversationId,
      workspaceId,
      role: "user",
      content: "What is the token expiration policy?",
    });

    expect(msg.id).toBe("msg-123");
    expect(msg.role).toBe("user");
    expect(msg.content).toContain("token expiration");
  });
});

