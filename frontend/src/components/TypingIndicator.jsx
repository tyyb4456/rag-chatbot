export function TypingIndicator() {
  return (
    <div className="message-in flex gap-3 justify-start">
      <div
        className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm"
        style={{
          background: "linear-gradient(135deg, #3d54c7, #6e8cff)",
          boxShadow: "0 0 12px rgba(110,140,255,0.3)",
        }}
      >
        ✦
      </div>
      <div
        className="flex items-center gap-1.5 px-4 py-3 rounded-2xl"
        style={{
          background: "var(--color-bot-bubble)",
          border: "1px solid var(--color-border)",
          borderRadius: "4px 18px 18px 18px",
        }}
      >
        <span
          className="typing-dot w-1.5 h-1.5 rounded-full"
          style={{ background: "#6e8cff" }}
        />
        <span
          className="typing-dot w-1.5 h-1.5 rounded-full"
          style={{ background: "#6e8cff" }}
        />
        <span
          className="typing-dot w-1.5 h-1.5 rounded-full"
          style={{ background: "#6e8cff" }}
        />
      </div>
    </div>
  );
}
