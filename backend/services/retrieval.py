from __future__ import annotations

import hashlib
import json
import logging
import os
import pickle
import re
import tempfile
from array import array
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

from backend.config import settings
from backend.services.dataset import DatasetError, clean_text, dataset_available, iter_qa_pairs

LOGGER = logging.getLogger(__name__)
INDEX_FORMAT_VERSION = 2
EMBEDDING_BATCH_SIZE = 256
AGRICULTURE_TERMS = re.compile(
    r"\b("
    r"agricultur\w*|farm\w*|crop\w*|plant\w*|soil|seed\w*|sow\w*|"
    r"fertili[sz]\w*|pest\w*|insect\w*|aphid\w*|whitefl\w*|jassid\w*|"
    r"borer\w*|disease\w*|blight\w*|blast|leaf spot|fung\w*|"
    r"irrigat\w*|harvest\w*|weed\w*|maize|corn|wheat|rice|paddy|"
    r"mustard|cotton|brinjal|eggplant|tomato|potato|fruit|"
    r"pm[- ]?kisan|kisan samman|government scheme|crop insurance|"
    r"कृषि|किसान|फसल|बीज|खाद|मिट्टी|कीट|रोग|सिंचाई|"
    r"ಕೃಷಿ|ರೈತ|ಬೆಳೆ|ಬೀಜ|ಗೊಬ್ಬರ|ಮಣ್ಣು|ಕೀಟ|ರೋಗ|ನೀರಾವರಿ"
    r")\b",
    re.IGNORECASE,
)
SENSITIVE_METADATA_KEYS = re.compile(
    r"(name|mobile|phone|email|address|contact|aadhaar|aadhar|account|"
    r"beneficiary|farmer.?id|registration.?id|bank)",
    re.IGNORECASE,
)


class RetrievalError(RuntimeError):
    """Raised when embeddings or the local FAISS index cannot be used."""


@dataclass(frozen=True)
class RetrievalMatch:
    question: str
    answer: str
    similarity: float
    metadata: dict[str, str]


@dataclass(frozen=True)
class RetrievalResult:
    matches: tuple[RetrievalMatch, ...]
    confidence: float | None
    dataset_available: bool
    index_available: bool
    rejected_reason: str | None = None


def is_agricultural_query(query: str) -> bool:
    return bool(AGRICULTURE_TERMS.search(query))


def dataset_fingerprint() -> str:
    path = settings.processed_json_path
    if not path.is_file():
        raise RetrievalError(
            f"Processed Q&A dataset not found at {path}. Process raw_kcc.csv first."
        )
    try:
        stat = path.stat()
    except OSError as error:
        raise RetrievalError(f"Unable to inspect processed dataset at {path}: {error}") from error
    return _fingerprint_file(str(path.resolve()), stat.st_size, stat.st_mtime_ns)


@lru_cache(maxsize=4)
def _fingerprint_file(path_text: str, size: int, modified_ns: int) -> str:
    path = Path(path_text)
    digest = hashlib.sha256()
    digest.update(f"format:{INDEX_FORMAT_VERSION}\n".encode())
    digest.update(f"model:{settings.embedding_model}\n".encode())
    try:
        with path.open("rb") as source:
            for chunk in iter(lambda: source.read(1024 * 1024), b""):
                digest.update(chunk)
    except OSError as error:
        raise RetrievalError(f"Unable to read processed dataset at {path}: {error}") from error
    return digest.hexdigest()


def _artifact_paths() -> tuple[Path, Path, Path, Path]:
    return (
        settings.embeddings_path,
        settings.faiss_index_path,
        settings.metadata_path,
        settings.metadata_path.with_suffix(".jsonl"),
    )


class _JsonlRecordStore:
    def __init__(self, path: Path, offsets: array) -> None:
        self._path = path
        self._offsets = offsets

    def __len__(self) -> int:
        return len(self._offsets)

    def __getitem__(self, index: int) -> dict[str, Any]:
        if index < 0:
            index += len(self)
        if index < 0 or index >= len(self):
            raise IndexError(index)
        try:
            with self._path.open("rb") as records:
                records.seek(self._offsets[index])
                line = records.readline()
            record = json.loads(line)
        except (OSError, json.JSONDecodeError) as error:
            raise RetrievalError(
                f"Unable to load KCC metadata record {index} from {self._path}: {error}"
            ) from error
        if not isinstance(record, dict):
            raise RetrievalError(
                f"KCC metadata record {index} in {self._path} is invalid."
            )
        return record


