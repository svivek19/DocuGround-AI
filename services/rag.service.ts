import { ChunkRepository } from "@/repositories/chunk.repository";
import { ConversationRepository } from "@/repositories/conversation.repository";
import { DocumentRepository } from "@/repositories/document.repository";
import { EmbeddingService } from "./embedding.service";
import { ChatMessage, CreateCitationInput, MessageCitation } from "@/types/chat";

export interface AskQuestionInput {
  workspaceId: string;
  conversationId: string;
  userId: string;
  question: string;
}

export interface RAGAnswerResult {
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
  citations: MessageCitation[];
}

export class RAGService {
  // Use lightest, fast, free-tier friendly model (Gemini 3.5 Flash Lite)
  private static readonly DEFAULT_CHAT_MODEL =
    process.env.GEMINI_CHAT_MODEL || "gemini-3.5-flash-lite";
  private static readonly MATCH_THRESHOLD = 0.3;
  private static readonly TOP_K_CHUNKS = 5;

  private static getApiKey(): string {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error(
        "GEMINI_API_KEY is not configured. Please add it to your environment."
      );
    }
    return key;
  }

  /**
   * Executes the full grounded RAG flow:
   * 1. Persists user question
   * 2. Embeds question & retrieves similar chunks via pgvector
   * 3. Injects chunks into strict zero-hallucination prompt
   * 4. Calls lightweight Gemini model (free-tier optimized)
   * 5. Saves assistant message & verified source citations
   */
  static async askQuestion(input: AskQuestionInput): Promise<RAGAnswerResult> {
    const { workspaceId, conversationId, question } = input;

    // 1. Persist the user message first
    const userMessage = await ConversationRepository.createMessage({
      conversationId,
      workspaceId,
      role: "user",
      content: question,
    });

    // 2. Embed user question for semantic retrieval
    const queryEmbedding = await EmbeddingService.generateEmbedding(question);

    // 3. Search pgvector for relevant chunks in this workspace
    const rawChunks = await ChunkRepository.matchSimilarChunks({
      workspaceId,
      queryEmbedding,
      matchThreshold: this.MATCH_THRESHOLD,
      matchCount: this.TOP_K_CHUNKS,
    });

    // 4. If no relevant chunks are found, respond gracefully without hallucinating
    if (!rawChunks || rawChunks.length === 0) {
      const fallbackContent =
        "I could not find any relevant documentation in this workspace to answer your question. Please ensure relevant files (PDF, Markdown, or Text) are uploaded and fully processed.";

      const assistantMessage = await ConversationRepository.createMessage({
        conversationId,
        workspaceId,
        role: "assistant",
        content: fallbackContent,
      });

      return {
        userMessage,
        assistantMessage,
        citations: [],
      };
    }

    // 5. Resolve document filenames for human-readable citation grounding
    const docCache = new Map<string, string>();
    for (const chunk of rawChunks) {
      if (!docCache.has(chunk.documentId)) {
        const doc = await DocumentRepository.getById(workspaceId, chunk.documentId);
        docCache.set(chunk.documentId, doc?.filename || "Document");
      }
    }

    // 6. Build grounded prompt with untrusted context boundary
    const contextBlocks = rawChunks
      .map((c, index) => {
        const docName = docCache.get(c.documentId);
        const pageLabel = c.pageNumber ? `Page ${c.pageNumber}` : "General";
        return `[Source ${index + 1}]: "${docName}" (${pageLabel})\n${c.content}`;
      })
      .join("\n\n---\n\n");

    const systemPrompt = `You are DocuGround AI, an accurate engineering knowledge assistant.
Your task is to answer the user's question using ONLY the provided documentation sources.

STRICT INSTRUCTIONS:
1. Base your answer strictly on the facts present in the provided sources. Do not extrapolate, invent, or assume information not contained in the sources.
2. Cite your sources inline using brackets like [1], [2] immediately following the statements that rely on that source.
3. If the documentation does not contain enough information to fully answer the question, state clearly what is known and what is missing from the docs.
4. Keep your answer clear, concise, and structured with markdown headings or bullet points where appropriate.

DOCUMENTATION CONTEXT:
${contextBlocks}`;

    // 7. Call lightweight Gemini model (free tier optimized with automatic fallback)
    const apiKey = this.getApiKey();
    const assistantText = await this.callGeminiChat(
      apiKey,
      `${systemPrompt}\n\nUSER QUESTION: ${question}`
    );

    // 8. Persist assistant message
    const assistantMessage = await ConversationRepository.createMessage({
      conversationId,
      workspaceId,
      role: "assistant",
      content: assistantText,
    });

    // 9. Prepare and persist verified source citations
    const citationInputs: CreateCitationInput[] = rawChunks.map((chunk, idx) => ({
      messageId: assistantMessage.id,
      chunkId: chunk.id,
      documentId: chunk.documentId,
      workspaceId,
      citationIndex: idx + 1,
      snippet: chunk.content.substring(0, 300),
      pageNumber: chunk.pageNumber,
      similarity: chunk.similarity,
    }));

    await ConversationRepository.createCitations(citationInputs);

    // Format citations for return
    const citations: MessageCitation[] = citationInputs.map((c, i) => ({
      id: `cit-${i}`,
      messageId: assistantMessage.id,
      chunkId: c.chunkId || null,
      documentId: c.documentId,
      workspaceId: c.workspaceId,
      citationIndex: c.citationIndex,
      snippet: c.snippet,
      pageNumber: c.pageNumber || null,
      similarity: c.similarity,
      createdAt: new Date().toISOString(),
      documentName: docCache.get(c.documentId) || "Document",
    }));

    return {
      userMessage,
      assistantMessage: {
        ...assistantMessage,
        citations,
      },
      citations,
    };
  }

  /**
   * Dispatches generation request to Gemini with graceful multi-model fallback on 404
   */
  private static async callGeminiChat(
    apiKey: string,
    prompt: string
  ): Promise<string> {
    const candidateModels = [
      process.env.GEMINI_CHAT_MODEL,
      "gemini-3.5-flash-lite",
      "gemini-flash-lite-latest",
      "gemini-3.5-flash",
    ].filter(Boolean) as string[];

    const modelsToTry = Array.from(new Set(candidateModels));
    let lastError: Error | null = null;

    for (const model of modelsToTry) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 1024,
            },
          }),
        });

        if (response.ok) {
          const data = await response.json();
          return (
            data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
            "I was unable to generate an answer from the provided documentation."
          );
        }

        const errText = await response.text();
        lastError = new Error(`Gemini Chat API error (HTTP ${response.status}) on model ${model}: ${errText}`);

        // If 404 (model sunset/unavailable to new keys), failover to next modern model
        if (response.status === 404) {
          console.warn(`[RAGService] Model ${model} returned 404, falling back to next available model...`);
          continue;
        }

        throw lastError;
      } catch (err: any) {
        if (err.message?.includes("HTTP 404")) {
          continue;
        }
        throw err;
      }
    }

    throw lastError || new Error("Failed to generate response from Gemini API");
  }
}
