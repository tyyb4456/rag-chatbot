import { useState, useRef, useEffect, useCallback } from "react";
import { useChat } from "./hooks/useChat";
import { ChatMessage } from "./components/ChatMessage";
import { TypingIndicator } from "./components/TypingIndicator";
import { Sidebar } from "./components/Sidebar";
import { ConversationDrawer, HamburgerButton } from "./components/ConversationDrawer";
import { checkHealth } from "./api";

export default function App() {
  const {
    messages,
    isLoading,
    sendUserMessage,
    startNewChat,
    resumeConversation,
    removeConversation,
    longTermFacts,
    conversations,
    convsLoading,
    threadId,
    userId,
  } = useChat();

  const [input, setInput]           = useState("");
  const [docCount, setDocCount]     = useState(undefined);
  const [facts, setFacts]           = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const messagesEndRef = useRef(null);
  const textareaRef    = useRef(null);

  useEffect(() => { setFacts(longTermFacts); }, [longTermFacts]);

  useEffect(() => {
    checkHealth().then((h) => setDocCount(h.vectorstore?.doc_count)).catch(() => {});
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSubmit = useCallback(async () => {
    if (!input.trim() || isLoading) return;
    const text = input;
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    await sendUserMessage(text);
  }, [input, isLoading, sendUserMessage]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="flex h-full" style={{ background: "var(--color-surface-0)" }}>

      {/* Slide-out conversation drawer (over everything) */}
      <ConversationDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        conversations={conversations}
        activeThreadId={threadId}
        isLoading={convsLoading}
        onSelect={resumeConversation}
        onDelete={removeConversation}
        onNew={startNewChat}
      />

      {/* Fixed left sidebar (KB status + memory) — desktop only */}
      <Sidebar
        onSuggest={(q) => { setInput(q); textareaRef.current?.focus(); }}
        docCount={docCount}
        longTermFacts={facts}
        userId={userId}
        threadId={threadId}
        onFactsCleared={() => setFacts([])}
      />

      <div className="flex flex-col flex-1 h-full min-w-0">
        {/* Header */}
        <header
          className="flex items-center justify-between px-5 py-3.5 shrink-0"
          style={{ borderBottom: "1px solid var(--color-border)", background: "var(--color-surface-1)" }}
        >
          {/* Left: hamburger + logo (mobile) */}
          <div className="flex items-center gap-3">
            <HamburgerButton
              isOpen={drawerOpen}
              onClick={() => setDrawerOpen((v) => !v)}
            />
            <div className="flex items-center gap-2 lg:hidden">
              <div
                className="w-6 h-6 rounded-md flex items-center justify-center text-xs"
                style={{ background: "linear-gradient(135deg, #3d54c7, #6e8cff)" }}
              >
                ✦
              </div>
              <span className="text-sm font-semibold">RAG Assistant</span>
            </div>
          </div>

          {/* Center: session indicators (desktop) */}
          <div className="hidden lg:flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div
                className="w-2 h-2 rounded-full animate-pulse"
                style={{ background: "#4ade80", boxShadow: "0 0 6px #4ade8088" }}
              />
              <span className="text-sm" style={{ color: "var(--color-text-secondary)" }}>
                Short-term: this session
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div
                className="w-2 h-2 rounded-full"
                style={{ background: "var(--color-accent)", boxShadow: "0 0 6px rgba(110,140,255,0.5)" }}
              />
              <span className="text-sm" style={{ color: "var(--color-text-secondary)" }}>
                Long-term: {facts.length} fact{facts.length !== 1 ? "s" : ""} remembered
              </span>
            </div>
          </div>

          {/* Right: new conversation */}
          <button
            onClick={startNewChat}
            className="text-xs px-3 py-1.5 rounded-lg transition-all cursor-pointer"
            style={{
              color: "var(--color-text-muted)",
              border: "1px solid var(--color-border)",
              background: "transparent",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = "var(--color-text-primary)";
              e.currentTarget.style.borderColor = "var(--color-border-active)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = "var(--color-text-muted)";
              e.currentTarget.style.borderColor = "var(--color-border)";
            }}
          >
            New conversation
          </button>
        </header>

        {/* Messages */}
        <div
          className="flex-1 overflow-y-auto px-4 py-6"
          style={{ background: "var(--color-surface-0)" }}
        >
          <div className="max-w-2xl mx-auto flex flex-col gap-6">
            {messages.map((msg) => (
              <ChatMessage key={msg.id} message={msg} />
            ))}
            {isLoading && <TypingIndicator />}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input */}
        <div
          className="shrink-0 px-4 py-4"
          style={{ borderTop: "1px solid var(--color-border)", background: "var(--color-surface-1)" }}
        >
          <div className="max-w-2xl mx-auto">
            <div
              className="flex items-end gap-3 rounded-2xl px-4 py-3"
              style={{
                background: "var(--color-surface-2)",
                border: "1px solid var(--color-border)",
                transition: "border-color 0.15s ease",
              }}
              onFocusCapture={(e) => { e.currentTarget.style.borderColor = "var(--color-border-active)"; }}
              onBlurCapture={(e)  => { e.currentTarget.style.borderColor = "var(--color-border)"; }}
            >
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = Math.min(e.target.scrollHeight, 140) + "px";
                }}
                onKeyDown={handleKeyDown}
                placeholder="Ask anything — I remember you across sessions..."
                rows={1}
                className="flex-1 resize-none bg-transparent text-sm outline-none leading-relaxed"
                style={{
                  color: "var(--color-text-primary)",
                  fontFamily: "var(--font-sans)",
                  minHeight: "24px",
                  maxHeight: "140px",
                  caretColor: "var(--color-accent)",
                }}
              />
              <button
                onClick={handleSubmit}
                disabled={!input.trim() || isLoading}
                className="flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  background:
                    input.trim() && !isLoading
                      ? "linear-gradient(135deg, #3d54c7, #6e8cff)"
                      : "var(--color-surface-3)",
                  boxShadow:
                    input.trim() && !isLoading ? "0 0 12px rgba(110,140,255,0.35)" : "none",
                }}
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                  <path
                    d="M8 2L8 14M8 2L3 7M8 2L13 7"
                    stroke="white"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
            <p className="text-center text-xs mt-2" style={{ color: "var(--color-text-muted)" }}>
              Enter to send · Shift+Enter for newline
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}