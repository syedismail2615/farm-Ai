from __future__ import annotations

import argparse
import json
import sys

from backend.services.retrieval import RetrievalError, build_faiss_index


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate normalized all-MiniLM-L6-v2 embeddings and a local FAISS index."
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Regenerate embeddings even when the source fingerprint is unchanged.",
    )
    arguments = parser.parse_args()
    try:
        result = build_faiss_index(force=arguments.force)
    except (RetrievalError, OSError, ValueError) as error:
        print(f"FAISS index build failed: {error}", file=sys.stderr)
        return 1
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
