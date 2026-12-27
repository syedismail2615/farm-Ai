# Kisan Call Centre Query Assistant

## 1. Project title

**Kisan Call Centre Query Assistant — AI Agricultural Helpdesk**

## 2. Project introduction

KisanSaathi is a local web application prototype for agricultural questions. The frontend is plain HTML, CSS, and JavaScript. A FastAPI backend provides chat, history, feedback, FAQs, and health endpoints. The optional retrieval pipeline uses a processed Kisan Call Centre (KCC) dataset, Sentence Transformers, and FAISS. Optional online answer generation uses IBM Watsonx Granite with retrieved records as context.

The repository intentionally excludes KCC datasets, generated records and indexes, downloaded model caches, local databases, and Watsonx credentials. These files may be large, require permission to redistribute, or be specific to an individual deployment. Obtain an authorized dataset and build local artifacts by following the instructions below. Without a matching dataset and index, the API reports that retrieval is unavailable instead of inventing an answer.

## 3. Problem statement

Farmers may need a simple way to describe crop, pest, fertilizer, and scheme questions and find relevant agricultural guidance. A useful assistant must make its sources and limitations clear, avoid unsupported recommendations, and offer a usable text interface when browser voice support is unavailable.

## 4. Project objectives

- Provide a farmer-friendly, responsive interface for agricultural questions.
- Retrieve answers only from available KCC records in offline mode.
- Optionally ground IBM Granite answers in retrieved KCC context.
- Preserve chat history and feedback in SQLite for local use.
- Support browser speech input/output when available, without requiring it.
- Make missing data, unavailable services, and low-confidence results explicit.

## 5. Features

- Dashboard, assistant, disease/pest/fertilizer/scheme information, question search, history, feedback, and project information.
- Offline, online, and automatic response modes.
- Configurable retrieval threshold and top-K.
- Dataset cleaning, duplicate removal, missing-value handling, and metadata retention.
- Browser speech recognition and speech synthesis controls; voice support varies by device.
- SQLite persistence, Pydantic request validation, CORS configuration, and Swagger documentation.
- Demonstration-only module/sample content is labeled. It is not a substitute for KCC data or professional advice.

## 6. Technology stack

| Area | Technology |
|---|---|
| Frontend | HTML, CSS, vanilla JavaScript |
| Browser voice | Web Speech API (`SpeechRecognition`/`webkitSpeechRecognition`, `SpeechSynthesis`) |
| API | Python 3.10+, FastAPI, Uvicorn, Pydantic |
| Persistence | SQLAlchemy and SQLite |
| Dataset | Python CSV/JSON processing |
| Optional retrieval | Sentence Transformers `all-MiniLM-L6-v2`, NumPy, `faiss-cpu` |
| Optional online generation | IBM Watsonx AI SDK, `ibm/granite-3-8b-instruct` |
| Tests | pytest and FastAPI TestClient |

## 7. System architecture

```text
Browser UI
  ├─ typed question or optional speech-to-text
  ├─ POST /api/chat
  └─ optional user-triggered text-to-speech
        │
        ▼
FastAPI ── SQLite (conversations, messages, feedback)
  │
  ├─ load processed KCC question/answer records
  ├─ encode query with all-MiniLM-L6-v2
  ├─ search normalized vectors in FAISS
  ├─ filter by scope and similarity threshold
  ├─ offline answer: retrieved KCC answer or explicit fallback
  └─ optional online answer: Granite with retrieved records as context

Original CSV ── dataset processor ── clean_kcc.csv + kcc_qa_pairs.json
                                      └─ embedding/index builder
                                          ├─ kcc_embeddings.pkl
                                          ├─ faiss_index.bin
                                          └─ meta.pkl
```

The browser sends no Watsonx credentials. Offline mode does not require Watsonx. The model and index must already be present for offline retrieval to work without downloading dependencies or model files.

## 8. Project workflow and source layout

The project keeps its existing paths because backend configuration and commands use them: tests remain under `backend/tests/` and data/artifacts under `backend/data/`, rather than duplicating these into parallel root directories.

