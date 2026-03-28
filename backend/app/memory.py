"""
Memory helpers — thin wrappers over the Postgres-backed singletons
initialised in database.py.

SHORT-TERM  →  AsyncPostgresStore  (namespace: thread_id, "messages")
               • Simple JSON blob: {"messages": [{role, content}, ...]}
               • One record per thread, updated on every turn
               • Survives server restarts ✓

LONG-TERM   →  AsyncPostgresStore  (namespace: user_id, "facts")
               • Stores extracted user facts / preferences
               • Survives server restarts ✓
"""

from __future__ import annotations

import uuid
import logging
from datetime import datetime, timezone

import app.database as db

logger = logging.getLogger("rag.memory")


# ── Short-term helpers ─────────────────────────────────────────────────────────

def _thread_ns(thread_id: str) -> tuple:
    return (thread_id, "messages")

MESSAGES_KEY = "history"


async def get_short_term_history(thread_id: str) -> list[dict]:
    """
    Load [{role, content}, ...] for this thread.
    Returns [] for a brand-new thread.
    """
    if db.store is None:
        raise RuntimeError("Store not initialised — did the lifespan run?")

    logger.debug("[short-term] Loading history for thread_id=%s", thread_id)

    try:
        item = await db.store.aget(_thread_ns(thread_id), MESSAGES_KEY)
    except Exception:
        item = None

    if item is None:
        logger.debug("[short-term] No history found for thread_id=%s (new thread)", thread_id)
        return []

    messages = item.value.get("messages", [])
    logger.debug(
        "[short-term] Loaded %d message(s) (%d turn(s)) for thread_id=%s",
        len(messages), len(messages) // 2, thread_id,
    )
    return messages


async def save_short_term_turn(thread_id: str, user_msg: str, ai_msg: str) -> None:
    """Append one user+assistant turn and persist."""
    if db.store is None:
        raise RuntimeError("Store not initialised.")

    logger.debug(
        "[short-term] Saving turn for thread_id=%s | user=%d chars | ai=%d chars",
        thread_id, len(user_msg), len(ai_msg),
    )

    existing = await get_short_term_history(thread_id)

    existing.append({"role": "user",      "content": user_msg})
    existing.append({"role": "assistant", "content": ai_msg})

    await db.store.aput(
        _thread_ns(thread_id),
        MESSAGES_KEY,
        {"messages": existing},
    )

    logger.info(
        "[short-term] ✅ Turn saved — thread_id=%s | total messages=%d",
        thread_id, len(existing),
    )


# ── Thread listing helpers ─────────────────────────────────────────────────────

async def get_all_threads(user_id: str) -> list[dict]:
    if db.store is None:
        raise RuntimeError("Store not initialised.")

    ns    = (user_id, "threads")
    items = await db.store.asearch(ns)
    threads = []
    for item in items:
        val = item.value
        if isinstance(val, dict) and "thread_id" in val:
            threads.append(val)

    threads.sort(key=lambda t: t.get("updated_at", ""), reverse=True)
    logger.debug("[threads] Found %d thread(s) for user_id=%s", len(threads), user_id)
    return threads


async def save_thread_meta(
    user_id: str,
    thread_id: str,
    user_msg: str,
    message_count: int,
) -> None:
    if db.store is None:
        raise RuntimeError("Store not initialised.")

    ns = (user_id, "threads")

    existing_items = await db.store.asearch(ns)
    existing = next(
        (item.value for item in existing_items if item.value.get("thread_id") == thread_id),
        None,
    )
    title = existing["title"] if existing else user_msg[:60]

    record = {
        "thread_id":     thread_id,
        "title":         title,
        "last_message":  user_msg[:80],
        "updated_at":    datetime.now(timezone.utc).isoformat(),
        "message_count": message_count,
    }
    await db.store.aput(ns, thread_id, record)
    logger.debug("[threads] Meta upserted for thread_id=%s title=%r", thread_id, title)


async def delete_thread_meta(user_id: str, thread_id: str) -> None:
    if db.store is None:
        raise RuntimeError("Store not initialised.")
    ns = (user_id, "threads")
    await db.store.adelete(ns, thread_id)
    logger.info("[threads] 🗑️  Thread meta deleted — thread_id=%s user_id=%s", thread_id, user_id)


# ── Long-term helpers ─────────────────────────────────────────────────────────

def _namespace(user_id: str) -> tuple:
    return (user_id, "facts")


async def get_long_term_facts(user_id: str) -> list[str]:
    if db.store is None:
        raise RuntimeError("Store not initialised.")

    logger.debug("[long-term] Fetching facts for user_id=%s", user_id)
    items = await db.store.asearch(_namespace(user_id))
    facts: list[str] = []
    for item in items:
        val = item.value
        if isinstance(val, dict) and "fact" in val:
            facts.append(val["fact"])
        elif isinstance(val, str):
            facts.append(val)

    logger.debug("[long-term] Found %d fact(s) for user_id=%s", len(facts), user_id)
    return facts


async def save_long_term_fact(user_id: str, fact: str) -> None:
    if db.store is None:
        raise RuntimeError("Store not initialised.")
    key = str(uuid.uuid4())
    logger.info("[long-term] 🧠 Saving fact for user_id=%s | key=%s | fact=%r", user_id, key, fact)
    await db.store.aput(_namespace(user_id), key, {"fact": fact})


async def clear_long_term_facts(user_id: str) -> None:
    if db.store is None:
        raise RuntimeError("Store not initialised.")
    logger.info("[long-term] 🗑️  Clearing all facts for user_id=%s", user_id)
    items = await db.store.asearch(_namespace(user_id))
    count = 0
    for item in items:
        await db.store.adelete(_namespace(user_id), item.key)
        count += 1
    logger.info("[long-term] Deleted %d fact(s) for user_id=%s", count, user_id)


async def get_memory_summary(user_id: str, thread_id: str) -> dict:
    logger.debug("[memory] Summary requested — user_id=%s thread_id=%s", user_id, thread_id)
    facts   = await get_long_term_facts(user_id)
    history = await get_short_term_history(thread_id)
    return {
        "user_id":          user_id,
        "thread_id":        thread_id,
        "long_term_facts":  facts,
        "short_term_turns": len(history) // 2,
    }