def _artifacts_match(fingerprint: str) -> bool:
    try:
        import faiss

        embeddings_path, index_path, metadata_path, records_path = _artifact_paths()
        if not all(
            path.is_file()
            for path in (embeddings_path, index_path, metadata_path, records_path)
        ):
            return False
        with metadata_path.open("rb") as source:
            metadata = pickle.load(source)
        with embeddings_path.open("rb") as source:
            embeddings = pickle.load(source)
        index = faiss.read_index(str(index_path))
        offsets = metadata.get("offsets")
        count = metadata.get("record_count")
        return bool(
            metadata.get("format_version") == INDEX_FORMAT_VERSION
            and embeddings.get("format_version") == INDEX_FORMAT_VERSION
            and metadata.get("fingerprint") == fingerprint
            and embeddings.get("fingerprint") == fingerprint
            and metadata.get("model") == settings.embedding_model
            and embeddings.get("model") == settings.embedding_model
            and metadata.get("records_file") == records_path.name
            and isinstance(offsets, array)
            and offsets.typecode == "Q"
            and len(offsets) == count == index.ntotal
            and count > 0
            and int(metadata.get("dimension", -1)) == index.d
            and records_path.stat().st_size > 0
            and offsets[-1] < records_path.stat().st_size
        )
    except (
        OSError,
        EOFError,
        pickle.PickleError,
        AttributeError,
        TypeError,
        ValueError,
        RuntimeError,
        ImportError,
    ):
        return False


def _normalize_vectors(vectors: Any) -> Any:
    import numpy as np

    matrix = np.asarray(vectors, dtype=np.float32)
    if matrix.ndim != 2 or matrix.shape[0] == 0 or matrix.shape[1] == 0:
        raise RetrievalError("The embedding model returned an empty or invalid vector matrix.")
    if not np.isfinite(matrix).all():
        raise RetrievalError("The embedding model returned non-finite vector values.")
    norms = np.linalg.norm(matrix, axis=1, keepdims=True)
    if np.any(norms == 0):
        raise RetrievalError("The embedding model returned a zero-length vector.")
    return np.ascontiguousarray(matrix / norms, dtype=np.float32)


@lru_cache(maxsize=2)
def _load_encoder(model_name: str, local_files_only: bool) -> Any:
    try:
        from sentence_transformers import SentenceTransformer
    except ImportError as error:
        raise RetrievalError(
            "Sentence Transformers is not installed. Install backend/requirements-ai.txt."
        ) from error
    try:
        return SentenceTransformer(
            model_name,
            cache_folder=str(settings.embedding_cache_dir),
            local_files_only=local_files_only,
        )
    except Exception as error:
        mode = "locally cached" if local_files_only else "downloadable"
        raise RetrievalError(
            f"Embedding model {model_name!r} is not available as a {mode} model: {error}"
        ) from error


