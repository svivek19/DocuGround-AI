"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import {
  MessageSquare,
  Plus,
  Send,
  Loader2,
  Trash2,
  FileText,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  ChevronRight,
  BookOpen,
  Copy,
  Check,
  X,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ChatMessage, ConversationItem, MessageCitation } from "@/types/chat";

export default function ChatPage() {
  const [activeWorkspace, setActiveWorkspace] = useState<any>(null);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputQuery, setInputQuery] = useState("");
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeCitation, setActiveCitation] = useState<MessageCitation | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [msgFeedback, setMsgFeedback] = useState<Record<string, "thumbs_up" | "thumbs_down">>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isGenerating]);

  // Load active workspace
  useEffect(() => {
    fetch("/api/workspaces")
      .then((res) => res.json())
      .then((data) => {
        const list = data.workspaces || [];
        if (list.length > 0) {
          let active = null;
          const saved = localStorage.getItem("active_workspace");
          if (saved) {
            try {
              const parsed = JSON.parse(saved);
              active = list.find((w: any) => w.id === parsed.id);
            } catch {
              // Ignore
            }
          }
          if (!active) active = list[0];
          setActiveWorkspace(active);
          localStorage.setItem("active_workspace", JSON.stringify(active));
          loadConversations(active.id);
        }
      });

    const handleWorkspaceChanged = (e: any) => {
      if (e.detail) {
        setActiveWorkspace(e.detail);
        setConversations([]);
        setActiveConversationId(null);
        setMessages([]);
        loadConversations(e.detail.id);
      }
    };

    window.addEventListener("workspace-changed", handleWorkspaceChanged);
    return () => window.removeEventListener("workspace-changed", handleWorkspaceChanged);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadConversations = async (workspaceId: string) => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/conversations`);
      if (res.ok) {
        const data = await res.json();
        const convs = data.conversations || [];
        setConversations(convs);
        if (convs.length > 0) {
          selectConversation(workspaceId, convs[0].id);
        } else {
          setActiveConversationId(null);
          setMessages([]);
        }
      }
    } catch {
      // Ignore
    }
  };

  const selectConversation = async (workspaceId: string, convId: string) => {
    setActiveConversationId(convId);
    setIsLoadingMessages(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/conversations/${convId}`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);
      }
    } catch {
      // Ignore
    } finally {
      setIsLoadingMessages(false);
    }
  };

  const handleNewConversation = () => {
    setActiveConversationId(null);
    setMessages([]);
  };

  const handleDeleteConversation = async (convId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!activeWorkspace) return;

    try {
      const res = await fetch(
        `/api/workspaces/${activeWorkspace.id}/conversations/${convId}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setConversations((prev) => prev.filter((c) => c.id !== convId));
        if (activeConversationId === convId) {
          handleNewConversation();
        }
      }
    } catch {
      // Ignore
    }
  };

  const handleSendMessage = async (queryText?: string) => {
    const textToSend = queryText || inputQuery;
    if (!textToSend.trim() || !activeWorkspace || isGenerating) return;

    const userQuestion = textToSend.trim();
    setInputQuery("");
    setIsGenerating(true);

    // Optimistically append user message to feed
    const tempUserMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      conversationId: activeConversationId || "pending",
      workspaceId: activeWorkspace.id,
      role: "user",
      content: userQuestion,
      metadata: {},
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const res = await fetch(`/api/workspaces/${activeWorkspace.id}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          conversationId: activeConversationId || undefined,
          question: userQuestion,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Failed to generate answer");
      }

      const contentType = res.headers.get("content-type") || "";

      if (contentType.includes("text/event-stream") && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let streamedText = "";
        let currentCitations: any[] = [];
        const streamingAssistantId = `streaming-${Date.now()}`;

        // Initialize streaming assistant placeholder
        setMessages((prev) => [
          ...prev,
          {
            id: streamingAssistantId,
            conversationId: activeConversationId || "temp",
            workspaceId: activeWorkspace.id,
            role: "assistant",
            content: "",
            metadata: { streaming: true },
            createdAt: new Date().toISOString(),
          },
        ]);

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() || "";

          for (const block of parts) {
            const lines = block.split("\n");
            let event = "message";
            let dataStr = "";

            for (const line of lines) {
              if (line.startsWith("event:")) {
                event = line.replace(/^event:\s*/, "").trim();
              } else if (line.startsWith("data:")) {
                dataStr = line.replace(/^data:\s*/, "").trim();
              }
            }

            if (!dataStr) continue;

            try {
              const parsed = JSON.parse(dataStr);

              if (event === "metadata") {
                if (!activeConversationId && parsed.conversationId) {
                  setActiveConversationId(parsed.conversationId);
                  fetch(`/api/workspaces/${activeWorkspace.id}/conversations`)
                    .then((r) => r.json())
                    .then((d) => setConversations(d.conversations || []))
                    .catch(() => {});
                }
                currentCitations = parsed.citations || [];
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === tempUserMsg.id ? parsed.userMessage : m
                  )
                );
              } else if (event === "delta") {
                streamedText += parsed.text || "";
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === streamingAssistantId
                      ? {
                          ...m,
                          content: streamedText,
                          citations: currentCitations,
                        }
                      : m
                  )
                );
              } else if (event === "done") {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === streamingAssistantId ? parsed.assistantMessage : m
                  )
                );
              } else if (event === "error") {
                throw new Error(parsed.error || "Streaming error occurred");
              }
            } catch (err: any) {
              if (err.message && !err.message.includes("JSON")) {
                throw err;
              }
            }
          }
        }
      } else {
        const data = await res.json();

        // Update active conversation ID if newly created
        if (!activeConversationId && data.conversationId) {
          setActiveConversationId(data.conversationId);
          // Refresh conversations list
          const convRes = await fetch(`/api/workspaces/${activeWorkspace.id}/conversations`);
          if (convRes.ok) {
            const convData = await convRes.json();
            setConversations(convData.conversations || []);
          }
        }

        // Replace temp user message and append assistant response
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== tempUserMsg.id),
          data.userMessage,
          data.assistantMessage,
        ]);
      }
    } catch (err: any) {
      // Append error message from assistant
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        conversationId: activeConversationId || "error",
        workspaceId: activeWorkspace.id,
        role: "assistant",
        content: `Sorry, an error occurred while processing your query: ${err.message}`,
        metadata: { error: true },
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = (text: string, messageId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMessageId(messageId);
    setTimeout(() => setCopiedMessageId(null), 2000);
  };

  const handleFeedback = async (messageId: string, rating: "thumbs_up" | "thumbs_down") => {
    if (!activeWorkspace) return;
    setMsgFeedback((prev) => ({ ...prev, [messageId]: rating }));
    try {
      await fetch(`/api/workspaces/${activeWorkspace.id}/chat/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId, rating }),
      });
    } catch (err) {
      console.error("Failed to submit feedback", err);
    }
  };

  const promptSuggestions = [
    "What is the token expiration policy?",
    "Explain the database connection pool mitigation steps",
    "What are the criteria for a SEV-1 incident?",
  ];

  return (
    <div className="flex h-[calc(100vh-5rem)] gap-4 animate-in fade-in duration-300">
      {/* Left Sidebar: Conversation Threads */}
      <div className="w-64 shrink-0 rounded-xl border border-border bg-card p-3 flex flex-col shadow-sm hidden md:flex">
        <Button
          onClick={handleNewConversation}
          variant="outline"
          size="sm"
          className="w-full justify-start gap-2 h-9 text-xs mb-3 border-dashed"
        >
          <Plus className="h-4 w-4" />
          New Thread
        </Button>

        <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-2 py-1 mb-1">
          Recent Chats
        </div>

        <div className="flex-1 overflow-y-auto space-y-1">
          {conversations.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground px-2">
              No conversations yet. Start asking questions about your docs!
            </div>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              return (
                <div
                  key={conv.id}
                  onClick={() => selectConversation(activeWorkspace.id, conv.id)}
                  className={`group flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer transition-colors ${
                    isActive
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-foreground hover:bg-muted/50"
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate" title={conv.title}>
                      {conv.title}
                    </span>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => handleDeleteConversation(conv.id, e)}
                    className="h-5 w-5 p-0 opacity-0 group-hover:opacity-100 hover:text-destructive"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Main Chat Interface */}
      <div className="flex-1 rounded-xl border border-border bg-card flex flex-col shadow-sm overflow-hidden relative">
        {/* Chat Header */}
        <div className="p-3.5 border-b border-border flex items-center justify-between bg-muted/20">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <span>AI Engineering Assistant</span>
                <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-300 bg-emerald-50 py-0">
                  Grounded
                </Badge>
              </div>
              <div className="text-[10px] text-muted-foreground">
                Answers verified strictly against {activeWorkspace?.name || "workspace"} documentation
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleNewConversation}
              className="md:hidden h-7 text-xs gap-1"
            >
              <Plus className="h-3 w-3" /> New
            </Button>
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              <span className="hidden sm:inline">Zero Hallucination</span>
            </div>
          </div>
        </div>

        {/* Message Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {isLoadingMessages ? (
            <div className="flex items-center justify-center h-full text-xs text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin mr-2 text-primary" />
              Loading conversation history...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center max-w-md mx-auto space-y-4 py-8">
              <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <BookOpen className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Ask your engineering documentation
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Answers are synthesized from your uploaded specifications, runbooks, and policies with clickable citation proof.
                </p>
              </div>

              <div className="w-full space-y-2 pt-2">
                <div className="text-[11px] font-medium text-muted-foreground text-left">
                  Suggested Questions:
                </div>
                {promptSuggestions.map((prompt, i) => (
                  <button
                    key={i}
                    onClick={() => handleSendMessage(prompt)}
                    className="w-full text-left p-2.5 rounded-lg border border-border bg-background hover:border-primary/50 hover:bg-primary/5 transition-all text-xs text-foreground flex items-center justify-between group"
                  >
                    <span>{prompt}</span>
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
                >
                  {!isUser && (
                    <div className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                      <Sparkles className="h-3.5 w-3.5" />
                    </div>
                  )}

                  <div className={`space-y-2 max-w-[85%] ${isUser ? "text-right" : "text-left"}`}>
                    <div
                      className={`p-3.5 rounded-2xl text-xs leading-relaxed ${
                        isUser
                          ? "bg-primary text-primary-foreground rounded-tr-sm"
                          : "bg-muted/40 border border-border text-foreground rounded-tl-sm whitespace-pre-wrap"
                      }`}
                    >
                      {msg.content}
                    </div>

                    {/* Citations section for Assistant responses */}
                    {!isUser && msg.citations && msg.citations.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                          <BookOpen className="h-3 w-3" />
                          Verified Citations ({msg.citations.length}):
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.citations.map((citation) => (
                            <button
                              key={citation.id}
                              type="button"
                              onClick={() => setActiveCitation(citation)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] border border-border bg-card hover:border-primary/50 hover:bg-primary/5 transition-colors text-foreground shadow-2xs"
                            >
                              <FileText className="h-3 w-3 text-red-500" />
                              <span className="font-medium truncate max-w-[140px]">
                                {citation.documentName || "Document"}
                              </span>
                              {citation.pageNumber && (
                                <span className="text-muted-foreground text-[10px]">
                                  p. {citation.pageNumber}
                                </span>
                              )}
                              <span className="text-[9px] font-mono text-emerald-600 font-semibold ml-0.5">
                                {Math.round(citation.similarity * 100)}%
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {!isUser && (
                      <div className="flex items-center gap-2 pt-0.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(msg.content, msg.id)}
                          className="h-5 px-1.5 text-[10px] text-muted-foreground hover:text-foreground gap-1"
                        >
                          {copiedMessageId === msg.id ? (
                            <>
                              <Check className="h-2.5 w-2.5 text-emerald-500" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-2.5 w-2.5" /> Copy
                            </>
                          )}
                        </Button>

                        <div className="h-3 w-[1px] bg-border mx-0.5" />

                        <button
                          type="button"
                          onClick={() => handleFeedback(msg.id, "thumbs_up")}
                          className={`p-1 rounded hover:bg-muted transition-colors ${
                            msgFeedback[msg.id] === "thumbs_up"
                              ? "text-emerald-500 bg-emerald-500/10"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                          title="Accurate and grounded"
                        >
                          <ThumbsUp className="h-3 w-3" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleFeedback(msg.id, "thumbs_down")}
                          className={`p-1 rounded hover:bg-muted transition-colors ${
                            msgFeedback[msg.id] === "thumbs_down"
                              ? "text-rose-500 bg-rose-500/10"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                          title="Inaccurate or unhelpful"
                        >
                          <ThumbsDown className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {isGenerating && (
            <div className="flex gap-3 justify-start items-center">
              <div className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Sparkles className="h-3.5 w-3.5 animate-pulse" />
              </div>
              <div className="p-3 rounded-2xl bg-muted/40 border border-border text-xs text-muted-foreground flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                Searching documentation and formulating grounded answer...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Chat Input Bar */}
        <div className="p-3 border-t border-border bg-card">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2"
          >
            <Input
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder="Ask a question about your engineering docs..."
              disabled={isGenerating}
              className="h-10 text-xs flex-1"
            />
            <Button
              type="submit"
              disabled={isGenerating || !inputQuery.trim()}
              className="h-10 px-4 gap-1.5 text-xs font-medium"
            >
              {isGenerating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Send
            </Button>
          </form>
        </div>
      </div>

      {/* Citation Proof Drawer (pops open when a citation pill is clicked) */}
      {activeCitation && (
        <div className="w-80 shrink-0 rounded-xl border border-border bg-card p-4 shadow-lg flex flex-col justify-between animate-in slide-in-from-right duration-200">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <FileText className="h-4 w-4 text-red-500" />
                <span>Citation Proof</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setActiveCitation(null)}
                className="h-6 w-6 p-0"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div>
              <div className="text-xs font-semibold text-foreground">
                {activeCitation.documentName}
              </div>
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                {activeCitation.pageNumber && <span>Page {activeCitation.pageNumber}</span>}
                <span>•</span>
                <span className="text-emerald-600 font-semibold font-mono">
                  {Math.round(activeCitation.similarity * 100)}% match
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                Extracted Grounding Passage:
              </div>
              <div className="p-3 rounded-lg border border-border bg-muted/30 text-xs text-foreground leading-relaxed font-mono whitespace-pre-wrap max-h-80 overflow-y-auto">
                {activeCitation.snippet}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveCitation(null)}
              className="w-full text-xs h-8"
            >
              Close Proof
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
