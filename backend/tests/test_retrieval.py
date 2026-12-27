from __future__ import annotations

from typing import Any

from backend.config import settings
from backend.services import retrieval
from backend.services.retrieval import RetrievalMatch, RetrievalResult


class FakeEncoder:
    def encode(self, _texts: list[str], **_kwargs: Any) -> list[list[float]]:
        return [[1.0, 0.0]]


class FakeIndex:
    ntotal = 2
    d = 2

    def search(self, _query: Any, _top_k: int) -> tuple[list[list[float]], list[list[int]]]:
        return [[0.82, 0.31]], [[0, 1]]


def test_retrieval_threshold_and_sensitive_metadata_filter(
    monkeypatch: Any,
) -> None:
    records = [
        {
            "question": "How do I observe aphids on mustard?",
            "answer": "Check leaves and record observed symptoms.",
            "metadata": {
                "Region": "Sample district",
                "Farmer Name": "Not for public response",
                "Phone Number": "0000000000",
            },
        },
        {
            "question": "A low relevance record",
            "answer": "Not a match",
            "metadata": {},
        },
    ]
    monkeypatch.setattr(retrieval, "dataset_available", lambda: True)
    monkeypatch.setattr(retrieval, "dataset_fingerprint", lambda: "fixture")
    monkeypatch.setattr(
        retrieval, "_load_index_artifacts", lambda _fingerprint: (FakeIndex(), records)
    )
    monkeypatch.setattr(
        retrieval, "_load_encoder", lambda _model, local_files_only: FakeEncoder()
    )
    monkeypatch.setattr(settings, "retrieval_threshold", 0.5)

    result = retrieval.search("How to check aphids on mustard?")

    assert result.dataset_available is True
    assert result.index_available is True
    assert result.confidence == 0.82
    assert len(result.matches) == 1
    assert result.matches[0].metadata == {"Region": "Sample district"}


def test_retrieval_rejects_non_agricultural_query_without_index_access(
    monkeypatch: Any,
) -> None:
    monkeypatch.setattr(
        retrieval,
        "dataset_available",
        lambda: True,
    )
    monkeypatch.setattr(
        retrieval,
        "_load_index_artifacts",
        lambda _fingerprint: (_ for _ in ()).throw(AssertionError("index should not load")),
    )
    result = retrieval.search("What is the capital of France?")
    assert result.rejected_reason == "outside_agricultural_scope"
    assert result.matches == ()


def test_no_dataset_returns_a_not_evaluated_retrieval_result(
    monkeypatch: Any,
) -> None:
    monkeypatch.setattr(retrieval, "dataset_available", lambda: False)
    result = retrieval.search("How to control aphids in mustard?")
    assert result == RetrievalResult((), None, False, False, "dataset_missing")