def build_faiss_index(force: bool = False) -> dict[str, Any]:
    try:
        import faiss
    except ImportError as error:
        raise RetrievalError(
            "FAISS and NumPy are required to build the index. "
            "Install backend/requirements-ai.txt."
        ) from error

    if not dataset_available():
        raise RetrievalError(
            "No processed KCC question-answer records are available. "
            "Provide raw_kcc.csv and run the dataset processor first."
        )
    fingerprint = dataset_fingerprint()
    embeddings_path, index_path, metadata_path, records_path = _artifact_paths()
    if not force and _artifacts_match(fingerprint):
        with metadata_path.open("rb") as source:
            metadata = pickle.load(source)
        return {
            "records": metadata["record_count"],
            "dimension": metadata["dimension"],
            "fingerprint": fingerprint,
            "model": settings.embedding_model,
            "cached": True,
        }

    model = _load_encoder(settings.embedding_model, local_files_only=False)
    for path in (embeddings_path, index_path, metadata_path, records_path):
        path.parent.mkdir(parents=True, exist_ok=True)
    temporary_paths: list[Path] = []
    for path in (embeddings_path, index_path, metadata_path, records_path):
        descriptor, temporary_name = tempfile.mkstemp(
            prefix=f".{path.name}.", suffix=".tmp", dir=path.parent
        )
        os.close(descriptor)
        temporary_paths.append(Path(temporary_name))
    offsets = array("Q")
    index = None
    record_count = 0
    dimension = 0
    try:
        with temporary_paths[0].open("wb") as embeddings_stream, temporary_paths[
            3
        ].open("wb") as records_stream:
            batch: list[dict[str, Any]] = []

            def add_batch(records: list[dict[str, Any]]) -> None:
                nonlocal index, record_count, dimension
                try:
                    vectors = model.encode(
                        [record["question"] for record in records],
                        batch_size=32,
                        show_progress_bar=False,
                        convert_to_numpy=True,
                    )
                except Exception as error:
                    raise RetrievalError(
                        f"Embedding generation failed after {record_count} records: {error}"
                    ) from error
                normalized = _normalize_vectors(vectors)
                if normalized.shape[0] != len(records):
                    raise RetrievalError(
                        f"Generated {normalized.shape[0]} embeddings for "
                        f"{len(records)} records in the current batch."
                    )
                if index is None:
                    dimension = int(normalized.shape[1])
                    index = faiss.IndexFlatIP(dimension)
                    pickle.dump(
                        {
                            "format_version": INDEX_FORMAT_VERSION,
                            "fingerprint": fingerprint,
                            "model": settings.embedding_model,
                            "dimension": dimension,
                        },
                        embeddings_stream,
                        protocol=pickle.HIGHEST_PROTOCOL,
                    )
                elif normalized.shape[1] != dimension:
                    raise RetrievalError(
                        "Embedding dimensions changed while building the FAISS index."
                    )
                index.add(normalized)
                pickle.dump(
                    normalized,
                    embeddings_stream,
                    protocol=pickle.HIGHEST_PROTOCOL,
                )
                for record in records:
                    offsets.append(records_stream.tell())
                    line = (
                        json.dumps(
                            record,
                            ensure_ascii=False,
                            separators=(",", ":"),
                        )
                        + "\n"
                    )
                    records_stream.write(line.encode("utf-8"))
                record_count += len(records)
                if record_count % 50000 == 0:
                    LOGGER.info("Generated embeddings for %d KCC records.", record_count)

            for pair in iter_qa_pairs():
                batch.append(
                    {
                        "question": pair["question"],
                        "answer": pair["answer"],
                        "metadata": pair.get("metadata", {}),
                    }
                )
                if len(batch) >= EMBEDDING_BATCH_SIZE:
                    add_batch(batch)
                    batch = []
            if batch:
                add_batch(batch)

        if index is None or record_count == 0:
            raise RetrievalError("No KCC records were available to embed.")
        faiss.write_index(index, str(temporary_paths[1]))
        metadata = {
            "format_version": INDEX_FORMAT_VERSION,
            "fingerprint": fingerprint,
            "model": settings.embedding_model,
            "dimension": dimension,
            "record_count": record_count,
            "records_file": records_path.name,
            "offsets": offsets,
        }
        with temporary_paths[2].open("wb") as metadata_stream:
            pickle.dump(metadata, metadata_stream, protocol=pickle.HIGHEST_PROTOCOL)

        for temporary_path, final_path in zip(
            temporary_paths,
            (embeddings_path, index_path, metadata_path, records_path),
        ):
            os.replace(temporary_path, final_path)
    except RetrievalError:
        for temporary_path in temporary_paths:
            temporary_path.unlink(missing_ok=True)
        raise
    except (OSError, pickle.PickleError, ValueError, RuntimeError, DatasetError) as error:
        for temporary_path in temporary_paths:
            temporary_path.unlink(missing_ok=True)
        raise RetrievalError(f"Unable to persist FAISS artifacts: {error}") from error

    _clear_index_cache()
    if not _artifacts_match(fingerprint):
        raise RetrievalError("Generated FAISS artifacts failed their integrity check.")
    return {
        "records": record_count,
        "dimension": dimension,
        "fingerprint": fingerprint,
        "model": settings.embedding_model,
        "cached": False,
    }


