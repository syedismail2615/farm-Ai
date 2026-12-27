# KCC Dataset Integration Report

**Date:** 2026-12-27  
**Status:** **Blocked at dataset availability.** No dataset was downloaded, generated, or substituted. Preprocessing, embeddings, index construction, and real-query retrieval were not run because the configured source file is absent.

## 1. Expected dataset and configured paths

The effective setting in `backend/config.py` points to:

```text
backend/data/raw/raw_kcc.csv
```

The file was checked in the project environment and is not present. The current default outputs are:

| Artifact | Path | Present |
|---|---|---:|
| Clean CSV | `backend/data/processed/clean_kcc.csv` | No |
| Question/answer JSON | `backend/data/processed/kcc_qa_pairs.json` | No |
| Embeddings | `backend/data/processed/kcc_embeddings.pkl` | No |
| FAISS index | `backend/data/processed/faiss_index.bin` | No |
| Index metadata | `backend/data/processed/meta.pkl` | No |
| Sentence Transformer cache | `backend/data/models/` | No |

`RAW_KCC_CSV`, `KCC_QA_JSON`, `KCC_EMBEDDINGS_PATH`, `FAISS_INDEX_PATH`, and `KCC_METADATA_PATH` can override the defaults. No path overrides were needed for this check.

## 2. Required CSV format and columns

The existing processor uses Python's comma-delimited `csv.DictReader` and reads with `encoding="utf-8-sig"` (UTF-8 with or without a BOM). It requires a header row and two logical columns:

- **Question**, recognized after lowercasing and removing punctuation/spaces as one of: `question`, `questiontext`, `questionen`, `query`, `querytext`, `farmerquery`, `farmerquestion`, `kccquery`.
- **Answer**, recognized the same way as one of: `answer`, `answertext`, `answeren`, `response`, `responseen`, `kccanswer`, `kccans`, `kccresponse`.

For example, `Question Text` normalizes to `questiontext`, and `KCC Answer` normalizes to `kccanswer`. If the dataset uses different headers, pass their exact header names with `--question-column` and `--answer-column`.

The processor rejects empty or duplicate normalized headers and rows containing more fields than the header. It skips records with an empty question or answer and de-duplicates case-insensitive question/answer pairs. Other columns are retained as record metadata. It does not create missing records.

Output encoding is UTF-8 with BOM for `clean_kcc.csv` and UTF-8 JSON for `kcc_qa_pairs.json`. **The current processor opens those outputs in write mode; a later reprocessing run can replace existing outputs.** Back up any artifacts before rebuilding if they exist.

## 3. Legitimate dataset sources

Use an original export supplied by the Kisan Call Centre/data custodian, or a dataset explicitly published for reuse by an official government source:

1. Search the [Government of India Open Government Data platform](https://www.data.gov.in/) catalog for “Kisan Call Centre”, “KCC query”, or similar terms. Confirm the publisher, source, coverage/date, download/API format, and the dataset's displayed reuse/license terms before using it.
2. If no suitable public KCC export is listed, contact the [Department of Agriculture & Farmers Welfare](https://agriwelfare.gov.in/) or the relevant KCC/data custodian through its official channels and request an authorized export and permission to process it.
3. Keep the source URL/letter, publisher, retrieval date, and license/permission with the dataset. Do not use unofficial mirrors, scraped copies, or farmer records whose reuse rights are unclear. Remove personal identifiers only in accordance with the data provider's terms.

The government catalog pages could not be inspected by the automated page fetcher during this run (HTTP 403); therefore this report does **not** claim that a current downloadable KCC CSV is listed there. Verify the current catalog entry or obtain an authorized export directly.

## 4. Checks performed and actual results

| Check | Actual result |
|---|---|
| Resolve configured raw-data path | `backend/data/raw/raw_kcc.csv` |
| Check original CSV | Not found |
| Check clean CSV and QA JSON | Both absent |
| Check embeddings, FAISS index, metadata, model cache | All absent |
| Check optional packages in project `.venv` | `sentence-transformers`, `faiss-cpu`, and `ibm-watsonx-ai` are not installed |
| Process records | Not run: source file unavailable |
| Generate/load embeddings | Not run: source records, model cache, and optional packages unavailable |
| Build/load FAISS | Not run: no QA JSON, model, or optional FAISS package |
| Evaluate ten agricultural questions | Not possible against real records; no similarity scores or answers are available |
| Connect actual results to chat | Existing code path is present (`POST /api/chat` calls the retrieval-backed chat service), but real-source behavior is unverified |

No retrieved questions, answers, or similarity scores are reported because none were produced from a real corpus.

The evaluator checked these ten queries but marked each `evaluated=false` because there are zero source records:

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

## 5. Existing chatbot/retrieval path

The existing API route calls `create_chat_response`, which calls `search` in `backend/services/retrieval.py`. Once valid processed records and a matching local FAISS artifact set exist, this path returns source questions, source answers, similarity values, and filtered metadata to the existing chat response. Offline mode uses the retrieved KCC answer text. Online/automatic modes can use the same retrieved matches as Granite context when Watsonx is configured.

That connection was not exercised with real KCC records in this run. No live application API chat was submitted; automated API tests used an in-memory database. Dataset processing and the query evaluator do not use SQLite. The existing SQLite database was not modified.

## 6. Next steps after you provide the dataset

Place the authorized original CSV at:

```text
backend/data/raw/raw_kcc.csv
```

If it uses nonstandard question/answer headers, note their exact names. Then, from the project root in the project virtual environment:

```powershell
python -m pip install -r backend\requirements-ai.txt
python -m backend.utils.process_dataset
python -m backend.utils.build_index
python -m backend.utils.evaluate_queries
python -m pytest backend\tests -q
```

The AI dependency install/model download may require internet access. The builder uses `sentence-transformers/all-MiniLM-L6-v2`; it saves/reuses embeddings and writes the FAISS index and metadata under `backend/data/processed/`. Do not force a rebuild unless intended; preserve a copy of any existing outputs first.

After building, validate:

- processor row counts, selected columns, missing-row skips, duplicate skips, and retained metadata;
- embeddings/index/metadata existence, record counts, vector dimensions, model and dataset fingerprint;
- at least ten real query/source pairs and their similarity scores, with manual relevance review;
- offline mode after the model and index are cached, with network disabled;
- the existing `/api/chat` response and history path; use a temporary database if exercising persistence.

The current source evaluator reports `evaluated=false` rather than inventing results when the corpus is absent. Re-run it only after the real corpus and index are present.

## 7. Regression status

After the report was prepared, backend compilation passed and the complete automated suite reported **13 passed** with one Starlette/httpx deprecation warning. These automated tests cover API contracts and fixture-based retrieval/fallback behavior; they do not substitute for real KCC retrieval validation.
