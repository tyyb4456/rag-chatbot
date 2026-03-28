"""
RAG engine — calls save_thread_meta after every turn so the conversation
list in the sidebar stays up to date.
"""

from __future__ import annotations

import os
import glob
import re
import time
import logging
from pathlib import Path
from typing import Optional

from langchain_google_genai import ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings
from langchain_pinecone import PineconeVectorStore
from langchain_community.document_loaders import PyPDFLoader, TextLoader, Docx2txtLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain.messages import HumanMessage, AIMessage, SystemMessage
from langchain_core.documents import Document
from pinecone import Pinecone, ServerlessSpec

from app.memory import (
    get_short_term_history,
    save_short_term_turn,
    get_long_term_facts,
    save_long_term_fact,
    save_thread_meta,
)

from dotenv import load_dotenv
load_dotenv()

logger = logging.getLogger("rag.engine")

# ─── Config ────────────────────────────────────────────────────────────────────
DOCS_DIR            = Path(__file__).parent.parent / "docs"
GOOGLE_API_KEY      = os.getenv("GOOGLE_API_KEY", "")
PINECONE_API_KEY    = os.getenv("PINECONE_API_KEY", "")
PINECONE_INDEX_NAME = os.getenv("PINECONE_INDEX_NAME", "rag-chatbot")
EMBEDDING_DIMENSION = 768

_vectorstore: Optional[PineconeVectorStore] = None
_embeddings  = None
_llm         = None

BASE_SYSTEM_PROMPT = """You are a knowledgeable and helpful AI assistant with access to a curated knowledge base.

Guidelines:
- Answer questions using the provided context from the knowledge base.
- Be clear, accurate, and concise.
- If the context doesn't contain enough information, say so honestly.
- Do not fabricate information.
- Format responses with markdown where appropriate (bold, lists, code blocks).

When you learn something new and specific about the user (name, job, goals,
preferences, language, expertise level, etc.) — output a tag at the very END
of your response on its own line:
  [REMEMBER: <one-sentence fact about the user>]

Only emit this when genuinely useful to remember. Never fabricate it.
"""


def _build_system_prompt(long_term_facts: list[str]) -> str:
    if not long_term_facts:
        return BASE_SYSTEM_PROMPT
    facts_block = "\n".join(f"  - {f}" for f in long_term_facts)
    return BASE_SYSTEM_PROMPT + f"\n\nWhat you already know about this user:\n{facts_block}\n"


def _extract_and_strip_remember(text: str) -> tuple[str, list[str]]:
    pattern = r"\[REMEMBER:\s*(.+?)\]"
    facts   = re.findall(pattern, text, flags=re.IGNORECASE)
    clean   = re.sub(pattern, "", text, flags=re.IGNORECASE).rstrip()
    return clean, facts


def _get_embeddings():
    global _embeddings
    if _embeddings is None:
        _embeddings = GoogleGenerativeAIEmbeddings(
            model="models/gemini-embedding-001",
            google_api_key=GOOGLE_API_KEY,
        )
    return _embeddings


def _get_llm():
    global _llm
    if _llm is None:
        _llm = ChatGoogleGenerativeAI(
            model="gemini-2.5-flash",
            temperature=0.3,
            google_api_key=GOOGLE_API_KEY,
        )
    return _llm


def _get_pinecone_index():
    pc       = Pinecone(api_key=PINECONE_API_KEY)
    existing = [idx["name"] for idx in pc.list_indexes()]
    if PINECONE_INDEX_NAME not in existing:
        logger.info("📌 Creating Pinecone index '%s'...", PINECONE_INDEX_NAME)
        pc.create_index(
            name=PINECONE_INDEX_NAME,
            dimension=EMBEDDING_DIMENSION,
            metric="cosine",
            spec=ServerlessSpec(cloud="aws", region="us-east-1"),
        )
        while not pc.describe_index(PINECONE_INDEX_NAME).status["ready"]:
            time.sleep(2)
        logger.info("✅ Pinecone index ready.")
    else:
        logger.info("✅ Using existing Pinecone index '%s'.", PINECONE_INDEX_NAME)
    return pc.Index(PINECONE_INDEX_NAME)


def _load_documents() -> list[Document]:
    docs = []
    DOCS_DIR.mkdir(exist_ok=True)
    for pattern, Loader, kwargs in [
        ("**/*.pdf",  PyPDFLoader,    {}),
        ("**/*.txt",  TextLoader,     {"encoding": "utf-8"}),
        ("**/*.docx", Docx2txtLoader, {}),
    ]:
        for fp in glob.glob(str(DOCS_DIR / pattern), recursive=True):
            try:
                loaded = Loader(fp, **kwargs).load()
                docs.extend(loaded)
                logger.info("  ✅ %s → %d page(s)", Path(fp).name, len(loaded))
            except Exception as e:
                logger.error("  ❌ %s: %s", fp, e)
    return docs


