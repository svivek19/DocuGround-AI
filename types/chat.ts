export type MessageRole = "user" | "assistant" | "system";

export interface ConversationItem {
  id: string;
  workspaceId: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessageCitation {
  id: string;
  messageId: string;
  chunkId: string | null;
  documentId: string;
  workspaceId: string;
  citationIndex: number;
  snippet: string;
  pageNumber: number | null;
  similarity: number;
  createdAt: string;
  documentName?: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  workspaceId: string;
  role: MessageRole;
  content: string;
  metadata: Record<string, any>;
  createdAt: string;
  citations?: MessageCitation[];
}

export interface CreateMessageInput {
  conversationId: string;
  workspaceId: string;
  role: MessageRole;
  content: string;
  metadata?: Record<string, any>;
}

export interface CreateCitationInput {
  messageId: string;
  chunkId?: string | null;
  documentId: string;
  workspaceId: string;
  citationIndex: number;
  snippet: string;
  pageNumber?: number | null;
  similarity: number;
}

