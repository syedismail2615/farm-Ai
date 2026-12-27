# Final Test Results

**Date:** 2026-12-27  
**Test interpreter:** project `.venv`, Python 3.12.0  
**Database protection:** tests use an in-memory SQLite database; existing `backend/data/kcc.db` was not used.

## Verification table

| ID | Area | Scenario | Actual result | Status |
|---|---|---|---|---|
| CFG-01 | Configuration | Resolve raw KCC path and outputs | `backend/data/raw/raw_kcc.csv`; outputs resolve under `backend/data/processed/`; model cache under `backend/data/models/` | PASS |
| DATA-01 | Dataset | Check configured original CSV | File absent at configured path; no alternate corpus used | BLOCKED |
| DATA-02 | Preprocessing | Run dataset processor | Exit 1: `Dataset not found`; no processed records generated | BLOCKED |
| EMB-01 | Embeddings | Check/load `all-MiniLM-L6-v2` | Model cache absent; Sentence Transformers not installed in project `.venv`; no embeddings generated | BLOCKED |
| FAISS-01 | Vector index | Check/build/load index | `faiss-cpu` absent; index and metadata files absent; no index built | BLOCKED |
| RET-01 | Semantic retrieval | Evaluate the ten agricultural queries listed below | Evaluator: zero records, `evaluated=false`; all ten queries unevaluated | BLOCKED |
| WAT-01 | Watsonx | Inspect active configuration without revealing values | Active `backend/.env` absent; API key, project ID, and URL unset; Watsonx SDK absent | BLOCKED |
| WAT-02 | Granite | Generate live online answer | No provider request made; credentials, SDK, and retrieved source records unavailable | BLOCKED |
| FB-01 | Online-request fallback | Chat request using the API's default online mode with no dataset | Automated test verifies explicit `dataset_missing`, offline fallback populated, online answer absent | PASS (fallback path only) |
| FB-02 | Offline retrieval format | Fixture source record and no-match behavior | Automated test verifies source text formatting and no-relevant-record fallback | PASS (fixture only) |
| FB-03 | Automatic fallback | Watsonx unconfigured | Automated test verifies offline answer and `auto_offline_no_watsonx` status | PASS (mocked configuration) |
| TEST-01 | Regression | Compile backend and run complete pytest suite | Compilation passed; **13 passed**, 1 deprecation warning | PASS |
| DB-01 | Data safety | Avoid overwriting application database | Tests use in-memory SQLite; processor/evaluator do not write application DB; existing DB was not used | PASS |
| SMK-01 | Frontend/API smoke | Previously verified Phase 7 frontend, health, Swagger, and CORS checks | All returned HTTP 200 with the configured origin; disposable database used | PASS (previous phase; not repeated here) |
| VOICE-01 | Speech recognition | Real microphone capture and permission | Not exercised with a physical microphone | MANUAL |
| VOICE-02 | Speech output | Audible playback, pause/resume/stop | Not exercised audibly in this verification | MANUAL |
| DEP-01 | Deployment | Test a deployed host and persistence | No host selected or deployed; model/index capacity not measured | NOT RUN |

## Ten-query evaluation

The evaluator checked whether a corpus existed before retrieval. Since the dataset record count was zero, none of these questions received a similarity score, source match, or answer evaluation:

1. How to control aphids in mustard?
2. What is the treatment for leaf spot in tomato?
3. Suggest pesticide for whitefly in cotton.
4. How to prevent fruit borer in brinjal?
5. What fertilizer is recommended during flowering in maize?
6. How to protect paddy from blast disease?
7. What is the solution for jassids in cotton?
8. How to apply for PM Kisan Samman Nidhi scheme?
9. What is the dosage of neem oil for aphids?
10. How to treat blight in potato crops?

Evaluator output: `dataset_available=false`, `dataset_record_count=0`, `evaluated=false`; process exit code **2** indicates the evaluation was blocked by missing source data. It is not a pass/fail measure of retrieval relevance.

## Commands and observations

```powershell
.\.venv\Scripts\python.exe -m compileall -q backend
.\.venv\Scripts\python.exe -m pytest backend\tests -q
.\.venv\Scripts\python.exe -m backend.utils.process_dataset
.\.venv\Scripts\python.exe -m backend.utils.evaluate_queries
```

Observed pytest result:

```text
13 passed, 1 warning
```

The warning is Starlette's deprecation notice for its current `httpx` TestClient integration. The processor exited **1** with the explicit missing-file message. The evaluator exited **2** after returning `evaluated=false` for all ten queries.

The system Python outside the project `.venv` also had a Sentence Transformers import failure caused by a NumPy/pandas binary compatibility issue. It was not used for application tests or retrieval. The project `.venv` does not contain the optional Sentence Transformers, FAISS CPU, or Watsonx packages.

## Browser voice test instructions

Real-device checks remain manual:

1. Serve the site from localhost or HTTPS; allow microphone access in both browser and OS settings.
2. In **AI Farmer Assistant**, select a **VOICE** language, press **Speak**, and say a short query. Check the listening status, transcript, and ability to edit before submission.
3. Submit the text; expect the missing-dataset fallback until real KCC data and index artifacts are installed.
4. On an answer, press **Listen** and verify actual audio. Test **Pause**, **Resume**, and **Stop**; change available voice and speech rate.
5. Repeat only for voices/locales available on that device. Test denied permission and an unsupported browser and confirm typing remains available.
6. Record browser/version, operating system, permission result, locale, available voice, and whether audio was audible. Do not mark unsupported or untested locales as passed.

See [FINAL_VERIFICATION_REPORT.md](FINAL_VERIFICATION_REPORT.md) for the detailed configuration, fallback coverage, database-safety notes, and prerequisite checklist.
