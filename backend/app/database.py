"""
PostgreSQL connection lifecycle for FastAPI.

Both the short-term checkpointer (AsyncPostgresSaver) and the
long-term store (AsyncPostgresStore) are initialised once at server
startup using FastAPI's lifespan context manager and kept alive for
the entire process — exactly as the LangGraph docs recommend.

Sources:
  Short-term: https://docs.langchain.com/oss/python/langchain/short-term-memory
  Long-term:  https://docs.langchain.com/oss/python/langchain/long-term-memory
  FastAPI lifespan: https://github.com/langchain-ai/langgraph/discussions/3683
"""

from __future__ import annotations

import os
from contextlib import asynccontextmanager
from typing import Optional

from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver   # short-term
from langgraph.store.postgres import AsyncPostgresStore             # long-term

from dotenv import load_dotenv
load_dotenv()

DATABASE_URL: str = os.getenv(
    "DATABASE_URL",
    "",
)

# ── Module-level singletons (set during lifespan startup) ─────────────────────
checkpointer: Optional[AsyncPostgresSaver]  = None
store:        Optional[AsyncPostgresStore]  = None

# Keep the async context managers alive for the server lifetime
_checkpointer_cm = None
_store_cm        = None


@asynccontextmanager
async def lifespan(_app):
    """
    FastAPI lifespan: open both Postgres connections at startup,
    call .setup() to auto-create tables on first run, then close cleanly.
    """
    global checkpointer, store, _checkpointer_cm, _store_cm

    print("🐘 Connecting to PostgreSQL...")

    # ── Short-term: AsyncPostgresSaver ────────────────────────────────────────
    _checkpointer_cm = AsyncPostgresSaver.from_conn_string(DATABASE_URL)
    checkpointer = await _checkpointer_cm.__aenter__()
    await checkpointer.setup()          # idempotent — creates tables if missing
    print("✅ Short-term checkpointer (AsyncPostgresSaver) ready.")

    # ── Long-term: AsyncPostgresStore ─────────────────────────────────────────
    _store_cm = AsyncPostgresStore.from_conn_string(DATABASE_URL)
    store = await _store_cm.__aenter__()
    await store.setup()                 # idempotent — creates tables if missing
    print("✅ Long-term store (AsyncPostgresStore) ready.")

    yield   # ← server runs here

    # ── Graceful shutdown ─────────────────────────────────────────────────────
    print("🔌 Closing PostgreSQL connections...")
    await _store_cm.__aexit__(None, None, None)
    await _checkpointer_cm.__aexit__(None, None, None)
    print("✅ PostgreSQL connections closed.")
