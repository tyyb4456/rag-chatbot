# RAG Chatbot

A full-stack AI chatbot powered by Retrieval-Augmented Generation (RAG).  
Built with **FastAPI** · **LangChain** · **Google Gemini** · **FAISS** · **React 19** · **Vite 8** · **Tailwind CSS v4**

---

## Architecture

```
User Query
    │
    ▼
React Frontend (Vite 8 + Tailwind v4)
    │  HTTP POST /api/chat
    ▼
FastAPI Backend
    ├── Retrieve top-k chunks from FAISS vectorstore
    ├── Build prompt: system + history + context + query
    └── Call Gemini 2.0 Flash → stream response
         │
         ▼
    Return answer + source filenames
```

---

## Quick Start

### 1. Prerequisites
- Python 3.11+
- Node.js 20+
- Google AI API key → https://aistudio.google.com/

### 2. Add your documents
Drop PDF, TXT, or DOCX files into `backend/docs/`:
```
backend/docs/
├── my-paper.pdf
├── notes.txt
└── report.docx
```

### 3. Backend setup
```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure API key
cp .env.example .env
# Edit .env and set: GOOGLE_API_KEY=your_key_here

# Start server (auto-indexes docs on first run)
python run.py
```
Backend runs at → http://localhost:8000  
API docs at → http://localhost:8000/docs

### 4. Frontend setup
```bash
cd frontend
npm install
npm run dev
```
Frontend runs at → http://localhost:5173

---

## Adding More Documents

After adding new files to `backend/docs/`:
```bash
cd backend
python rebuild_index.py
```
This clears the old FAISS index and rebuilds from all documents.

---

## Project Structure

```
rag-chatbot/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI routes
│   │   └── rag.py           # RAG engine: load → split → embed → retrieve → generate
│   ├── docs/                # ← PUT YOUR DOCUMENTS HERE
│   ├── vectorstore/         # Auto-generated FAISS index (git-ignored)
│   ├── requirements.txt
│   ├── rebuild_index.py     # Re-index after adding docs
│   ├── .env.example
│   └── run.py
│
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── ChatMessage.jsx   # Markdown-rendered messages + source tags
    │   │   ├── TypingIndicator.jsx
    │   │   └── Sidebar.jsx       # Suggested questions + status
    │   ├── hooks/
    │   │   └── useChat.js        # Conversation state management
    │   ├── App.jsx
    │   ├── api.js                # Fetch wrappers
    │   ├── main.jsx
    │   └── index.css             # Tailwind v4 + custom design tokens
    ├── index.html
    ├── vite.config.js            # Vite 8 config with @tailwindcss/vite plugin
    └── package.json
```

---

## API Reference

### `POST /chat`
```json
// Request
{
  "message": "What is the main argument of this paper?",
  "conversation_history": [
    { "role": "user", "content": "Hello" },
    { "role": "assistant", "content": "Hi! How can I help?" }
  ]
}

// Response
{
  "response": "The paper argues that...",
  "sources": ["attention-is-all-you-need.pdf (page 3)", "notes.txt"]
}
```

### `GET /health`
```json
{
  "status": "ok",
  "vectorstore": {
    "loaded": true,
    "doc_count": 142
  }
}
```

---

## Environment Variables

| Variable | Description |
|---|---|
| `GOOGLE_API_KEY` | Your Google Gemini API key |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend framework | React 19 |
| Build tool | Vite 8.0.2 |
| CSS | Tailwind CSS v4.2.2 |
| Markdown rendering | react-markdown + remark-gfm |
| Backend framework | FastAPI 0.115 |
| LLM | Google Gemini 2.0 Flash |
| Embeddings | Google gemini-embedding-001 |
| Vector store | FAISS (CPU) |
| RAG framework | LangChain 0.3 |
| Document loaders | pypdf, docx2txt |
