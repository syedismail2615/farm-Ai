from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from backend.config import settings
from backend.services.dataset import DatasetError, process_csv


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Clean the original KCC CSV and export question-answer pairs."
    )
    parser.add_argument("--input", default=str(settings.raw_dataset_path))
    parser.add_argument(
        "--clean-output",
        default=str(settings.processed_dir / "clean_kcc.csv"),
    )
    parser.add_argument(
        "--pairs-output",
        default=str(settings.processed_json_path),
    )
    parser.add_argument("--question-column")
    parser.add_argument("--answer-column")
    parser.add_argument(
        "--force",
        action="store_true",
        help="Replace existing processed outputs after confirming the source paths.",
    )
    arguments = parser.parse_args()

    try:
        stats = process_csv(
            source_path=Path(arguments.input),
            clean_output_path=Path(arguments.clean_output),
            pairs_output_path=Path(arguments.pairs_output),
            question_column=arguments.question_column,
            answer_column=arguments.answer_column,
            overwrite=arguments.force,
        )
    except (DatasetError, OSError) as error:
        print(f"Dataset processing failed: {error}", file=sys.stderr)
        return 1

    print(json.dumps(stats.__dict__, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
