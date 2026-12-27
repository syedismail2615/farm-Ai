# Deployment preparation guide

## Deployment status

**Not deployed. No hosting platform is selected or validated.** The original dataset, processed/index artifacts, Watsonx credentials, model storage measurements, and production load measurements are unavailable. Selecting a plan based on guessed sizes or memory would be misleading.

## Hosting architecture

A deployment can use a static frontend host and a Python 3.10+ backend service on separate origins. The backend needs persistent storage for the SQLite database, processed KCC files, embeddings, FAISS index, metadata, and model cache. Choose the storage and compute plan only after measuring the real files and model/index loading on the candidate service.

## Compatibility checklist before selecting a platform

1. Use the authorized dataset and record the byte size of:
   - `clean_kcc.csv` and `kcc_qa_pairs.json`
   - `kcc_embeddings.pkl`, `faiss_index.bin`, and `meta.pkl`
   - the cached `all-MiniLM-L6-v2` model directory
2. Build and load the index on a candidate-equivalent environment. Measure peak RAM, cold-start time, embedding throughput, retrieval latency, and concurrent request behavior. No such measurements are available yet.
3. Confirm the platform supports Python 3.10+, CPU FAISS wheels for its OS/architecture, PyTorch/Sentence Transformers, outbound model download during initial build (or pre-provisioned cache), and a persistent disk.
4. Use one backend instance initially. Multiple worker processes may each load their own embedding model/index into memory; load-test before scaling.
5. SQLite is suitable for the current local/single-instance setup only when its file is on persistent storage and there is one writer process. For multi-instance production, plan and test a migration to a managed database; that migration is not implemented.
6. Verify the configured IBM Watsonx project, model access, region-specific URL, outbound connectivity, and provider limits in the target environment.

Example PowerShell file-size inventory after building artifacts:

```powershell
Get-ChildItem backend\data\processed,backend\data\models -File -Recurse -ErrorAction SilentlyContinue |
  Measure-Object -Property Length -Sum
```

Do not report the application as compatible with a platform until this checklist is measured there.

## Frontend hosting

The frontend is static HTML/CSS/JavaScript. Before publishing, update `frontend/js/config.js`:

```js
window.KISAN_API_BASE_URL = "https://your-api.example";
```

This is a public API URL, not a secret. Serve the frontend over HTTPS. The current frontend uses a fixed API base URL; the host must serve the updated file.

## Backend hosting

1. Install `requirements.txt`; install `backend/requirements-ai.txt` for retrieval/Granite support.
2. Configure secrets as platform environment variables or a secret manager. Never upload `backend/.env`.
3. Set `FRONTEND_ORIGINS` to the exact HTTPS frontend origin(s), without wildcard origins.
4. Set `DATABASE_URL` to a database backed by persistent storage. Back up it according to the chosen service's documented procedures.
5. Mount or provision the processed CSV/JSON, embedding/index/metadata files, and model cache at the configured paths. These files must all correspond to the same dataset/model fingerprint.
6. Configure Watsonx credentials, project ID, model ID, and correct service-region URL only on the backend.
7. Start with one worker; conduct load, restart, backup/restore, and health-check testing before considering scaling.

## HTTPS, microphone permissions, and security

- Microphone access generally requires HTTPS or localhost. Recognition and available voices remain browser-dependent.
- Restrict API origins, but do not treat CORS as authentication.
- The current API has no user authentication or rate limiting. Add those controls before making it publicly accessible.
- Protect persistent storage: SQLite contains chat history and feedback. Avoid collecting personal/sensitive content, restrict filesystem access, and define retention/backup policies.
- Never place credentials in frontend assets, source control, logs, or academic screenshots.

## Local launch commands

From the project root, after configuration and optional dataset/index preparation:

```powershell
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

The frontend should be hosted separately. For local demonstration, use the commands in the root `README.md`. Do not use `--reload` in production.

## Deployment verification gate

Deployment is complete only after testing the actual deployed URLs: HTTPS frontend, CORS, health, persistent database across restart, offline retrieval with real data, online Granite with valid credentials, browser microphone permissions, and capacity under representative load. None of these deployed checks has been performed.
