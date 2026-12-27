from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BACKEND_DIR.parent
load_dotenv(BACKEND_DIR / ".env")


def _float_setting(name: str, default: float, minimum: float, maximum: float) -> float:
    raw_value = os.getenv(name)
    if raw_value is None:
        return default
    try:
        value = float(raw_value)
    except ValueError as error:
        raise ValueError(f"{name} must be a number.") from error
    if not minimum <= value <= maximum:
        raise ValueError(f"{name} must be between {minimum} and {maximum}.")
    return value


def _int_setting(name: str, default: int, minimum: int, maximum: int) -> int:
    raw_value = os.getenv(name)
    if raw_value is None:
        return default
    try:
        value = int(raw_value)
    except ValueError as error:
        raise ValueError(f"{name} must be an integer.") from error
    if not minimum <= value <= maximum:
        raise ValueError(f"{name} must be between {minimum} and {maximum}.")
    return value


def _origins_from_environment() -> list[str]:
    value = os.getenv("FRONTEND_ORIGINS", "")
    origins = [origin.strip().rstrip("/") for origin in value.split(",") if origin.strip()]
    return origins or [
        "http://127.0.0.1:8765",
        "http://localhost:8765",
        "http://127.0.0.1:5500",
        "http://localhost:5500",
    ]


class Settings:
    app_name = "Kisan Call Centre Query Assistant"
    database_url = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{(BACKEND_DIR / 'data' / 'kcc.db').as_posix()}",
    )
    cors_origins = _origins_from_environment()
    data_dir = BACKEND_DIR / "data"
    processed_dir = data_dir / "processed"
    raw_dataset_path = Path(
        os.getenv("RAW_KCC_CSV", str(data_dir / "raw" / "raw_kcc.csv"))
    ).expanduser()
    processed_json_path = Path(
        os.getenv(
            "KCC_QA_JSON",
            str(processed_dir / "kcc_qa_pairs.json"),
        )
    ).expanduser()
    embedding_model = os.getenv("EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2")
    embedding_cache_dir = Path(
        os.getenv("EMBEDDING_CACHE_DIR", str(data_dir / "models"))
    ).expanduser()
    embeddings_path = Path(
        os.getenv("KCC_EMBEDDINGS_PATH", str(processed_dir / "kcc_embeddings.pkl"))
    ).expanduser()
    faiss_index_path = Path(
        os.getenv("FAISS_INDEX_PATH", str(processed_dir / "faiss_index.bin"))
    ).expanduser()
    metadata_path = Path(
        os.getenv("KCC_METADATA_PATH", str(processed_dir / "meta.pkl"))
    ).expanduser()
    retrieval_top_k = _int_setting("RETRIEVAL_TOP_K", 5, 1, 20)
    retrieval_threshold = _float_setting("RETRIEVAL_THRESHOLD", 0.48, -1.0, 1.0)
    watsonx_api_key = os.getenv("WATSONX_API_KEY", "").strip()
    watsonx_project_id = os.getenv("WATSONX_PROJECT_ID", "").strip()
    watsonx_url = os.getenv("WATSONX_URL", "").strip().rstrip("/")
    watsonx_model_id = os.getenv("WATSONX_MODEL_ID", "ibm/granite-3-8b-instruct").strip()
    watsonx_max_new_tokens = _int_setting("WATSONX_MAX_NEW_TOKENS", 600, 64, 2000)


settings = Settings()