def _get_vectorstore() -> PineconeVectorStore:
    global _vectorstore
    if _vectorstore is not None:
        return _vectorstore

    embeddings = _get_embeddings()
    index      = _get_pinecone_index()
    total      = index.describe_index_stats().get("total_vector_count", 0)

    if total > 0:
        logger.info("📦 Pinecone has %d vectors — connecting directly.", total)
        _vectorstore = PineconeVectorStore(index=index, embedding=embeddings)
    else:
        logger.info("📭 Empty index — ingesting documents...")
        _ingest_documents(index, embeddings)
    return _vectorstore


def _ingest_documents(index, embeddings) -> None:
    global _vectorstore
    raw = _load_documents()
    if not raw:
        raw = [Document(
            page_content="No documents loaded. Add files to docs/ and restart.",
            metadata={"source": "system"},
        )]
    splits = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200).split_documents(raw)
    logger.info("✂️  %d chunks → upserting to Pinecone...", len(splits))
    _vectorstore = PineconeVectorStore.from_documents(
        documents=splits, embedding=embeddings,
        index_name=PINECONE_INDEX_NAME, pinecone_api_key=PINECONE_API_KEY,
    )
    logger.info("✅ %d chunks live.", len(splits))


def get_vectorstore_status() -> dict:
    try:
        pc       = Pinecone(api_key=PINECONE_API_KEY)
        existing = [idx["name"] for idx in pc.list_indexes()]
        if PINECONE_INDEX_NAME not in existing:
            return {"loaded": False, "error": "Index not found"}
        stats = pc.Index(PINECONE_INDEX_NAME).describe_index_stats()
        return {"loaded": True, "doc_count": stats.get("total_vector_count", 0), "index_name": PINECONE_INDEX_NAME}
    except Exception as e:
        return {"loaded": False, "error": str(e)}


async def get_rag_response(query: str, thread_id: str, user_id: str) -> dict:
    vs  = _get_vectorstore()
    llm = _get_llm()

    logger.debug("[rag] Query — thread=%s user=%s query=%r", thread_id, user_id, query[:80])

    # 1. Retrieve from Pinecone
    results        = vs.similarity_search_with_relevance_scores(query, k=4)
    context_chunks = []
    sources        = []
    for doc, score in results:
        if score > 0.3:
            context_chunks.append(doc.page_content)
            src   = doc.metadata.get("source", "Unknown")
            page  = doc.metadata.get("page", None)
            label = Path(src).name if src != "Unknown" else "Unknown"
            if page is not None:
                label += f" (page {int(page) + 1})"
            if label not in sources:
                sources.append(label)
    context = "\n\n---\n\n".join(context_chunks) or "No relevant context found."
    logger.debug("[rag] Retrieved %d relevant chunks, sources=%s", len(context_chunks), sources)

    # 2. Short-term history
    history = await get_short_term_history(thread_id)

    # 3. Long-term facts
    lt_facts = await get_long_term_facts(user_id)

    # 4. Build messages
    messages = [SystemMessage(content=_build_system_prompt(lt_facts))]
    for turn in history[-12:]:
        if turn["role"] == "user":
            messages.append(HumanMessage(content=turn["content"]))
        else:
            messages.append(AIMessage(content=turn["content"]))
    messages.append(HumanMessage(content=(
        f"Context from knowledge base:\n{context}\n\n---\n\n"
        f"User question: {query}\n\n"
        "Answer based on the context. If context is not relevant, say so."
    )))

    # 5. Call LLM
    response   = await llm.ainvoke(messages)
    raw_answer = response.content

    # 6. Extract + persist new long-term facts
    clean_answer, new_facts = _extract_and_strip_remember(raw_answer)
    for fact in new_facts:
        await save_long_term_fact(user_id, fact.strip())
        logger.info("🧠 [%s] Long-term fact saved: %s", user_id, fact.strip())

    # 7. Persist this turn to short-term memory
    await save_short_term_turn(thread_id, query, clean_answer)

    # 8. Update thread metadata so the sidebar stays current
    new_turn_count = len(history) + 1   # history before this turn, +1 for new pair
    await save_thread_meta(
        user_id=user_id,
        thread_id=thread_id,
        user_msg=query,
        message_count=new_turn_count,
    )

    return {"answer": clean_answer, "sources": sources, "new_facts_saved": new_facts}