@lru_cache(maxsize=1)
def _load_index_artifacts(fingerprint: str) -> tuple[Any, _JsonlRecordStore]:
    try:
        import faiss
    except ImportError as error:
        raise RetrievalError(
            "FAISS is not installed. Install backend/requirements-ai.txt."
        ) from error

    embeddings_path, index_path, metadata_path, records_path = _artifact_paths()
    missing = [
        path.name
        for path in (embeddings_path, index_path, metadata_path, records_path)
        if not path.is_file()
    ]
    if missing:
        raise RetrievalError(
            "FAISS index artifacts are missing (" + ", ".join(missing) + "). "
            "Run python -m backend.utils.build_index after processing the source dataset."
        )
    try:
        with metadata_path.open("rb") as source:
            metadata = pickle.load(source)
        with embeddings_path.open("rb") as source:
            embeddings = pickle.load(source)
        index = faiss.read_index(str(index_path))
    except (OSError, EOFError, pickle.PickleError, RuntimeError, AttributeError) as error:
        raise RetrievalError(f"Unable to load local FAISS artifacts: {error}") from error

    offsets = metadata.get("offsets")
    if (
        metadata.get("format_version") != INDEX_FORMAT_VERSION
        or embeddings.get("format_version") != INDEX_FORMAT_VERSION
        or metadata.get("fingerprint") != fingerprint
        or embeddings.get("fingerprint") != fingerprint
        or metadata.get("model") != settings.embedding_model
        or embeddings.get("model") != settings.embedding_model
        or metadata.get("records_file") != records_path.name
        or not isinstance(offsets, array)
        or offsets.typecode != "Q"
        or len(offsets) != metadata.get("record_count")
        or len(offsets) != index.ntotal
        or int(metadata.get("dimension", -1)) != index.d
        or (len(offsets) > 0 and offsets[-1] >= records_path.stat().st_size)
    ):
        raise RetrievalError(
            "FAISS artifacts do not match the current dataset or embedding model. "
            "Rebuild the index."
        )
    return index, _JsonlRecordStore(records_path, offsets)


def _clear_index_cache() -> None:
    _load_index_artifacts.cache_clear()
    _load_encoder.cache_clear()


def _safe_metadata(metadata: Any) -> dict[str, str]:
    if not isinstance(metadata, dict):
        return {}
    return {
        str(key): clean_text(value)[:300]
        for key, value in metadata.items()
        if isinstance(key, str)
        and not SENSITIVE_METADATA_KEYS.search(key)
        and isinstance(value, (str, int, float))
        and clean_text(value)
    }


def search(query: str, top_k: int | None = None) -> RetrievalResult:
    if not dataset_available():
        return RetrievalResult((), None, False, False, "dataset_missing")
    if not is_agricultural_query(query):
        return RetrievalResult((), None, True, False, "outside_agricultural_scope")

    try:
        fingerprint = dataset_fingerprint()
        index, records = _load_index_artifacts(fingerprint)
        model = _load_encoder(settings.embedding_model, local_files_only=True)
    except RetrievalError as error:
        LOGGER.warning("Agricultural retrieval unavailable: %s", error)
        return RetrievalResult((), None, True, False, "retrieval_unavailable")

    try:
        query_vector = model.encode(
            [clean_text(query)],
            convert_to_numpy=True,
            show_progress_bar=False,
        )
        query_vector = _normalize_vectors(query_vector)
        if query_vector.shape[1] != index.d:
            raise RetrievalError(
                f"Query embedding dimension {query_vector.shape[1]} does not match FAISS index dimension {index.d}."
            )
        scores, indices = index.search(query_vector, min(top_k or settings.retrieval_top_k, index.ntotal))
    except RetrievalError:
        raise
    except Exception as error:
        raise RetrievalError(f"FAISS question retrieval failed: {error}") from error

    matches: list[RetrievalMatch] = []
    confidence: float | None = None
    for raw_score, raw_index in zip(scores[0], indices[0]):
        index_value = int(raw_index)
        score = float(raw_score)
        if index_value < 0 or score < settings.retrieval_threshold:
            continue
        record = records[index_value]
        if not record.get("question") or not record.get("answer"):
            continue
        confidence = score if confidence is None else max(confidence, score)
        matches.append(
            RetrievalMatch(
                question=str(record["question"]),
                answer=str(record["answer"]),
                similarity=score,
                metadata=_safe_metadata(record.get("metadata")),
            )
        )
    return RetrievalResult(tuple(matches), confidence, True, True)


def retrieval_ready() -> bool:
    try:
        fingerprint = dataset_fingerprint()
        _load_index_artifacts(fingerprint)
        return True
    except (RetrievalError, OSError, ValueError, TypeError):
        return False
