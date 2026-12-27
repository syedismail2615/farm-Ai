# KisanSaathi backend

FastAPI and SQLite service for the frontend, with local FAISS retrieval and optional IBM Watsonx Granite answer generation. No agricultural records are included in this project. Until the original dataset has been provided, processed, and indexed, chat reports that source data is unavailable and will not invent an answer.

## Setup

From the project root, create and activate a virtual environment, then install dependencies:

```powershell
py -3.10 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env
```

Python 3.10 or newer is required. The default SQLite database is created at `backend/data/kcc.db` when the API starts. No external service is required for offline retrieval after the local model and index are available.

Install the AI stack for embeddings, FAISS, and Granite integration:

```powershell
python -m pip install -r backend\requirements-ai.txt
```

This adds CPU FAISS, Sentence Transformers/PyTorch, NumPy, and the IBM Watsonx SDK. The embedding model downloads the first time the index is built; once cached, indexing and retrieval use local model files. Configure `WATSONX_API_KEY`, `WATSONX_PROJECT_ID`, and the region-specific `WATSONX_URL` in `backend/.env` to enable online generation. Credentials are never read from frontend assets.

## Run

From the project root:

```powershell
python -m uvicorn backend.main:app --reload
```

The API listens on `http://127.0.0.1:8000`. Swagger UI is at `http://127.0.0.1:8000/docs`; the OpenAPI schema is at `/openapi.json`.

In a second terminal, serve the existing frontend:

```powershell
python -m http.server 8765 --bind 127.0.0.1 --directory frontend
```

Open `http://127.0.0.1:8765`. The frontend calls the API at `http://127.0.0.1:8000` by default. To use another URL, set `window.KISAN_API_BASE_URL` in `frontend/js/config.js`. This setting is a public URL, not a place for secrets. `FRONTEND_ORIGINS` in `backend/.env` must contain the exact frontend origin.

The assistant also uses the browser's Web Speech APIs when available. Speech locale options are `en-US`, `hi-IN`, `te-IN`, `ta-IN`, `kn-IN`, and `mr-IN`. Choose a locale, press **Speak**, then review or edit the recognized text before submitting it. Answers are read aloud only after pressing **Listen**; voice, playback rate, pause, resume, and stop controls are available. Microphone access may require browser permission and a secure context (localhost is accepted by modern browsers). Recognition languages and installed speech voices vary by browser and device. Browser speech recognition may process audio through its own service; review the browser's privacy settings. Speech locale is separate from the API response-language selector, which currently supports English, Hindi, and Kannada; typing remains available when voice features or a requested locale are unsupported.

## API endpoints

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Database, dataset, retrieval-index, and Watsonx readiness |
| POST | `/api/chat` | Offline retrieval, online Granite, or automatic fallback |
| GET | `/api/history` | Paginated conversation summaries |
| GET | `/api/history/{id}` | A conversation and its messages |
| DELETE | `/api/history/{id}` | Delete a conversation |
| POST | `/api/feedback` | Validate and save feedback |
| GET | `/api/languages` | Available language codes |
| GET | `/api/agriculture/faqs` | Dataset questions, optionally filtered by `q` |

Chat request example:

```json
{
  "query": "How can I identify this crop issue?",
  "language": "en",
  "response_mode": "auto"
}
```

Supported language codes are `en`, `hi`, and `kn`; response modes are `offline`, `online`, and `auto`. The response retains the `answer` field for compatibility and adds `offline_answer`, `online_answer`, `sources`, `confidence`, `fallback_status`, and `error`. Automatic mode falls back to retrieval-only when Watsonx is unconfigured or unavailable. Online generation is skipped when no source records meet the confidence threshold. The service only generates embeddings for agricultural-scope queries.

## Process the original dataset

Place the licensed/authorized original CSV at `backend/data/raw/raw_kcc.csv`. The processor uses recognizable question/answer headers when available. Otherwise specify the source header names explicitly:

```powershell
python -m backend.utils.process_dataset
python -m backend.utils.process_dataset --question-column QueryText --answer-column KccAns
```

The processor writes `backend/data/processed/clean_kcc.csv` and `backend/data/processed/kcc_qa_pairs.json`. It normalizes whitespace, drops rows missing a question or answer, removes duplicate question/answer pairs, and preserves the other cleaned CSV columns as per-record metadata. It does not invent, infer, translate, or fill any records. If the source file or required columns are missing, processing stops with an error and does not produce empty substitute data.

## Build embeddings and FAISS index

After installing `requirements-ai.txt` and processing the dataset:

```powershell
python -m backend.utils.build_index
```

Artifacts are written under `backend/data/processed/`:

- `kcc_embeddings.pkl` — normalized vectors and dataset fingerprint.
- `faiss_index.bin` — inner-product FAISS index over normalized vectors (cosine similarity).
- `meta.pkl` — record mapping, metadata, model and source fingerprint.

The index builder reuses these artifacts when their model and processed-dataset fingerprint match. Pass `--force` to rebuild explicitly. By default, retrieval returns up to five records whose cosine similarity is at least `0.48`. Tune `RETRIEVAL_TOP_K` and `RETRIEVAL_THRESHOLD` in `.env` against the real dataset before deployment. Do not treat a high similarity score as a validated diagnosis.

Run the ten requested query checks only after processing and indexing:

```powershell
python -m backend.utils.evaluate_queries
```

The evaluator lists source matches and confidence; it does not claim clinical correctness. It exits without evaluating when the source dataset is absent. No `raw_kcc.csv` was present during this implementation, so those ten agricultural queries could not be assessed against real records.

After processing or rebuilding an index while the API is running, restart the API process so cached data/model artifacts reload.

## Answer safety

Offline mode returns only high-confidence source answers and their matching records. Low-confidence, out-of-scope, missing-index, or missing-dataset cases return explicit fallbacks. The online Granite prompt treats retrieved records as the primary evidence, separates retrieved information from AI explanation, declines unrelated questions, and prohibits unsupported product dosages and fabricated scheme rules. These safeguards do not make model output authoritative; verify regulated products and changing scheme details with current official guidance.

## Tests

From the project root:

```powershell
python -m pytest backend\tests -q
```

The endpoint schemas and interactive API documentation are also available at `/docs` while the server is running.
