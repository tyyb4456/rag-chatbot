import { useState, useEffect, useRef } from "react";

function timeAgo(isoStr) {
  if (!isoStr) return "";
  const diff  = Date.now() - new Date(isoStr).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins  < 1)  return "just now";
  if (mins  < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days  < 7)  return `${days}d ago`;
  return new Date(isoStr).toLocaleDateString([], { month: "short", day: "numeric" });
}

function TrashIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="2 4 14 4" />
      <path d="M5 4V2h6v2M3 4l1 10h8l1-10" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round">
      <path d="M8 2v12M2 8h12" />
    </svg>
  );
}

export function HamburgerButton({ onClick, isOpen }) {
  return (
    <button
      onClick={onClick}
      aria-label={isOpen ? "Close conversations" : "Open conversations"}
      className="flex flex-col justify-center items-center w-8 h-8 gap-1.5 rounded-lg cursor-pointer transition-all duration-200"
      style={{
        background: isOpen ? "rgba(110,140,255,0.15)" : "transparent",
        border: isOpen ? "1px solid rgba(110,140,255,0.3)" : "1px solid transparent",
      }}
      onMouseEnter={(e) => {
        if (!isOpen) e.currentTarget.style.background = "var(--color-surface-3)";
      }}
      onMouseLeave={(e) => {
        if (!isOpen) e.currentTarget.style.background = "transparent";
      }}
    >
      <span
        className="block h-px w-4 rounded transition-all duration-200 origin-center"
        style={{
          background: isOpen ? "var(--color-accent)" : "var(--color-text-secondary)",
          transform: isOpen ? "translateY(5px) rotate(45deg)" : "none",
        }}
      />
      <span
        className="block h-px rounded transition-all duration-200"
        style={{
          background: isOpen ? "var(--color-accent)" : "var(--color-text-secondary)",
          width: isOpen ? "0px" : "16px",
          opacity: isOpen ? 0 : 1,
        }}
      />
      <span
        className="block h-px w-4 rounded transition-all duration-200 origin-center"
        style={{
          background: isOpen ? "var(--color-accent)" : "var(--color-text-secondary)",
          transform: isOpen ? "translateY(-5px) rotate(-45deg)" : "none",
        }}
      />
    </button>
  );
}

