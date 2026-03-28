import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

function BotIcon() {
  return (
    <div
      className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold"
      style={{
        background: "linear-gradient(135deg, #3d54c7, #6e8cff)",
        boxShadow: "0 0 12px rgba(110,140,255,0.3)",
      }}
    >
      ✦
    </div>
  );
}

function UserIcon() {
  return (
    <div
      className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold"
      style={{
        background: "linear-gradient(135deg, #1c3357, #2563a8)",
        border: "1px solid rgba(255,255,255,0.1)",
      }}
    >
      U
    </div>
  );
}

function SourceTag({ name }) {
  return (
    <span
      className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full"
      style={{
        background: "rgba(110,140,255,0.12)",
        border: "1px solid rgba(110,140,255,0.25)",
        color: "#8da4f0",
      }}
    >
      <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor">
        <path d="M2 1h8a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1zm1 2v1h6V3H3zm0 2v1h6V5H3zm0 2v1h4V7H3z" />
      </svg>
      {name}
    </span>
  );
}

export function ChatMessage({ message }) {
  const isBot = message.role === "assistant";
  const time = message.timestamp
    ? new Date(message.timestamp).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <div
      className={`message-in flex gap-3 ${isBot ? "justify-start" : "justify-end"}`}
    >
      {isBot && <BotIcon />}

      <div
        className={`flex flex-col gap-1.5 max-w-[78%] ${isBot ? "items-start" : "items-end"}`}
      >
        <div
          className="rounded-2xl px-4 py-3 text-sm leading-relaxed"
          style={{
            background: isBot
              ? message.isError
                ? "rgba(255, 80, 80, 0.1)"
                : "var(--color-bot-bubble)"
              : "var(--color-user-bubble)",
            border: isBot
              ? message.isError
                ? "1px solid rgba(255,80,80,0.25)"
                : "1px solid var(--color-border)"
              : "1px solid rgba(56,100,180,0.35)",
            color: message.isError ? "#ff9999" : "var(--color-text-primary)",
            borderRadius: isBot
              ? "4px 18px 18px 18px"
              : "18px 4px 18px 18px",
          }}
        >
          {isBot ? (
            <div className="prose-chat">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {message.content}
              </ReactMarkdown>
            </div>
          ) : (
            <p className="whitespace-pre-wrap">{message.content}</p>
          )}
        </div>

        {/* Sources */}
        {isBot && message.sources && message.sources.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-1">
            {message.sources.map((src, i) => (
              <SourceTag key={i} name={src} />
            ))}
          </div>
        )}

        <span
          className="text-xs px-1"
          style={{ color: "var(--color-text-muted)" }}
        >
          {time}
        </span>
      </div>

      {!isBot && <UserIcon />}
    </div>
  );
}