```text
project-root/
├── frontend/
│   ├── assets/
│   ├── components/
│   ├── css/
│   ├── js/
│   ├── pages/
│   └── index.html
├── backend/
│   ├── data/
│   │   ├── raw/          # create locally; original CSV is not included
│   │   ├── processed/    # generated CSV, JSON, embeddings, FAISS artifacts
│   │   ├── models/       # downloaded embedding-model cache
│   │   └── kcc.db        # local SQLite database; ignored by Git
│   ├── models/
│   ├── routes/
│   ├── schemas/
│   ├── services/
│   ├── tests/
│   ├── utils/
│   ├── .env.example
│   ├── main.py
│   └── requirements*.txt
├── docs/
│   ├── API.md
│   ├── DEMO_WORKFLOW.md
│   ├── DEPLOYMENT.md
│   └── PROJECT_REPORT.md
├── .env.example
├── .gitignore
├── requirements.txt
├── TEST_REPORT.md
└── PHASE6_BUG_REPORT.md
```

Directories under `backend/data/` are created by setup/processing as needed. Raw datasets, generated artifacts, model caches, local databases, and real environment files are ignored by Git.

## 9. Installation

Run these commands from the project root in Windows PowerShell. Python 3.10 or newer is required; Python 3.12 was used for the recorded verification.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
Copy-Item .env.example backend\.env
```

Review `backend\.env` and adjust paths/origins for your environment. Keep real secrets there or in a deployment secret manager. Do not place secrets in `frontend/js/config.js`.

To install AI/ML dependencies (larger install; required for index generation and retrieval):

```powershell
python -m pip install -r backend\requirements-ai.txt
```

The AI dependency install may download PyTorch and related packages. The embedding model is downloaded on first index build unless it is already cached.

## 10. Dataset preparation

The KCC dataset is not distributed with this repository. Use a dataset only when its publisher explicitly permits your intended use. Check the Government of India [Open Government Data platform](https://www.data.gov.in/) for a Kisan Call Centre export, and verify its publisher, terms, and current download/API instructions. If no suitable public export is available, request an authorized copy from the KCC/data custodian. Do not use unofficial mirrors or publish records containing personal information.

Place the authorized CSV at:

```text
backend/data/raw/raw_kcc.csv
```

Then process it:

```powershell
python -m backend.utils.process_dataset
```

If the source column names cannot be inferred, specify the exact CSV headers:

```powershell
python -m backend.utils.process_dataset --question-column QueryText --answer-column KccAns
```

Outputs are `backend/data/processed/clean_kcc.csv` and `backend/data/processed/kcc_qa_pairs.json`. The processor normalizes text, skips missing question/answer rows, removes duplicate pairs, and preserves other available columns as metadata. It does not create or fill in records.

## 11. Embedding generation

After installing the AI requirements and processing the dataset:

```powershell
python -m backend.utils.build_index
```

The builder uses `sentence-transformers/all-MiniLM-L6-v2`, converts vectors to normalized float32, fingerprints the processed dataset/model, and reuses matching artifacts. Use `--force` only when an intentional rebuild is needed:

```powershell
python -m backend.utils.build_index --force
```

## 12. FAISS setup

The builder stores `kcc_embeddings.pkl`, `faiss_index.bin`, and `meta.pkl` under `backend/data/processed/`. The index uses inner product on normalized vectors (cosine similarity). Default retrieval is up to five matches with similarity at least `0.48`; tune `RETRIEVAL_TOP_K` and `RETRIEVAL_THRESHOLD` only after evaluating against the real dataset.

Run the included query evaluator after processing and indexing:

```powershell
python -m backend.utils.evaluate_queries
```

An evaluator result of `evaluated=false` means no corpus relevance conclusion was made. Do not present it as a pass or as an accuracy score.

## 13. IBM Watsonx configuration

Set these backend environment variables in `backend/.env` or the hosting platform's secret manager:

```dotenv
WATSONX_API_KEY=
WATSONX_PROJECT_ID=
WATSONX_URL=https://us-south.ml.cloud.ibm.com
WATSONX_MODEL_ID=ibm/granite-3-8b-instruct
```

Use the service URL/region for the configured IBM Cloud project. Never put the API key in frontend code, HTML, logs, or a committed file. Granite generation is skipped if the source retrieval is missing or below threshold. This workspace has not tested live credentials or provider connectivity.

## 14. Offline and online modes

- **Offline:** returns retrieved KCC source answers only. Requires processed records, AI dependencies, cached model, and a compatible FAISS index. If unavailable, returns an explicit fallback.
- **Online:** uses retrieved records as context for Granite. It does not generate an answer when no sufficiently relevant records are found. If Watsonx is unconfigured or fails, the response contains a clear status/error and uses the offline answer where available.
- **Automatic:** uses the online answer when possible and falls back to offline retrieval otherwise.

The UI starts in automatic mode. The API request schema defaults to `online` when a client omits `response_mode`.

## 15. Voice functionality

The assistant provides editable speech-to-text and user-triggered speech playback where the browser supports Web Speech APIs. Voice locales are `en-US`, `hi-IN`, `te-IN`, `ta-IN`, `kn-IN`, and `mr-IN`. The API response language is currently only English (`en`), Hindi (`hi`), and Kannada (`kn`); speech locale and response language are separate.

Voice availability depends on the browser, installed voices, device, permissions, and (for some recognition implementations) the browser's speech service. Use HTTPS or localhost for microphone access. Typing remains available. The last recorded browser check used simulated recognition events and speech-control stubs; it did not test a physical microphone or audible output.

## 16. API documentation

Start the backend and visit:

- Swagger UI: `http://127.0.0.1:8000/docs`
- OpenAPI JSON: `http://127.0.0.1:8000/openapi.json`
- Endpoint and schema summary: [`docs/API.md`](docs/API.md)

