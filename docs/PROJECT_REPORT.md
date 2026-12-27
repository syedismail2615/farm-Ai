# Academic Project Report

## Abstract

Kisan Call Centre Query Assistant (KisanSaathi) is a responsive web prototype for agricultural question answering. Its implemented design combines a plain HTML/CSS/JavaScript interface, a FastAPI service, SQLite conversation/feedback persistence, and an optional retrieval-augmented generation pipeline based on KCC records, Sentence Transformers, FAISS, and IBM Watsonx Granite. Browser speech input and output are optional and depend on browser capabilities. Current verification covers the application structure, API fallbacks, fixture-based dataset/retrieval tests, browser navigation/responsiveness, and SQLite behavior. The original KCC dataset, generated FAISS artifacts, and Watsonx credentials are not present, so real corpus relevance and live Granite performance have not been established.

## Introduction

Agricultural questions often require crop- and context-specific information. A useful digital assistant should help users express a question, surface relevant source information, and communicate uncertainty rather than provide unsupported recommendations. This project implements a local prototype and a path to KCC-grounded retrieval with optional language-model explanation.

## Problem statement

The project needs a straightforward farmer-facing interface and backend that can retain conversations and retrieve relevant KCC question/answer records. The application must handle missing data, unsupported browser features, invalid requests, and unavailable online services transparently. The quality of real answers depends on an authorized and representative source dataset.

## Objectives

- Build an accessible, responsive agricultural helpdesk interface.
- Process original KCC records without inventing missing data.
- Retrieve relevant records with a configurable similarity threshold.
- Make offline retrieval independent of the Watsonx service after local model/index files are available.
- Add optional Granite responses grounded in retrieved records.
- Store chats and feedback locally and validate API inputs.
- Support optional voice interaction while preserving typing as a fallback.

## Existing system

The application is a local prototype, not a deployed service. Its existing UI includes sample demonstration content, a FastAPI API, SQLite persistence, test fixtures, retrieval services, and Watsonx integration code. No source KCC export or generated AI artifacts are bundled. The API currently has no authentication or rate limiting.

## Proposed system

The intended RAG workflow is:

1. Preprocess an authorized KCC CSV and preserve available metadata.
2. Encode question/answer records with `all-MiniLM-L6-v2`.
3. Normalize vectors and build a local FAISS inner-product index.
4. Encode an agricultural query, retrieve top-K records, and filter by threshold/scope.
5. Return retrieved records in offline mode, optionally ask Granite to explain using those records, and fall back safely when required services are unavailable.

## System architecture

```text
Farmer → frontend → FastAPI → dataset validation/scope check
                              → query embedding → FAISS top-K retrieval
                                 ├─ offline source answer
                                 └─ optional Watsonx Granite answer
                              → SQLite conversation persistence

Browser speech recognition → editable text input → same chat API
User-triggered speech synthesis ← displayed answer
```

## Modules description

- **Dashboard and navigation:** entry point and links to assistant and informational modules.
- **Assistant:** language/mode selectors, messages, suggested questions, copy and voice controls, loading/error states.
- **Agricultural modules:** sample disease, pest, fertilizer, and scheme information clearly labeled as demonstration data.
- **Question search:** filters demonstration questions or available backend FAQ records.
- **History and feedback:** conversation retrieval/deletion and validated feedback persistence.
- **Dataset processor:** cleans text, rejects invalid CSV shape, skips missing question/answer pairs, removes duplicate pairs, exports CSV/JSON, and preserves metadata.
- **Retrieval:** caches encoder/index artifacts, validates dataset/model fingerprints and vector dimensions, filters scope/threshold, and suppresses sensitive metadata fields.
- **Watsonx service:** checks configuration, builds a safety-oriented prompt, and returns a clear failure when the SDK/service is unavailable.
- **Voice controls:** browser feature detection, transcript editing, manual language selection, and explicit user-initiated playback.

## Technologies used

HTML, CSS, vanilla JavaScript, Web Speech API, Python 3.10+, FastAPI, Uvicorn, Pydantic, SQLAlchemy, SQLite, pytest, NumPy, Sentence Transformers, FAISS CPU, and optional IBM Watsonx AI SDK.

## Implementation

The backend is under `backend/`; the static UI is under `frontend/`. API schemas are in `backend/schemas/`, route handlers in `backend/routes/`, data/model logic in `backend/services/`, and CLI utilities in `backend/utils/`. Runtime local data and AI artifacts are configured under `backend/data/`. See the root README and `docs/API.md` for exact commands and request formats.

## Results

- Phase 6 browser verification exercised all ten sections at 320, 375, 768, and 1280 px; no horizontal overflow was observed after the responsive fix.
- Backend compilation succeeded and 13 automated tests passed, with one Starlette/httpx deprecation warning.
- Live local health reported database availability. Typed chat and online-mode fallback returned explicit missing-dataset behavior without fabricated agricultural advice.
- Phase 7 tested the root install in a temporary Python 3.12 environment. The first clean test run exposed NumPy missing from the backend base requirements; after adding it there (and thereby including it through the root requirements), all 13 tests passed. A local launch smoke check returned HTTP 200 for the frontend, API health, and Swagger, allowed the configured CORS origin, and returned `dataset_missing` for automatic chat using a disposable SQLite database.
- Fixture-based tests exercised CSV cleaning, metadata retention, duplicate/missing handling, retrieval threshold, sensitive metadata filtering, and scope checks.
- Real KCC relevance, answer accuracy, embedding/index performance, and live Granite behavior are **not measured**.
- The earlier Phase 5 report contains the detailed test-case table and actual local timing observations. Those timing observations are not production benchmarks.

## Testing

```powershell
python -m compileall -q backend
python -m pytest backend\tests -q
```

For evidence and blocked test cases, see [`../TEST_REPORT.md`](../TEST_REPORT.md) and [`../PHASE6_BUG_REPORT.md`](../PHASE6_BUG_REPORT.md).

## Limitations

- Original KCC data and AI artifacts are absent; the ten requested real agricultural queries have not been evaluated.
- Optional FAISS/Sentence Transformers/Watsonx packages and credentials are not installed/configured in the verified environment.
- No live IBM service integration, deployed instance, model/index capacity test, or actual microphone/audio test has been performed.
- API language codes are limited to English, Hindi, and Kannada. Browser speech locale/voice support varies.
- There is no authentication or rate limiting; the prototype should not be publicly exposed as-is.

## Future scope

- Evaluate retrieval precision/coverage with authorized KCC records and domain review.
- Validate the real model/index and Watsonx output under the intended region and account.
- Add authentication, rate limiting, feedback retention policy, and production database support.
- Measure cold start, peak memory, retrieval latency, and concurrency on the target deployment platform.
- Conduct accessibility, multilingual, security, and real-device voice testing.

## Conclusion

The project provides an implemented local full-stack prototype and a testable architecture for KCC-grounded retrieval. Its safe fallbacks and documented constraints are verified; real agricultural answer quality and deployment readiness remain contingent on obtaining the source corpus, building artifacts, configuring Watsonx, and testing on target hardware/hosting.
