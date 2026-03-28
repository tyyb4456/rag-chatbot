import { MemoryPanel } from "./MemoryPanel";

const SUGGESTED = [
  "What is this document about?",
  "Summarize the key points",
  "What are the main findings?",
  "Explain the methodology used",
];

export function Sidebar({ onSuggest, docCount, longTermFacts, userId, threadId, onFactsCleared }) {
  return (
    <aside
      className="hidden lg:flex flex-col w-64 shrink-0 h-full p-5 gap-5 overflow-y-auto"
      style={{
        borderRight: "1px solid var(--color-border)",
        background: "var(--color-surface-1)",
      }}
    >
      {/* Logo */}
      <div className="flex items-center gap-2.5 pt-1">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center text-base"
          style={{
            background: "linear-gradient(135deg, #3d54c7, #6e8cff)",
            boxShadow: "0 0 16px rgba(110,140,255,0.35)",
          }}
        >
          ✦
        </div>
        <div>
          <p className="text-sm font-semibold tracking-tight" style={{ color: "var(--color-text-primary)" }}>
            RAG Assistant
          </p>
          <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
            Knowledge Base Chat
          </p>
        </div>
      </div>

      {/* KB Status */}
      <div
        className="rounded-xl p-3.5"
        style={{ background: "var(--color-surface-2)", border: "1px solid var(--color-border)" }}
      >
        <p className="text-xs font-semibold mb-2 tracking-wide" style={{ color: "var(--color-text-secondary)" }}>
          KNOWLEDGE BASE
        </p>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ background: "#4ade80", boxShadow: "0 0 6px #4ade8088" }} />
          <span className="text-sm" style={{ color: "var(--color-text-primary)" }}>Active</span>
        </div>
        {docCount !== undefined && (
          <p className="text-xs mt-1.5" style={{ color: "var(--color-text-muted)" }}>
            {docCount} chunks indexed
          </p>
        )}
      </div>

      {/* Memory Panel */}
      <MemoryPanel
        longTermFacts={longTermFacts}
        userId={userId}
        threadId={threadId}
        onFactsCleared={onFactsCleared}
      />

      {/* Suggested */}
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold tracking-wide" style={{ color: "var(--color-text-secondary)" }}>
          SUGGESTED
        </p>
        {SUGGESTED.map((q) => (
          <button
            key={q}
            onClick={() => onSuggest(q)}
            className="text-left text-xs px-3 py-2.5 rounded-lg transition-all duration-150 cursor-pointer"
            style={{
              background: "var(--color-surface-2)",
              border: "1px solid var(--color-border)",
              color: "var(--color-text-secondary)",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = "var(--color-border-active)";
              e.currentTarget.style.color = "var(--color-text-primary)";
              e.currentTarget.style.background = "var(--color-accent-glow)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = "var(--color-border)";
              e.currentTarget.style.color = "var(--color-text-secondary)";
              e.currentTarget.style.background = "var(--color-surface-2)";
            }}
          >
            {q}
          </button>
        ))}
      </div>

      <div className="mt-auto">
        <p className="text-xs leading-relaxed" style={{ color: "var(--color-text-muted)" }}>
          Powered by Gemini 2.0 · LangChain · LangGraph memory
        </p>
      </div>
    </aside>
  );
}