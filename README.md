# Fieldnotes Learning Library

A reading site for the numbered programming PDFs in `content/`, with a built-in question answering guide. It extracts the PDFs into readable, page-cited articles, filters them by topic, and provides light and dark themes. `AI Engineering.pdf`, when present in `content/`, is kept in the chatbot retrieval collection and excluded from the article library.

## Requirements

- Python 3.10 or newer
- A Groq API key for generating answers (PDF parsing and retrieval run locally)

## Windows setup

Open PowerShell in this folder and run:

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `.env` and replace `your_groq_api_key_here` with your Groq API key. Then start the app:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8000
```

Open <http://127.0.0.1:8000> in a browser for the article library. The home page lists article names only; PDF text is loaded when a reader opens an article. Use the floating “Ask the guide” button to open the integrated chatbot. The PDFs are indexed for chatbot retrieval when the server starts. Restart it after adding or removing PDFs.

The library includes a home-page progress dashboard, curated learning paths, full-text PDF search, related notes, and reader actions (bookmarks, completion, and saved reading position) stored in the browser. The guide offers explain, example, quiz, and summary modes; answers show linked citations and expandable retrieved passages. Chat history is stored in browser local storage. Helpful/not helpful feedback is written locally to `feedback.jsonl` and excluded from version control.

## Configuration

PDFs are read from the `content/` folder by default. Set `PDF_DIR` to another folder if needed. `GROQ_MODEL`, `CHUNK_WORDS`, `CHUNK_OVERLAP`, and `TOP_K` can also be changed in `.env`.

The retrieval step is local BM25 keyword search across all PDFs, including `AI Engineering.pdf`. The question and any relevant passages are sent to Groq's `openai/gpt-oss-120b` model. The guide answers questions about computer science, AI engineering, and related technology fields, including topics beyond the library using general knowledge. It redirects unrelated questions and cites notes when they support an answer. Use the source file and page references shown below an answer to check note-based claims.
