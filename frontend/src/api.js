const API_BASE = "/api";

export async function sendMessage(message, threadId, userId) {
  const response = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, thread_id: threadId, user_id: userId }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.detail || `HTTP ${response.status}`);
  }
  return response.json();
}

export async function checkHealth() {
  const r = await fetch(`${API_BASE}/health`);
  if (!r.ok) throw new Error("Backend unreachable");
  return r.json();
}

export async function getMemory(userId, threadId) {
  const r = await fetch(`${API_BASE}/memory/${userId}?thread_id=${threadId}`);
  if (!r.ok) throw new Error("Memory fetch failed");
  return r.json();
}

export async function clearFacts(userId) {
  const r = await fetch(`${API_BASE}/memory/${userId}/facts`, { method: "DELETE" });
  if (!r.ok) throw new Error("Clear failed");
  return r.json();
}

export async function listConversations(userId) {
  const r = await fetch(`${API_BASE}/conversations/${userId}`);
  if (!r.ok) throw new Error("Failed to load conversations");
  return r.json(); // { conversations: [...] }
}

export async function loadConversation(userId, threadId) {
  const r = await fetch(`${API_BASE}/conversations/${userId}/${threadId}`);
  if (!r.ok) throw new Error("Failed to load conversation");
  return r.json(); // { thread_id, messages: [{role, content}] }
}

export async function deleteConversation(userId, threadId) {
  const r = await fetch(`${API_BASE}/conversations/${userId}/${threadId}`, { method: "DELETE" });
  if (!r.ok) throw new Error("Delete failed");
  return r.json();
}