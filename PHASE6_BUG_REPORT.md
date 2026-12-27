# Phase 6 — Debugging and Fix Report

## Summary

All actionable issues identified in the Phase 5 report were fixed and retested. The frontend, API metadata, and README now agree with the current project architecture. The API continues to avoid fabricated agricultural answers when the KCC dataset or retrieval index is unavailable.

The real-data FAISS and IBM Granite paths remain **blocked**, not fixed or marked as passed: this workspace has no `raw_kcc.csv`, processed KCC records/index, optional AI packages, or Watsonx credentials. No substitute records or mock AI answers were added.

## Issue log

| Original issue | Root cause | Changes made | Files modified | Tests performed | Final status |
|---|---|---|---|---|---|
| Horizontal overflow at a 320 px mobile viewport | `html` and `body` had `min-width: 320px`; the browser's 15 px scrollbar reduced the usable client width to 305 px, forcing horizontal scrolling | Removed the minimum-width constraints so the responsive layout can shrink to the available viewport | `frontend/css/styles.css` | Browser-checked all ten sections at nominal widths 320, 375, 768, and 1280 px (40 section/viewport combinations). No horizontal overflow | **FIXED** |
| OpenAPI description incorrectly said the service did not use an AI model | FastAPI metadata had not been updated after optional IBM Watsonx Granite integration was added | Documented offline retrieval and optional, configured Granite generation accurately; added a regression assertion to the OpenAPI test | `backend/main.py`, `backend/tests/test_api.py` | Complete pytest suite; live `/openapi.json` description check | **FIXED** |
| About page contradicted the implemented optional AI integration and still displayed “PHASE 1 · FRONTEND” | Static copy was not updated as later phases were completed | Replaced the phase label with “PROJECT DEMO” and clarified that retrieval/Granite require source data, an index, and backend configuration | `frontend/index.html` | Browser-checked the About copy at 320 px and confirmed no overflow | **FIXED** |
| Duplicate pytest command in the backend README | The same test command appeared twice at the end of the test section | Removed the duplicate | `backend/README.md` | Confirmed exactly one pytest command remains | **FIXED** |
| Real KCC retrieval and ten-query answer quality could not be evaluated | Original and processed datasets and FAISS artifacts are absent; FAISS and Sentence Transformers are not installed | No code/data substitution made; retained the explicit missing-source fallback | None beyond the corrections above | Ran the dataset processor and ten-query evaluator; evaluator marked each query `evaluated=false`. Tested the live offline fallback | **BLOCKED — requires authorized KCC data, AI dependencies, and generated index** |
| Real online Granite response could not be verified | Watsonx SDK and credentials/configuration are absent | No credentials or fake responses added; online requests without source records return a clear skipped-generation fallback | None beyond the corrections above | Live `response_mode=online` request returned HTTP 200 with `online_answer=null`, `fallback_status=dataset_missing`, and an explicit “generation was skipped” error | **BLOCKED — requires valid Watsonx configuration and relevant indexed records** |

## Regression results

- `python -m compileall -q backend`: **passed**.
- `python -m pytest backend\tests -q`: **13 passed**, with one existing Starlette/httpx deprecation warning.
- Browser navigation: all ten sections rendered at four viewport widths (40 combinations); the mobile menu opened and closed correctly.
- Chat integration: typed offline query reached the API and rendered the explicit `dataset_missing` fallback. Online mode did not fabricate an answer when retrieval sources were unavailable.
- Live API: `/api/health` returned `status=ok` and `database=ok`; OpenAPI description reflects optional Granite support.
- CSS verification: no `min-width: 320px` declaration remains; no horizontal overflow was observed at nominal widths 320, 375, 768, and 1280 px.
- README verification: the pytest command appears once.
- Existing project SQLite data was not used or modified; API regression checks used a temporary database.

## Remaining limitations

These are environment prerequisites rather than verified code defects:

1. Provide the authorized original KCC CSV and run the preprocessing pipeline before evaluating real retrieval, answer relevance, or the ten specified agriculture queries.
2. Install the optional AI requirements and build the embedding/FAISS artifacts before testing real index loading, retrieval latency, or large-dataset memory use.
3. Configure Watsonx credentials and project/region settings before testing live Granite authentication, generation, or provider timeouts.
4. Physical microphone permission and audible speech playback remain device/browser-specific; the prior Phase 5 report records the simulated voice checks and their limits.
