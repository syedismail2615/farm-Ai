# Final Verification Report

**Verification date:** 2026-12-27  
**Overall status:** Core application tests pass; real-data retrieval, Granite, and hardware voice tests are blocked by missing prerequisites. No deployment was attempted.

## 1. Dataset configuration

The effective configuration in `backend/config.py` resolves the original dataset to:

```text
backend/data/raw/raw_kcc.csv
```

`RAW_KCC_CSV` can override this path. The input must be a CSV with a header row. The processor reads UTF-8/UTF-8-BOM CSV, infers question headers such as `question`, `query`, `querytext`, or `kccquery`, and answer headers such as `answer`, `response`, or `kccans`. Other exact column names can be supplied with `--question-column` and `--answer-column`.

The configured outputs are:

| Artifact | Effective path | Present |
|---|---|---:|
| Clean CSV | `backend/data/processed/clean_kcc.csv` | No |
| QA JSON | `backend/data/processed/kcc_qa_pairs.json` | No |
| Embeddings | `backend/data/processed/kcc_embeddings.pkl` | No |
| FAISS index | `backend/data/processed/faiss_index.bin` | No |
| Metadata | `backend/data/processed/meta.pkl` | No |
| Embedding model cache | `backend/data/models/` | No |

The original CSV was **not found** at the configured path. No alternate dataset was used.

## 2. Processing and retrieval results

Ran `python -m backend.utils.process_dataset` from the project virtual environment. It exited with code **1** and reported that the configured `raw_kcc.csv` was not found. No records or processed outputs were generated.

Ran `python -m backend.utils.evaluate_queries`. It reported `dataset_available=false`, `dataset_record_count=0`, and `evaluated=false` for every query, then exited with code **2**. This is a blocked evaluation, not a retrieval failure or a passing relevance test.

| Real query | Result |
|---|---|
| How to control aphids in mustard? | Not evaluated: no dataset |
| What is the treatment for leaf spot in tomato? | Not evaluated: no dataset |
| Suggest pesticide for whitefly in cotton. | Not evaluated: no dataset |
| How to prevent fruit borer in brinjal? | Not evaluated: no dataset |
| What fertilizer is recommended during flowering in maize? | Not evaluated: no dataset |
| How to protect paddy from blast disease? | Not evaluated: no dataset |
| What is the solution for jassids in cotton? | Not evaluated: no dataset |
| How to apply for PM Kisan Samman Nidhi scheme? | Not evaluated: no dataset |
| What is the dosage of neem oil for aphids? | Not evaluated: no dataset |
| How to treat blight in potato crops? | Not evaluated: no dataset |

No Sentence Transformer embeddings were generated or loaded, and no FAISS index was built or loaded. In the project `.venv`, `sentence-transformers`, `faiss-cpu`, and `ibm-watsonx-ai` distributions are not installed. The model cache and all configured index artifacts are also absent. No mock or synthetic records were substituted.

**Interpreter note:** The system Python outside `.venv` has a `sentence-transformers` distribution, but importing it failed with a NumPy/pandas binary ABI error (and emitted a SciPy/NumPy compatibility warning). It was not used for retrieval. Use the project virtual environment and install the optional AI requirements only after the real dataset is available.

## 3. Watsonx configuration and online generation

Configuration was inspected without printing credential values. The active `backend/.env` file is absent. Effective settings report:

- Watsonx API key present: **No**
- Watsonx project ID present: **No**
- Watsonx service URL present: **No**
- `ibm-watsonx-ai` installed in project `.venv`: **No**
- Configured model default: `ibm/granite-3-8b-instruct`

No IBM request was made. A real Granite response is blocked by missing configuration, SDK, and source records to ground the prompt.

## 4. Offline/online fallback verification

The full pytest suite exercises:

- A chat request using the API's default online mode when the dataset is missing (`dataset_missing`, offline fallback present, online answer absent).
- Offline response formatting with a test fixture record and no-relevant-record fallback.
- Automatic mode falling back to the offline answer when Watsonx is unconfigured (`auto_offline_no_watsonx`).
- Retrieval-unavailable behavior while preserving the indication that a dataset exists.

These are fixture/mock tests, not real-corpus retrieval or a live provider test. The suite passed; see [FINAL_TEST_RESULTS.md](FINAL_TEST_RESULTS.md) for the run details.

## 5. Regression tests and database safety

Using the existing project `.venv` (Python 3.12.0):

```text
compileall: passed
pytest: 13 passed, 1 Starlette/httpx deprecation warning
```

The API tests create an in-memory SQLite database (`sqlite://` with `StaticPool`). The dataset processor and query evaluator do not open or write the application database. The existing `backend/data/kcc.db` was not used by these checks.

The previously recorded Phase 7 local smoke test returned HTTP 200 for the static frontend, API health, and Swagger, and verified the configured CORS origin. That smoke test used a disposable SQLite database; it was not repeated during this data-readiness check.

## 6. Voice: manual browser verification required

Actual microphone capture and audible speech playback were **not tested** in this verification. The prior browser tests used simulated recognition/speech events only. Browser, OS, permission, network, and installed voice support vary.

To test manually:

1. Start the backend and frontend using the commands in [README.md](README.md). Open `http://127.0.0.1:8765` (or use an HTTPS deployment); microphone APIs generally require HTTPS or localhost.
2. Open **AI Farmer Assistant**. Confirm the response-language selector and **VOICE** locale selector are separate. Choose a locale available in the browser/device.
3. Select **Speak**, grant microphone permission when prompted, and speak a short test question. Confirm the listening status appears and the recognized text is editable in the chat box before sending.
4. Submit the transcript. With the current missing dataset, expect the explicit missing-data fallback; this does not test agricultural answer quality.
5. On the answer, select **Listen** and confirm audio is heard. Test **Pause**, **Resume**, and **Stop**. Change **AVAILABLE VOICE** and **SPEECH RATE** and retry.
6. Repeat with any installed Hindi/Telugu/Tamil/Kannada/Marathi voices. Do not assume those voices or speech recognition locales exist on the device.
7. Test permission denial and unsupported-browser behavior; confirm the UI reports the issue and typed input still works. Record browser/version, OS, selected locale/voice, and observed permission/audio results.

## 7. Remaining blockers

- Obtain the authorized original KCC CSV at the configured path.
- Process it and inspect row counts, skipped missing rows/duplicates, headers, and metadata.
- Install the optional AI requirements in an isolated project environment, load/download the configured Sentence Transformer model, then build and verify the FAISS artifacts.
- Re-run the ten-query evaluator and manually judge source relevance before treating any answer as valid.
- Configure Watsonx secrets through a protected backend environment, verify project/region/model access, and perform a live response test.
- Complete physical microphone and audible speech tests in supported browsers.
- Do not select or claim deployment readiness until real artifact sizes, cold start, memory, persistence, and representative load are measured on the target host.

**Conclusion:** The documented local application and fallback/test paths are verified. Real-data AI behavior and hardware voice behavior remain blocked or require manual testing; deployment remains unverified.
