from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.models import ChatMessage, Conversation
from backend.schemas.api import ChatRequest
from backend.services.dataset import dataset_available
from backend.services.retrieval import RetrievalError, RetrievalMatch, search
from backend.services.watsonx import WatsonxError, generate_answer, is_configured

LOGGER = logging.getLogger(__name__)


def _offline_answer(matches: tuple[RetrievalMatch, ...], rejected_reason: str | None) -> str:
    if matches:
        sections = [
            (
                f"Retrieved KCC answer (similarity {match.similarity:.2f})\n"
                f"Source question: {match.question}\n"
                f"Answer: {match.answer}"
            )
            for match in matches
        ]
        return "\n\n".join(sections)
    if rejected_reason == "dataset_missing":
        return (
            "Offline retrieval is not available because the original KCC dataset has not "
            "been provided and indexed. No agricultural answer was generated."
        )
    if rejected_reason == "retrieval_unavailable":
        return (
            "Offline retrieval is not ready. Install the AI dependencies, download the "
            "embedding model, process the original KCC dataset, and build the FAISS index."
        )
    if rejected_reason == "outside_agricultural_scope":
        return "I can help with agricultural questions only."
    return (
        "No sufficiently relevant KCC record was found. I can't provide a reliable "
        "answer from the available source data. Please check with a qualified local "
        "agricultural professional."
    )


def _source_payload(matches: tuple[RetrievalMatch, ...]) -> list[dict[str, object]]:
    return [
        {
            "question": match.question,
            "answer": match.answer,
            "similarity": round(match.similarity, 4),
            "metadata": match.metadata,
        }
        for match in matches
    ]


def _make_response(
    db: Session,
    payload: ChatRequest,
    offline_answer: str,
    online_answer: str | None,
    answer: str,
    matches: tuple[RetrievalMatch, ...],
    confidence: float | None,
    dataset_available: bool,
    fallback_status: str,
    error: str | None,
) -> dict[str, object]:
    conversation = None
    if payload.session_id:
        conversation = db.scalar(
            select(Conversation).where(Conversation.id == payload.session_id)
        )
        if conversation is None:
            raise LookupError("Conversation was not found.")
        conversation.language = payload.language
        conversation.response_mode = payload.response_mode
    else:
        conversation = Conversation(
            id=str(uuid4()),
            title=payload.query[:120],
            language=payload.language,
            response_mode=payload.response_mode,
        )
        db.add(conversation)

    now = datetime.now(timezone.utc)
    sources = _source_payload(matches)
    conversation.updated_at = now
    db.add_all(
        [
            ChatMessage(
                conversation_id=conversation.id,
                role="user",
                content=payload.query,
                language=payload.language,
                response_mode=payload.response_mode,
            ),
            ChatMessage(
                conversation_id=conversation.id,
                role="assistant",
                content=answer,
                language=payload.language,
                response_mode=payload.response_mode,
                offline_answer=offline_answer,
                online_answer=online_answer,
                sources_json=json.dumps(sources, ensure_ascii=False),
                confidence=confidence,
                fallback_status=fallback_status,
            ),
        ]
    )
    db.flush()
    db.refresh(conversation)
    db.commit()
    return {
        "session_id": conversation.id,
        "query": payload.query,
        "answer": answer,
        "language": payload.language,
        "response_mode": payload.response_mode,
        "created_at": now,
        "dataset_available": dataset_available,
        "offline_answer": offline_answer,
        "online_answer": online_answer,
        "sources": sources,
        "confidence": confidence,
        "fallback_status": fallback_status,
        "error": error,
    }


def create_chat_response(db: Session, payload: ChatRequest) -> dict[str, object]:
    try:
        retrieval = search(payload.query)
        matches = retrieval.matches
        confidence = retrieval.confidence
        source_data_available = retrieval.dataset_available
        rejected_reason = retrieval.rejected_reason
    except RetrievalError as error:
        LOGGER.warning("KCC retrieval failed (%s).", type(error).__name__)
        matches = ()
        confidence = None
        source_data_available = dataset_available()
        rejected_reason = "retrieval_unavailable"

    offline_answer = _offline_answer(matches, rejected_reason)
    online_answer: str | None = None
    error_message: str | None = None
    fallback_status: str

    if not matches and payload.response_mode in {"auto", "online"}:
        error_message = (
            "No sufficiently relevant KCC source records were found. "
            "Online AI generation was skipped to avoid an ungrounded answer."
        )
        fallback_status = rejected_reason or "no_relevant_records"
    elif matches and payload.response_mode in {"auto", "online"}:
        if not is_configured():
            error_message = (
                "IBM Watsonx is not configured. Set WATSONX_API_KEY, "
                "WATSONX_PROJECT_ID, and WATSONX_URL in backend/.env."
            )
            fallback_status = (
                "auto_offline_no_watsonx"
                if payload.response_mode == "auto"
                else "online_unavailable"
            )
        else:
            try:
                online_answer = generate_answer(
                    payload.query, matches, payload.language
                )
                fallback_status = "online_success"
            except WatsonxError as error:
                error_message = str(error)
                LOGGER.warning("Online answer unavailable: %s", error_message)
                fallback_status = (
                    "auto_offline_fallback"
                    if payload.response_mode == "auto"
                    else "online_unavailable"
                )
    elif not matches:
        fallback_status = rejected_reason or "no_relevant_records"
    else:
        fallback_status = "offline_retrieved"

    if payload.response_mode == "online" and online_answer:
        selected_answer = online_answer
    else:
        selected_answer = offline_answer

    return _make_response(
        db=db,
        payload=payload,
        offline_answer=offline_answer,
        online_answer=online_answer,
        answer=selected_answer,
        matches=matches,
        confidence=confidence,
        dataset_available=source_data_available,
        fallback_status=fallback_status,
        error=error_message,
    )
