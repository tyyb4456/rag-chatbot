import { useState } from "react";
import { clearFacts } from "../api";

function BrainIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96-.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 1.44-4.66Z"/>
      <path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96-.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-1.44-4.66Z"/>
    </svg>
  );
}

export function MemoryPanel({ longTermFacts, userId, threadId, onFactsCleared }) {
  const [clearing, setClearing] = useState(false);

  const handleClear = async () => {
    if (!confirm("Clear all long-term memories for this user?")) return;
    setClearing(true);
    try {
      await clearFacts(userId);
      onFactsCleared?.();
    } finally {
      setClearing(false);
    }
  };

  return (
    <div
      className="rounded-xl p-3.5 flex flex-col gap-3"
      style={{
        background: "var(--color-surface-2)",
        border: "1px solid var(--color-border)",
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span style={{ color: "var(--color-accent)" }}><BrainIcon /></span>
          <p className="text-xs font-semibold tracking-wide" style={{ color: "var(--color-text-secondary)" }}>
            LONG-TERM MEMORY
          </p>
        </div>
        {longTermFacts.length > 0 && (
          <button
            onClick={handleClear}
            disabled={clearing}
            className="text-xs cursor-pointer transition-colors"
            style={{ color: "var(--color-text-muted)" }}
            onMouseEnter={(e) => e.currentTarget.style.color = "#ff6b6b"}
            onMouseLeave={(e) => e.currentTarget.style.color = "var(--color-text-muted)"}
          >
            {clearing ? "clearing..." : "clear"}
          </button>
        )}
      </div>

      {/* Facts list */}
      {longTermFacts.length === 0 ? (
        <p className="text-xs italic" style={{ color: "var(--color-text-muted)" }}>
          Nothing remembered yet. Chat and I'll start learning about you.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {longTermFacts.map((fact, i) => (
            <li
              key={i}
              className="text-xs px-2.5 py-1.5 rounded-lg leading-relaxed"
              style={{
                background: "rgba(110,140,255,0.08)",
                border: "1px solid rgba(110,140,255,0.15)",
                color: "var(--color-text-secondary)",
              }}
            >
              {fact}
            </li>
          ))}
        </ul>
      )}

      {/* Short-term indicator */}
      <div
        className="pt-2 mt-1"
        style={{ borderTop: "1px solid var(--color-border)" }}
      >
        <p className="text-xs font-semibold tracking-wide mb-1.5" style={{ color: "var(--color-text-secondary)" }}>
          SHORT-TERM SESSION
        </p>
        <div className="flex items-center gap-1.5">
          <div
            className="w-1.5 h-1.5 rounded-full"
            style={{ background: "#4ade80", boxShadow: "0 0 4px #4ade8066" }}
          />
          <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>
            Active — this tab only
          </span>
        </div>
        <p className="text-xs mt-1" style={{ color: "var(--color-text-muted)", wordBreak: "break-all" }}>
          {threadId.slice(0, 28)}…
        </p>
      </div>
    </div>
  );
}
