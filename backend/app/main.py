import logging
import logging.config

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.database import lifespan
from app.rag import get_rag_response, get_vectorstore_status
from app.memory import (
    get_memory_summary,
    get_long_term_facts,
    save_long_term_fact,
    clear_long_term_facts,
    get_short_term_history,
    get_all_threads,
    delete_thread_meta,
)

logging.config.dictConfig({
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "detailed": {
            "format": "%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
            "datefmt": "%H:%M:%S",
        },
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "detailed",
            "stream": "ext://sys.stdout",
        },
    },
    "loggers": {
        "rag": {"handlers": ["console"], "level": "DEBUG", "propagate": False},
    },
    "root": {"handlers": ["console"], "level": "WARNING"},
})

logger = logging.getLogger("rag.main")

app = FastAPI(title="RAG Chatbot API", version="3.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message:   str
    thread_id: str
    user_id:   str


class ChatResponse(BaseModel):
    response:        str
    sources:         list[str] = []
    long_term_facts: list[str] = []
    new_facts_saved: list[str] = []


class AddFactRequest(BaseModel):
    user_id: str
    fact:    str


@app.get("/")
async def root():
    return {"status": "ok", "message": "RAG Chatbot API v3.1"}


@app.get("/health")
async def health():
    return {
        "status":      "ok",
        "vectorstore": get_vectorstore_status(),
        "memory": {
            "short_term": "AsyncPostgresSaver (Postgres-backed)",
            "long_term":  "AsyncPostgresStore (Postgres-backed)",
        },
    }


@app.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    if not req.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty")
    if not req.thread_id.strip():
        raise HTTPException(status_code=400, detail="thread_id required")
    if not req.user_id.strip():
        raise HTTPException(status_code=400, detail="user_id required")

    logger.info("Chat — user=%s thread=%s msg=%r", req.user_id, req.thread_id, req.message[:80])

    try:
        result   = await get_rag_response(query=req.message, thread_id=req.thread_id, user_id=req.user_id)
        lt_facts = await get_long_term_facts(req.user_id)
        return ChatResponse(
            response=result["answer"],
            sources=result.get("sources", []),
            long_term_facts=lt_facts,
            new_facts_saved=result.get("new_facts_saved", []),
        )
    except Exception as e:
        logger.exception("Error in /chat: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


# ── Conversation history ───────────────────────────────────────────────────────

@app.get("/conversations/{user_id}")
async def list_conversations(user_id: str):
    threads = await get_all_threads(user_id)
    return {"conversations": threads}


@app.get("/conversations/{user_id}/{thread_id}")
async def get_conversation(user_id: str, thread_id: str):
    history = await get_short_term_history(thread_id)
    return {"thread_id": thread_id, "messages": history}


@app.delete("/conversations/{user_id}/{thread_id}")
async def delete_conversation(user_id: str, thread_id: str):
    await delete_thread_meta(user_id, thread_id)
    return {"status": "ok"}


# ── Memory management ─────────────────────────────────────────────────────────

@app.get("/memory/{user_id}")
async def get_memory(user_id: str, thread_id: str = "default"):
    return await get_memory_summary(user_id, thread_id)


@app.get("/memory/{user_id}/history")
async def get_history(user_id: str, thread_id: str = "default"):
    return {"thread_id": thread_id, "history": await get_short_term_history(thread_id)}


@app.post("/memory/fact")
async def add_fact(req: AddFactRequest):
    await save_long_term_fact(req.user_id, req.fact)
    return {"status": "ok", "facts": await get_long_term_facts(req.user_id)}


@app.delete("/memory/{user_id}/facts")
async def delete_facts(user_id: str):
    await clear_long_term_facts(user_id)
    return {"status": "ok", "message": f"Long-term facts cleared for {user_id}"}