export function ConversationDrawer({
  isOpen,
  onClose,
  conversations,
  activeThreadId,
  isLoading,
  onSelect,
  onDelete,
  onNew,
}) {
  const [hoveredId,  setHoveredId]  = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const drawerRef = useRef(null);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handle = (e) => {
      if (drawerRef.current && !drawerRef.current.contains(e.target)) onClose();
    };
    const t = setTimeout(() => document.addEventListener("mousedown", handle), 50);
    return () => { clearTimeout(t); document.removeEventListener("mousedown", handle); };
  }, [isOpen, onClose]);

  // Close on Escape
  useEffect(() => {
    const handle = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, [onClose]);

  const handleDelete = async (e, threadId) => {
    e.stopPropagation();
    if (!confirm("Remove this conversation?")) return;
    setDeletingId(threadId);
    try { await onDelete(threadId); }
    finally { setDeletingId(null); }
  };

  const handleSelect = (threadId) => {
    onSelect(threadId);
    onClose();
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-30 transition-all duration-300"
        style={{
          background: "rgba(0,0,0,0.45)",
          backdropFilter: isOpen ? "blur(2px)" : "none",
          opacity: isOpen ? 1 : 0,
          pointerEvents: isOpen ? "auto" : "none",
        }}
        onClick={onClose}
      />

      {/* Drawer panel */}
      <div
        ref={drawerRef}
        className="fixed top-0 left-0 h-full z-40 flex flex-col"
        style={{
          width: "300px",
          background: "var(--color-surface-1)",
          borderRight: "1px solid var(--color-border)",
          transform: isOpen ? "translateX(0)" : "translateX(-100%)",
          transition: "transform 0.28s cubic-bezier(0.4, 0, 0.2, 1)",
          boxShadow: isOpen ? "4px 0 32px rgba(0,0,0,0.4)" : "none",
        }}
      >
        {/* Drawer header */}
        <div
          className="flex items-center justify-between px-5 py-4 shrink-0"
          style={{ borderBottom: "1px solid var(--color-border)" }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-sm"
              style={{
                background: "linear-gradient(135deg, #3d54c7, #6e8cff)",
                boxShadow: "0 0 12px rgba(110,140,255,0.35)",
              }}
            >
              ✦
            </div>
            <div>
              <p className="text-sm font-semibold" style={{ color: "var(--color-text-primary)" }}>
                Conversations
              </p>
              <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                {conversations.length} chat{conversations.length !== 1 ? "s" : ""}
              </p>
            </div>
          </div>

          <button
            onClick={() => { onNew(); onClose(); }}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg cursor-pointer transition-all"
            style={{
              color: "var(--color-accent)",
              background: "rgba(110,140,255,0.1)",
              border: "1px solid rgba(110,140,255,0.25)",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "rgba(110,140,255,0.2)";
              e.currentTarget.style.borderColor = "rgba(110,140,255,0.5)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "rgba(110,140,255,0.1)";
              e.currentTarget.style.borderColor = "rgba(110,140,255,0.25)";
            }}
          >
            <PlusIcon /> New
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-1">
          {isLoading && conversations.length === 0 && (
            <div className="flex items-center justify-center py-12">
              <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>Loading…</p>
            </div>
          )}

          {!isLoading && conversations.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-center px-4">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl"
                style={{ background: "var(--color-surface-2)", border: "1px solid var(--color-border)" }}
              >
                💬
              </div>
              <p className="text-sm font-medium" style={{ color: "var(--color-text-secondary)" }}>
                No conversations yet
              </p>
              <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                Start chatting and your history will appear here.
              </p>
            </div>
          )}

          {conversations.map((conv) => {
            const isActive   = conv.thread_id === activeThreadId;
            const isHovered  = hoveredId === conv.thread_id;
            const isDeleting = deletingId === conv.thread_id;

            return (
              <div
                key={conv.thread_id}
                onClick={() => handleSelect(conv.thread_id)}
                onMouseEnter={() => setHoveredId(conv.thread_id)}
                onMouseLeave={() => setHoveredId(null)}
                className="relative flex items-start gap-3 px-3 py-3 rounded-xl cursor-pointer transition-all duration-150"
                style={{
                  background: isActive
                    ? "rgba(110,140,255,0.12)"
                    : isHovered
                    ? "var(--color-surface-2)"
                    : "transparent",
                  border: isActive
                    ? "1px solid rgba(110,140,255,0.3)"
                    : "1px solid transparent",
                  opacity: isDeleting ? 0.4 : 1,
                }}
              >
                {/* Active left stripe */}
                {isActive && (
                  <div
                    className="absolute left-0 top-3 bottom-3 w-0.5 rounded-r"
                    style={{ background: "var(--color-accent)" }}
                  />
                )}

                {/* Icon */}
                <div
                  className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center text-xs mt-0.5"
                  style={{
                    background: isActive ? "rgba(110,140,255,0.2)" : "var(--color-surface-3)",
                    border: "1px solid var(--color-border)",
                    color: isActive ? "var(--color-accent)" : "var(--color-text-muted)",
                  }}
                >
                  💬
                </div>

                {/* Title — first message preview, 2 lines max */}
                <div className="flex-1 min-w-0">
                  <p
                    className="text-sm leading-snug"
                    style={{
                      color: isActive ? "var(--color-text-primary)" : "var(--color-text-secondary)",
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                  >
                    {conv.title || "Untitled conversation"}
                  </p>
                  <p className="text-xs mt-1" style={{ color: "var(--color-text-muted)" }}>
                    {timeAgo(conv.updated_at)}
                    {conv.message_count
                      ? ` · ${conv.message_count} turn${conv.message_count !== 1 ? "s" : ""}`
                      : ""}
                  </p>
                </div>

                {/* Delete on hover */}
                {isHovered && !isDeleting && (
                  <button
                    onClick={(e) => handleDelete(e, conv.thread_id)}
                    className="shrink-0 p-1.5 rounded-lg transition-all cursor-pointer"
                    style={{ color: "var(--color-text-muted)", background: "var(--color-surface-3)" }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = "#ff6b6b";
                      e.currentTarget.style.background = "rgba(255,107,107,0.1)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = "var(--color-text-muted)";
                      e.currentTarget.style.background = "var(--color-surface-3)";
                    }}
                  >
                    <TrashIcon />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 shrink-0" style={{ borderTop: "1px solid var(--color-border)" }}>
          <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
            Powered by Gemini 2.0 · LangGraph memory
          </p>
        </div>
      </div>
    </>
  );
}