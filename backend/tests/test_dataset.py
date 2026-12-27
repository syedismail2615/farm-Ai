from __future__ import annotations

import csv
import json
from pathlib import Path

import pytest

from backend.services.dataset import DatasetError, iter_qa_pairs, process_csv


def test_processor_cleans_missing_and_duplicate_records(tmp_path: Path) -> None:
    source = tmp_path / "raw_kcc.csv"
    with source.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=["QueryText", "KccAns", "Region"])
        writer.writeheader()
        writer.writerows(
            [
                {"QueryText": "  Crop   question ", "KccAns": "  Source   answer ", "Region": " East "},
                {"QueryText": "crop question", "KccAns": "source answer", "Region": "West"},
                {"QueryText": "Missing answer", "KccAns": "", "Region": "East"},
            ]
        )

    clean_output = tmp_path / "processed" / "clean_kcc.csv"
    pairs_output = tmp_path / "processed" / "kcc_qa_pairs.json"
    stats = process_csv(source, clean_output, pairs_output)

    assert stats.input_rows == 3
    assert stats.output_rows == 1
    assert stats.skipped_duplicates == 1
    assert stats.skipped_missing == 1
    assert json.loads(pairs_output.read_text(encoding="utf-8")) == [
        {
            "question": "Crop question",
            "answer": "Source answer",
            "metadata": {"Region": "East"},
        }
    ]
    assert list(iter_qa_pairs(pairs_output)) == [
        {
            "question": "Crop question",
            "answer": "Source answer",
            "metadata": {"Region": "East"},
        }
    ]
    with clean_output.open(encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))
    assert rows == [
        {"QueryText": "Crop question", "KccAns": "Source answer", "Region": "East"}
    ]


def test_processor_rejects_missing_source_and_unknown_columns(tmp_path: Path) -> None:
    with pytest.raises(DatasetError, match="Dataset not found"):
        process_csv(
            tmp_path / "missing.csv",
            tmp_path / "clean.csv",
            tmp_path / "pairs.json",
        )

    source = tmp_path / "raw.csv"
    source.write_text("Prompt,Response\nQuestion,Answer\n", encoding="utf-8")
    with pytest.raises(DatasetError, match="Could not identify the question column"):
        process_csv(
            source,
            tmp_path / "clean.csv",
            tmp_path / "pairs.json",
        )


def test_processor_rejects_overwriting_source(tmp_path: Path) -> None:
    source = tmp_path / "raw.csv"
    source.write_text("Question,Answer\nQ,A\n", encoding="utf-8")
    with pytest.raises(DatasetError, match="three distinct files"):
        process_csv(source, source, tmp_path / "pairs.json")


def test_processor_preserves_existing_outputs_without_force(tmp_path: Path) -> None:
    source = tmp_path / "raw.csv"
    source.write_text("Question,Answer\nQ,A\n", encoding="utf-8")
    clean_output = tmp_path / "clean.csv"
    pairs_output = tmp_path / "pairs.json"
    clean_output.write_text("existing clean output", encoding="utf-8")
    pairs_output.write_text("existing pairs output", encoding="utf-8")

    with pytest.raises(DatasetError, match="Output already exists"):
        process_csv(source, clean_output, pairs_output)

    assert clean_output.read_text(encoding="utf-8") == "existing clean output"
    assert pairs_output.read_text(encoding="utf-8") == "existing pairs output"
