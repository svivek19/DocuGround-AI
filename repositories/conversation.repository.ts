import { getServiceRoleClient } from "@/lib/supabase/client";
import {
  ChatMessage,
  ConversationItem,
  CreateCitationInput,
  CreateMessageInput,
  MessageCitation,
} from "@/types/chat";

export class ConversationRepository {
  private static get db() {
    return getServiceRoleClient();
  }

  /**
   * Creates a new conversation thread scoped to workspace and user
   */
  static async createConversation(
    workspaceId: string,
    userId: string,
    title = "New Conversation"
  ): Promise<ConversationItem> {
    const { data, error } = await this.db
      .from("conversations")
      .insert({
        workspace_id: workspaceId,
        user_id: userId,
        title,
      })
      .select()
      .single();

    if (error || !data) {
      throw new Error(`Failed to create conversation: ${error?.message}`);
    }

    return this.mapConversation(data);
  }

  /**
   * Lists all conversations for a user in a workspace
   */
  static async listConversations(
    workspaceId: string,
    userId: string
  ): Promise<ConversationItem[]> {
    const { data, error } = await this.db
      .from("conversations")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });

    if (error || !data) return [];
    return data.map(this.mapConversation);
  }

  /**
   * Fetches single conversation by ID
   */
  static async getConversation(
    workspaceId: string,
    conversationId: string
  ): Promise<ConversationItem | null> {
    const { data, error } = await this.db
      .from("conversations")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("id", conversationId)
      .maybeSingle();

    if (error || !data) return null;
    return this.mapConversation(data);
  }

  /**
   * Updates conversation title
   */
  static async updateTitle(conversationId: string, title: string): Promise<void> {
    const { error } = await this.db
      .from("conversations")
      .update({ title, updated_at: new Date().toISOString() })
      .eq("id", conversationId);

    if (error) {
      throw new Error(`Failed to update conversation title: ${error.message}`);
    }
  }

  /**
   * Deletes a conversation and cascades messages and citations
   */
  static async deleteConversation(
    workspaceId: string,
    conversationId: string
  ): Promise<void> {
    const { error } = await this.db
      .from("conversations")
      .delete()
      .eq("workspace_id", workspaceId)
      .eq("id", conversationId);

    if (error) {
      throw new Error(`Failed to delete conversation: ${error.message}`);
    }
  }

  /**
   * Inserts a message (user or assistant) into the conversation
   */
  static async createMessage(input: CreateMessageInput): Promise<ChatMessage> {
    const { data, error } = await this.db
      .from("messages")
      .insert({
        conversation_id: input.conversationId,
        workspace_id: input.workspaceId,
        role: input.role,
        content: input.content,
        metadata: input.metadata || {},
      })
      .select()
      .single();

    if (error || !data) {
      throw new Error(`Failed to save message: ${error?.message}`);
    }

    // Touch conversation updated_at
    await this.db
      .from("conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", input.conversationId);

    return this.mapMessage(data);
  }

  /**
   * Lists chronological messages for a conversation including attached citations
   */
  static async listMessages(conversationId: string): Promise<ChatMessage[]> {
    const { data: messages, error } = await this.db
      .from("messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });

    if (error || !messages) return [];

    // Fetch citations for these messages
    const messageIds = messages.map((m) => m.id);
    let citations: MessageCitation[] = [];

    if (messageIds.length > 0) {
      const { data: citationRows } = await this.db
        .from("message_citations")
        .select(`
          *,
          documents:document_id (filename)
        `)
        .in("message_id", messageIds)
        .order("citation_index", { ascending: true });

      if (citationRows) {
        citations = citationRows.map((c) => ({
          id: c.id,
          messageId: c.message_id,
          chunkId: c.chunk_id,
          documentId: c.document_id,
          workspaceId: c.workspace_id,
          citationIndex: c.citation_index,
          snippet: c.snippet,
          pageNumber: c.page_number,
          similarity: Number(c.similarity),
          createdAt: c.created_at,
          documentName: c.documents?.filename || "Document",
        }));
      }
    }

    return messages.map((m) => {
      const msgCitations = citations.filter((c) => c.messageId === m.id);
      return {
        ...this.mapMessage(m),
        citations: msgCitations,
      };
    });
  }

  /**
   * Batch inserts citations for an assistant message
   */
  static async createCitations(citations: CreateCitationInput[]): Promise<void> {
    if (citations.length === 0) return;

    const rows = citations.map((c) => ({
      message_id: c.messageId,
      chunk_id: c.chunkId ?? null,
      document_id: c.documentId,
      workspace_id: c.workspaceId,
      citation_index: c.citationIndex,
      snippet: c.snippet,
      page_number: c.pageNumber ?? null,
      similarity: c.similarity,
    }));

    const { error } = await this.db
      .from("message_citations")
      .insert(rows);

    if (error) {
      throw new Error(`Failed to save citations: ${error.message}`);
    }
  }

  /**
   * Updates message metadata (e.g. for user feedback)
   */
  static async updateMessageMetadata(
    messageId: string,
    metadata: Record<string, any>
  ): Promise<void> {
    const { error } = await this.db
      .from("messages")
      .update({ metadata })
      .eq("id", messageId);

    if (error) {
      throw new Error(`Failed to update message metadata: ${error.message}`);
    }
  }

  private static mapConversation(row: any): ConversationItem {
    return {
      id: row.id,
      workspaceId: row.workspace_id,
      userId: row.user_id,
      title: row.title,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private static mapMessage(row: any): ChatMessage {
    return {
      id: row.id,
      conversationId: row.conversation_id,
      workspaceId: row.workspace_id,
      role: row.role,
      content: row.content,
      metadata: row.metadata || {},
      createdAt: row.created_at,
    };
  }
}

