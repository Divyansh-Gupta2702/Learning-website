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

Open <http://127.0.0.1:8000> in a browser for the article library. The home page lists article names only; PDF text is loaded when a reader opens an article. The floating “Ask the guide” button opens the integrated chatbot; `/chat` opens the full chatbot page. The PDFs are indexed for chatbot retrieval when the server starts. Restart it after adding or removing PDFs.

## Configuration

PDFs are read from the `content/` folder by default. Set `PDF_DIR` to another folder if needed. `GROQ_MODEL`, `CHUNK_WORDS`, `CHUNK_OVERLAP`, and `TOP_K` can also be changed in `.env`.

The retrieval step is local BM25 keyword search across all PDFs, including `AI Engineering.pdf`. The question and selected passages are sent to Groq's `openai/gpt-oss-120b` model to generate the answer. Use the source file and page references shown below each answer to check the supporting material.