## 17. Testing results

Latest recorded backend regression: `python -m compileall -q backend` passed; `python -m pytest backend\tests -q` reported **13 passed**, with one Starlette/httpx deprecation warning. Browser regression covered all ten sections at four viewport widths (40 combinations) and found no horizontal overflow after the Phase 6 fix.

Phase 7 setup verification used a temporary Python 3.12 environment and the root requirements file. The first run exposed a missing NumPy dependency for a retrieval unit test; NumPy was added to the backend base requirements (included by the root requirements), and the suite then passed. A local launch smoke test returned HTTP 200 for the frontend, API health, and Swagger; configured CORS worked, and automatic chat returned the expected `dataset_missing` fallback.

The current local smoke check returned HTTP 200 for the frontend and API health. The API reported that processed data is available but retrieval is not ready; chat returned an explicit `retrieval_unavailable` fallback. A raw CSV and processed records in a local working copy are not included in this repository. Rebuild and validate a matching FAISS index before relying on retrieval. Watsonx credentials and live Granite connectivity have not been tested. Voice input/output was tested through simulated browser events; physical microphone use and audible playback were not verified.

- Full Phase 5 test evidence: [`TEST_REPORT.md`](TEST_REPORT.md)
- Fixes and Phase 6 regressions: [`PHASE6_BUG_REPORT.md`](PHASE6_BUG_REPORT.md)

## 18. Limitations

- No original `raw_kcc.csv`, cleaned records, embeddings, or FAISS index is bundled.
- Real retrieval relevance and agricultural answer quality have not been measured.
- IBM Watsonx credentials and live Granite behavior have not been tested.
- Browser voice availability is device-dependent; response translation is limited to three API languages.
- SQLite is configured for local/single-instance use. The current API has no user authentication or rate limiting; do not expose it publicly without adding appropriate access controls.
- No deployment has been performed or tested. Hosting capacity cannot be selected until real dataset/index sizes, model load, memory, and concurrency are measured.

## 19. Future enhancements

- Evaluate retrieval and fallback thresholds using authorized, representative KCC data.
- Add authenticated users, rate limits, retention controls, and production-grade database migrations.
- Measure index build/runtime memory and API concurrency on the target hosting environment.
- Add deployment automation and health/observability checks after a platform is selected.
- Expand response-language support only with verified translations and tested user flows.

## 20. Screenshots

No screenshots are included yet. Add reviewed application screenshots under `docs/screenshots/` and link them here. Do not include credentials, private data, or unverified agricultural recommendations in screenshots.

## 21. Author

**Syed Abdul Ismail**
GitHub: [@syedismail2615](https://github.com/syedismail2615)

## 22. Conclusion

The source code, local API, SQLite persistence, user interface, retrieval pipeline, optional Granite integration, and browser voice controls are organized for local demonstration and further evaluation. The verified implementation handles missing prerequisites explicitly. A real-data/online AI demonstration and production deployment require the missing dataset, AI artifacts/dependencies, Watsonx configuration, and deployment validation.

## 23. Run locally

Start the backend in one terminal:

```powershell
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

Start the static frontend in a second terminal:

```powershell
python -m http.server 8765 --bind 127.0.0.1 --directory frontend
```

Open `http://127.0.0.1:8765`. For public hosting, change the frontend API URL in `frontend/js/config.js` and configure the exact matching `FRONTEND_ORIGINS` on the backend.

Run checks from the root:

```powershell
python -m compileall -q backend
python -m pytest backend\tests -q
```
