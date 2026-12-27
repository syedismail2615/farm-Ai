from __future__ import annotations

import json
import sys
from typing import Any

from backend.services.dataset import count_qa_pairs
from backend.services.retrieval import RetrievalError, search

TEST_QUERIES = [
    "How to control aphids in mustard?",
    "What is the treatment for leaf spot in tomato?",
    "Suggest pesticide for whitefly in cotton.",
    "How to prevent fruit borer in brinjal?",
    "What fertilizer is recommended during flowering in maize?",
    "How to protect paddy from blast disease?",
    "What is the solution for jassids in cotton?",
    "How to apply for PM Kisan Samman Nidhi scheme?",
    "What is the dosage of neem oil for aphids?",
    "How to treat blight in potato crops?",
]


def main() -> int:
    try:
        record_count = count_qa_pairs()
    except (ValueError, OSError) as error:
        print(f"Dataset validation failed: {error}", file=sys.stderr)
        return 1
    if not record_count:
        print(
            json.dumps(
                {
                    "dataset_available": False,
                    "dataset_record_count": 0,
                    "evaluated": False,
                    "reason": (
                        "raw_kcc.csv has not been provided and no processed KCC "
                        "records are available; relevance and answer quality cannot be evaluated."
                    ),
                    "queries": [
                        {"query": question, "evaluated": False}
                        for question in TEST_QUERIES
                    ],
                },
                ensure_ascii=False,
                indent=2,
            )
        )
        return 2

    results: list[dict[str, Any]] = []
    for question in TEST_QUERIES:
        try:
            retrieval = search(question)
        except RetrievalError as error:
            print(f"Retrieval failed for evaluation query: {error}", file=sys.stderr)
            return 1
        results.append(
            {
                "query": question,
                "evaluated": retrieval.index_available,
                "confidence": retrieval.confidence,
                "matches": [
                    {
                        "question": match.question,
                        "similarity": match.similarity,
                    }
                    for match in retrieval.matches
                ],
                "rejected_reason": retrieval.rejected_reason,
            }
        )
    print(
        json.dumps(
            {
                "dataset_available": True,
                "dataset_record_count": record_count,
                "evaluated": all(item["evaluated"] for item in results),
                "queries": results,
            },
            ensure_ascii=False,
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
