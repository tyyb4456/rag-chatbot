import { useState, useCallback, useEffect } from "react";
import { sendMessage, listConversations, loadConversation, deleteConversation } from "../api";

// user_id persists across sessions via localStorage (long-term identity)
function getOrCreateUserId() {
  let id = localStorage.getItem("rag_user_id");
  if (!id) {
    id = `user_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    localStorage.setItem("rag_user_id", id);
  }
  return id;
}

function makeThreadId() {
  return `thread_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

const USER_ID = getOrCreateUserId();

const WELCOME_MSG = (isResume = false) => ({
  id: "welcome",
  role: "assistant",
  content: isResume
    ? "Welcome back! I've loaded your previous conversation. Feel free to continue where you left off."
    : "Hello! I'm your AI assistant with access to a curated knowledge base. I remember what we discuss — and I'll even remember things about you across future sessions. Ask me anything!",
  sources: [],
  timestamp: new Date(),
});

export function useChat() {
  const [threadId, setThreadId]           = useState(makeThreadId);
  const [messages, setMessages]           = useState(() => [WELCOME_MSG()]);
  const [isLoading, setIsLoading]         = useState(false);
  const [error, setError]                 = useState(null);
  const [longTermFacts, setLongTermFacts] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [convsLoading, setConvsLoading]   = useState(false);

  // ── Fetch conversation list whenever user changes ──────────────────────────
  const refreshConversations = useCallback(async () => {
    setConvsLoading(true);
    try {
      const data = await listConversations(USER_ID);
      setConversations(data.conversations || []);
    } catch {
      // non-fatal — sidebar just stays empty
    } finally {
      setConvsLoading(false);
    }
  }, []);

  useEffect(() => { refreshConversations(); }, [refreshConversations]);

  // ── Send a message in the current thread ──────────────────────────────────
  const sendUserMessage = useCallback(async (text) => {
    if (!text.trim() || isLoading) return;

    const userMsg = {
      id: Date.now().toString(),
      role: "user",
      content: text.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);
    setError(null);

    try {
      const result = await sendMessage(text.trim(), threadId, USER_ID);

      const botMsg = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: result.response,
        sources: result.sources || [],
        newFacts: result.new_facts_saved || [],
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, botMsg]);

      if (result.long_term_facts) setLongTermFacts(result.long_term_facts);

      // Refresh sidebar list after every message so title/timestamp update
      refreshConversations();
    } catch (err) {
      setError(err.message);
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: `Sorry, I ran into an error: ${err.message}`,
          sources: [],
          isError: true,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, threadId, refreshConversations]);

  // ── Start a brand-new conversation ────────────────────────────────────────
  const startNewChat = useCallback(() => {
    setThreadId(makeThreadId());
    setMessages([WELCOME_MSG()]);
    setError(null);
  }, []);

  // ── Resume an existing conversation from the sidebar ──────────────────────
  const resumeConversation = useCallback(async (convThreadId) => {
    if (convThreadId === threadId) return; // already active

    setIsLoading(true);
    try {
      const data = await loadConversation(USER_ID, convThreadId);
      const history = data.messages || [];

      // Convert backend [{role, content}] → display messages
      const displayMsgs = [WELCOME_MSG(true)];
      history.forEach((m, i) => {
        displayMsgs.push({
          id: `hist_${i}`,
          role: m.role,          // "user" | "assistant"
          content: m.content,
          sources: [],
          timestamp: new Date(), // we don't store timestamps in history
        });
      });

      setThreadId(convThreadId);
      setMessages(displayMsgs);
      setError(null);
    } catch (err) {
      setError(`Failed to load conversation: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [threadId]);

  // ── Delete a conversation from the sidebar ────────────────────────────────
  const removeConversation = useCallback(async (convThreadId) => {
    try {
      await deleteConversation(USER_ID, convThreadId);
      // If we just deleted the active thread, start fresh
      if (convThreadId === threadId) startNewChat();
      refreshConversations();
    } catch (err) {
      setError(`Failed to delete: ${err.message}`);
    }
  }, [threadId, startNewChat, refreshConversations]);

  return {
    messages,
    isLoading,
    error,
    sendUserMessage,
    startNewChat,
    resumeConversation,
    removeConversation,
    longTermFacts,
    setLongTermFacts,
    conversations,
    convsLoading,
    refreshConversations,
    threadId,
    userId: USER_ID,
  };
}