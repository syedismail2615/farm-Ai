from __future__ import annotations

import json
from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend import main
from backend.database import get_db
from backend.models import Base
from backend.services import dataset
from backend.services import chat as chat_service
from backend.services.retrieval import RetrievalError, RetrievalMatch, RetrievalResult


@pytest.fixture
def client(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> Generator[TestClient, None, None]:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    test_session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def get_test_db():
        db = test_session()
        try:
            yield db
        finally:
            db.close()

    main.app.dependency_overrides[get_db] = get_test_db
    monkeypatch.setattr(main, "initialize_database", lambda: Base.metadata.create_all(engine))
    monkeypatch.setattr(
        dataset.settings,
        "processed_json_path",
        tmp_path / "no_dataset.json",
    )
    dataset.load_qa_pairs.cache_clear()
    with TestClient(main.app) as test_client:
        yield test_client
    main.app.dependency_overrides.clear()
    dataset.load_qa_pairs.cache_clear()
    engine.dispose()


def test_chat_history_and_delete(client: TestClient) -> None:
    response = client.post(
        "/api/chat",
        json={"query": "Where is the original dataset?", "language": "hi"},
    )
    assert response.status_code == 200
    chat = response.json()
    assert chat["dataset_available"] is False
    assert "has not been provided" in chat["answer"]
    assert chat["language"] == "hi"
    assert chat["offline_answer"] == chat["answer"]
    assert chat["online_answer"] is None
    assert chat["fallback_status"] == "dataset_missing"

    follow_up = client.post(
        "/api/chat",
        json={
            "query": "A follow-up",
            "session_id": chat["session_id"],
            "response_mode": "offline",
        },
    )
    assert follow_up.status_code == 200
    assert follow_up.json()["session_id"] == chat["session_id"]
    assert follow_up.json()["response_mode"] == "offline"

    history = client.get("/api/history")
    assert history.status_code == 200
    assert history.json()["total"] == 1
    assert history.json()["items"][0]["message_count"] == 4

    detail = client.get(f"/api/history/{chat['session_id']}")
    assert detail.status_code == 200
    assert [message["role"] for message in detail.json()["messages"]] == [
        "user",
        "assistant",
        "user",
        "assistant",
    ]
    assert detail.json()["messages"][0]["language"] == "hi"
    assert detail.json()["messages"][2]["response_mode"] == "offline"
    assert detail.json()["messages"][1]["offline_answer"] == chat["offline_answer"]

    deleted = client.delete(f"/api/history/{chat['session_id']}")
    assert deleted.status_code == 204
    assert client.get(f"/api/history/{chat['session_id']}").status_code == 404


def test_chat_validates_input_and_missing_session(client: TestClient) -> None:
    assert client.post("/api/chat", json={"query": " "}).status_code == 422
    assert client.post("/api/chat", json={"query": "hello", "language": "xx"}).status_code == 422
    assert (
        client.post(
            "/api/chat",
            json={"query": "hello", "session_id": "does-not-exist"},
        ).status_code
        == 404
    )


def test_feedback_languages_faqs_and_health(client: TestClient) -> None:
    feedback = client.post(
        "/api/feedback",
        json={
            "name": "Tester",
            "email": "test@example.com",
            "topic": "Website feedback",
            "message": "A test message",
        },
    )
    assert feedback.status_code == 201
    assert feedback.json()["topic"] == "Website feedback"
    assert client.post(
        "/api/feedback",
        json={"topic": "", "message": ""},
    ).status_code == 422

    languages = client.get("/api/languages")
    assert languages.status_code == 200
    assert [item["code"] for item in languages.json()["items"]] == ["en", "hi", "kn"]

    faqs = client.get("/api/agriculture/faqs")
    assert faqs.status_code == 200
    assert faqs.json() == {"items": [], "total": 0, "dataset_available": False}

    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["database"] == "ok"
    assert health.json()["dataset_available"] is False


def test_processed_source_record_is_the_only_chat_answer(
    client: TestClient, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    path = tmp_path / "kcc_qa_pairs.json"
    path.write_text(
        json.dumps([{"question": "Source question", "answer": "Source answer"}]),
        encoding="utf-8",
    )
    monkeypatch.setattr(dataset.settings, "processed_json_path", path)
    dataset.load_qa_pairs.cache_clear()
    match = RetrievalMatch(
        question="Source question",
        answer="Source answer",
        similarity=0.88,
        metadata={"Region": "Example district"},
    )
    monkeypatch.setattr(
        chat_service,
        "search",
        lambda query: (
            RetrievalResult((match,), 0.88, True, True)
            if query == "Source question"
            else RetrievalResult((), None, True, True, "no_relevant_records")
        ),
    )

    response = client.post(
        "/api/chat",
        json={"query": "Source question", "response_mode": "offline"},
    )
    assert response.status_code == 200
    assert "Answer: Source answer" in response.json()["answer"]
    assert response.json()["offline_answer"] == (
        "Retrieved KCC answer (similarity 0.88)\n"
        "Source question: Source question\n"
        "Answer: Source answer"
    )
    assert response.json()["sources"][0]["metadata"] == {"Region": "Example district"}
    assert response.json()["dataset_available"] is True

    not_found = client.post("/api/chat", json={"query": "A different question", "response_mode": "offline"})
    assert "No sufficiently relevant" in not_found.json()["answer"]
    assert client.get("/api/agriculture/faqs?q=Source").json()["total"] == 1


def test_auto_mode_falls_back_to_offline_when_watsonx_is_unconfigured(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    match = RetrievalMatch(
        question="How are crop observations recorded?",
        answer="Record the crop and observed symptoms.",
        similarity=0.82,
        metadata={},
    )
    monkeypatch.setattr(
        chat_service,
        "search",
        lambda _query: RetrievalResult((match,), 0.82, True, True),
    )
    monkeypatch.setattr(chat_service, "is_configured", lambda: False)

    response = client.post(
        "/api/chat",
        json={
            "query": "How are crop symptoms recorded?",
            "response_mode": "auto",
        },
    )
    assert response.status_code == 200
    result = response.json()
    assert result["response_mode"] == "auto"
    assert result["offline_answer"]
    assert result["online_answer"] is None
    assert result["answer"] == result["offline_answer"]
    assert result["fallback_status"] == "auto_offline_no_watsonx"
    assert "WATSONX_API_KEY" in result["error"]


def test_retrieval_failure_does_not_hide_available_dataset(
    client: TestClient, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    path = tmp_path / "kcc_qa_pairs.json"
    path.write_text(
        json.dumps([{"question": "Source question", "answer": "Source answer"}]),
        encoding="utf-8",
    )
    monkeypatch.setattr(dataset.settings, "processed_json_path", path)
    dataset.load_qa_pairs.cache_clear()

    def fail_search(_query: str) -> RetrievalResult:
        raise RetrievalError("FAISS index failure")

    monkeypatch.setattr(chat_service, "search", fail_search)

    response = client.post(
        "/api/chat",
        json={"query": "How do I observe crop symptoms?", "response_mode": "offline"},
    )
    assert response.status_code == 200
    assert response.json()["dataset_available"] is True
    assert response.json()["fallback_status"] == "retrieval_unavailable"


def test_openapi_lists_all_requested_routes(client: TestClient) -> None:
    schema = client.get("/openapi.json").json()
    paths = schema["paths"]
    description = schema["info"]["description"]
    assert {
        "/api/health",
        "/api/chat",
        "/api/history",
        "/api/history/{conversation_id}",
        "/api/feedback",
        "/api/languages",
        "/api/agriculture/faqs",
    }.issubset(paths)
    assert "Offline answers use retrieved records" in description
    assert "Optional online answers use IBM Watsonx Granite" in description
