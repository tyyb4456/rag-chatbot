"""
Wipes the Pinecone index and re-ingests all documents from docs/.
Run this after adding, removing, or updating any document.

Usage:
    python rebuild_index.py
"""
import os
import time
from dotenv import load_dotenv

load_dotenv()

from pinecone import Pinecone

PINECONE_API_KEY    = os.getenv("PINECONE_API_KEY", "")
PINECONE_INDEX_NAME = os.getenv("PINECONE_INDEX_NAME", "rag-chatbot")


def rebuild():
    pc = Pinecone(api_key=PINECONE_API_KEY)
    existing = [idx["name"] for idx in pc.list_indexes()]

    if PINECONE_INDEX_NAME in existing:
        print(f"🗑️  Deleting existing index '{PINECONE_INDEX_NAME}'...")
        pc.delete_index(PINECONE_INDEX_NAME)
        # Wait for deletion
        while PINECONE_INDEX_NAME in [idx["name"] for idx in pc.list_indexes()]:
            print("⏳ Waiting for deletion...")
            time.sleep(2)
        print("✅ Index deleted.")

    print("\n🔄 Re-ingesting all documents from docs/ ...\n")

    # Reset the global vectorstore so _get_vectorstore() triggers full ingest
    import app.rag as rag
    rag._vectorstore = None

    vs = rag._get_vectorstore()

    stats = pc.Index(PINECONE_INDEX_NAME).describe_index_stats()
    print(f"\n✅ Done! {stats.get('total_vector_count', 0)} vectors now in Pinecone.")


if __name__ == "__main__":
    rebuild()
