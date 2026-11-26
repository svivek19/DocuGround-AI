import { ChunkRepository } from "@/repositories/chunk.repository";
import { ConversationRepository } from "@/repositories/conversation.repository";
import { DocumentRepository } from "@/repositories/document.repository";
import { EmbeddingService } from "./embedding.service";
import { logger } from "@/lib/observability/logger";
import { metrics } from "@/lib/observability/metrics";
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
   * Streams response progressively using Server-Sent Events (SSE)
   */
  static async streamQuestion(
    input: AskQuestionInput,
    callbacks: {
      onMetadata: (metadata: {
        conversationId: string;
        userMessage: ChatMessage;
        citations: MessageCitation[];
      }) => void;
      onDelta: (text: string) => void;
      onDone: (assistantMessage: ChatMessage) => void;
    }
  ): Promise<void> {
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

    // 4. If no relevant chunks are found, respond gracefully
    if (!rawChunks || rawChunks.length === 0) {
      const fallbackContent =
        "I could not find any relevant documentation in this workspace to answer your question. Please ensure relevant files (PDF, Markdown, or Text) are uploaded and fully processed.";

      callbacks.onMetadata({
        conversationId,
        userMessage,
        citations: [],
      });

      callbacks.onDelta(fallbackContent);

      const assistantMessage = await ConversationRepository.createMessage({
        conversationId,
        workspaceId,
        role: "assistant",
        content: fallbackContent,
      });

      callbacks.onDone(assistantMessage);
      return;
    }

    // 5. Resolve document filenames for human-readable citation grounding
    const docCache = new Map<string, string>();
    for (const chunk of rawChunks) {
      if (!docCache.has(chunk.documentId)) {
        const doc = await DocumentRepository.getById(workspaceId, chunk.documentId);
        docCache.set(chunk.documentId, doc?.filename || "Document");
      }
    }

    // 6. Build prompt context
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

    // Format citations upfront
    const tempCitations: MessageCitation[] = rawChunks.map((chunk, idx) => ({
      id: `cit-${idx + 1}`,
      messageId: "pending",
      chunkId: chunk.id,
      documentId: chunk.documentId,
      workspaceId,
      citationIndex: idx + 1,
      snippet: chunk.content.substring(0, 300),
      pageNumber: chunk.pageNumber,
      similarity: chunk.similarity,
      createdAt: new Date().toISOString(),
      documentName: docCache.get(chunk.documentId) || "Document",
    }));

    callbacks.onMetadata({
      conversationId,
      userMessage,
      citations: tempCitations,
    });

    // 7. Stream content from Gemini
    const apiKey = this.getApiKey();
    const candidateModels = [
      process.env.GEMINI_CHAT_MODEL,
      "gemini-3.5-flash-lite",
      "gemini-flash-lite-latest",
      "gemini-3.5-flash",
    ].filter(Boolean) as string[];

    const modelsToTry = Array.from(new Set(candidateModels));
    let fullText = "";
    let streamSuccess = false;

    for (const model of modelsToTry) {
      const startedAt = Date.now();
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: `${systemPrompt}\n\nUSER QUESTION: ${question}` }],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 1024,
            },
          }),
        });

        if (!response.ok) {
          const durationMs = Date.now() - startedAt;
          const isQuotaError = response.status === 429;
          metrics.recordLlmCall("gemini", model, "stream", durationMs, {
            isError: true,
            isQuotaError,
            fallback: response.status === 404,
          });
          if (response.status === 404) continue;
          throw new Error(`Gemini Stream API error (HTTP ${response.status})`);
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error("No readable stream from Gemini API");

        const decoder = new TextDecoder();
        let buffer = "";
        let totalTokens = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith("data:")) {
              const jsonStr = trimmed.replace(/^data:\s*/, "");
              if (jsonStr) {
                try {
                  const parsed = JSON.parse(jsonStr);
                  const delta = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
                  if (delta) {
                    fullText += delta;
                    callbacks.onDelta(delta);
                  }
                  if (parsed.usageMetadata?.totalTokenCount) {
                    totalTokens = parsed.usageMetadata.totalTokenCount;
                  }
                } catch {
                  // Ignore partial json parse errors
                }
              }
            }
          }
        }

        const durationMs = Date.now() - startedAt;
        metrics.recordLlmCall("gemini", model, "stream", durationMs, { totalTokens });
        logger.info("gemini.stream.completed", {
          provider: "gemini",
          model,
          workspaceId,
          durationMs,
          totalTokens,
        });
        streamSuccess = true;
        break;
      } catch (err: any) {
        if (err.message?.includes("404")) continue;
        throw err;
      }
    }

    if (!streamSuccess || !fullText.trim()) {
      fullText =
        fullText.trim() ||
        "I was unable to generate an answer from the provided documentation.";
    }

    // 8. Persist final assistant message
    const assistantMessage = await ConversationRepository.createMessage({
      conversationId,
      workspaceId,
      role: "assistant",
      content: fullText,
    });

    // 9. Persist verified source citations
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

    const finalCitations: MessageCitation[] = citationInputs.map((c, i) => ({
      id: `cit-${i + 1}`,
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

    callbacks.onDone({
      ...assistantMessage,
      citations: finalCitations,
    });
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
      const startedAt = Date.now();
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

        const durationMs = Date.now() - startedAt;
        if (response.ok) {
          const data = await response.json();
          const totalTokens = data.usageMetadata?.totalTokenCount || 0;
          metrics.recordLlmCall("gemini", model, "chat", durationMs, { totalTokens });
          logger.info("gemini.chat.completed", {
            provider: "gemini",
            model,
            durationMs,
            totalTokens,
          });
          return (
            data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
            "I was unable to generate an answer from the provided documentation."
          );
        }

        const isQuotaError = response.status === 429;
        metrics.recordLlmCall("gemini", model, "chat", durationMs, {
          isError: true,
          isQuotaError,
          fallback: response.status === 404,
        });

        const errText = await response.text();
        lastError = new Error(`Gemini Chat API error (HTTP ${response.status}) on model ${model}: ${errText}`);

        // If 404 (model sunset/unavailable to new keys), failover to next modern model
        if (response.status === 404) {
          logger.warn("gemini.chat.model_fallback", {
            provider: "gemini",
            model,
            statusCode: 404,
          });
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
