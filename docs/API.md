# API reference

The running FastAPI service exposes interactive Swagger at `/docs` and an OpenAPI document at `/openapi.json`. Run commands from the project root:

```powershell
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Base URL for local development: `http://127.0.0.1:8000`.

## Endpoints

| Method | Path | Success response | Notes |
|---|---|---|---|
| GET | `/api/health` | `HealthResponse` | Reports database, dataset, retrieval, and Watsonx configuration status |
| POST | `/api/chat` | `ChatResponse` | Modes: `offline`, `online`, `auto` |
| GET | `/api/history?limit=50&offset=0` | `HistoryListResponse` | `limit` 1–100; offset ≥ 0 |
| GET | `/api/history/{conversation_id}` | `ConversationResponse` | 404 if absent |
| DELETE | `/api/history/{conversation_id}` | 204 | Deletes one conversation and its messages |
| POST | `/api/feedback` | `FeedbackResponse` | 201 on success |
| GET | `/api/languages` | `LanguagesResponse` | `en`, `hi`, `kn` |
| GET | `/api/agriculture/faqs?q=&limit=20` | `FAQResponse` | `q` max 200 chars; limit 1–50 |

## Chat request

```json
{
  "query": "How can I inspect crop symptoms?",
  "language": "en",
  "response_mode": "auto"
}
```

- `query`: required, trimmed, 1–500 characters.
- `session_id`: optional, 1–36 characters; must identify an existing conversation.
- `language`: `en`, `hi`, or `kn`; defaults to `en`.
- `response_mode`: `offline`, `online`, or `auto`; API schema default is `online`.

The response contains `session_id`, `query`, `answer`, `language`, `response_mode`, `created_at`, `dataset_available`, `offline_answer`, `online_answer`, `sources`, `confidence`, `fallback_status`, and `error`. `sources` includes question, answer, similarity, and filtered metadata.

If source records are unavailable or below the retrieval threshold, generation is skipped. This is a successful structured fallback, not a verified agricultural answer.

## Feedback request

```json
{
  "name": "Optional name",
  "email": "optional@example.com",
  "topic": "Website feedback",
  "message": "Feedback text"
}
```

`topic` is required (max 80 characters), `message` is required (max 1000), and `name` is optional (max 80). A supplied email must be valid.

## Errors and CORS

Invalid request bodies/query parameters return 422. Missing history/session IDs return 404. Dataset-loading failures may return 503. CORS allows configured exact origins; set `FRONTEND_ORIGINS` in `backend/.env` or the backend environment. CORS is not authentication.

The API currently has no user authentication or rate limiting and should not be exposed publicly without those controls.
