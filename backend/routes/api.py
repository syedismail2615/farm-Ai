from __future__ import annotations

import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from backend.config import settings
from backend.database import get_db
from backend.models import Conversation, Feedback
from backend.schemas.api import (
    ChatRequest,
    ChatResponse,
    ConversationResponse,
    FAQItem,
    FAQResponse,
    FeedbackRequest,
    FeedbackResponse,
    HistoryListResponse,
    HistorySummary,
    HealthResponse,
    LanguageInfo,
    LanguagesResponse,
    MessageResponse,
    SourceRecord,
)
from backend.services.chat import create_chat_response
from backend.services.dataset import DatasetError, dataset_available, iter_qa_pairs
from backend.services.retrieval import retrieval_ready
from backend.services.watsonx import is_configured

router = APIRouter(prefix="/api")
LANGUAGES = [
    LanguageInfo(code="en", name="English", native_name="English"),
    LanguageInfo(code="hi", name="Hindi", native_name="हिन्दी"),
    LanguageInfo(code="kn", name="Kannada", native_name="ಕನ್ನಡ"),
]


@router.post("/chat", response_model=ChatResponse)
def chat(payload: ChatRequest, db: Session = Depends(get_db)) -> dict[str, object]:
    try:
        return create_chat_response(db, payload)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except (DatasetError, ValueError) as error:
        raise HTTPException(status_code=503, detail=str(error)) from error


@router.get("/history", response_model=HistoryListResponse)
def get_history(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> HistoryListResponse:
    total = db.scalar(select(func.count()).select_from(Conversation)) or 0
    conversations = db.scalars(
        select(Conversation)
        .options(selectinload(Conversation.messages))
        .order_by(Conversation.updated_at.desc())
        .offset(offset)
        .limit(limit)
    ).all()
    return HistoryListResponse(
        total=total,
        items=[
            HistorySummary(
                id=conversation.id,
                title=conversation.title,
                language=conversation.language,
                response_mode=conversation.response_mode,
                message_count=len(conversation.messages),
                created_at=conversation.created_at,
                updated_at=conversation.updated_at,
            )
            for conversation in conversations
        ],
    )


@router.get("/history/{conversation_id}", response_model=ConversationResponse)
def get_conversation(
    conversation_id: str, db: Session = Depends(get_db)
) -> ConversationResponse:
    conversation = db.scalar(
        select(Conversation)
        .options(selectinload(Conversation.messages))
        .where(Conversation.id == conversation_id)
    )
    if conversation is None:
        raise HTTPException(status_code=404, detail="Conversation was not found.")
    return ConversationResponse(
        id=conversation.id,
        title=conversation.title,
        language=conversation.language,
        response_mode=conversation.response_mode,
        message_count=len(conversation.messages),
        created_at=conversation.created_at,
        updated_at=conversation.updated_at,
        messages=[
            MessageResponse(
                id=message.id,
                role=message.role,
                content=message.content,
                language=message.language,
                response_mode=message.response_mode,
                created_at=message.created_at,
                offline_answer=message.offline_answer,
                online_answer=message.online_answer,
                sources=[
                    SourceRecord.model_validate(source)
                    for source in json.loads(message.sources_json or "[]")
                ],
                confidence=message.confidence,
                fallback_status=message.fallback_status,
            )
            for message in conversation.messages
        ],
    )


@router.delete(
    "/history/{conversation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
)
def delete_conversation(conversation_id: str, db: Session = Depends(get_db)) -> Response:
    conversation = db.get(Conversation, conversation_id)
    if conversation is None:
        raise HTTPException(status_code=404, detail="Conversation was not found.")
    db.delete(conversation)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/feedback",
    response_model=FeedbackResponse,
    status_code=status.HTTP_201_CREATED,
)
def submit_feedback(
    payload: FeedbackRequest, db: Session = Depends(get_db)
) -> FeedbackResponse:
    feedback = Feedback(
        name=payload.name,
        email=str(payload.email) if payload.email else None,
        topic=payload.topic,
        message=payload.message,
    )
    db.add(feedback)
    db.commit()
    db.refresh(feedback)
    return FeedbackResponse(
        id=feedback.id, topic=feedback.topic, created_at=feedback.created_at
    )


@router.get("/languages", response_model=LanguagesResponse)
def get_languages() -> LanguagesResponse:
    return LanguagesResponse(items=LANGUAGES)


@router.get("/agriculture/faqs", response_model=FAQResponse)
def get_faqs(
    q: str | None = Query(default=None, max_length=200),
    limit: int = Query(default=20, ge=1, le=50),
) -> FAQResponse:
    try:
        query = q.strip().casefold() if q else ""
        items: list[FAQItem] = []
        total = 0
        has_dataset = False
        for pair in iter_qa_pairs():
            has_dataset = True
            if (
                query
                and query not in pair["question"].casefold()
                and query not in pair["answer"].casefold()
            ):
                continue
            total += 1
            if len(items) < limit:
                items.append(FAQItem(question=pair["question"], answer=pair["answer"]))
    except DatasetError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    return FAQResponse(
        items=items,
        total=total,
        dataset_available=has_dataset,
    )


@router.get("/health", response_model=HealthResponse)
def health(db: Session = Depends(get_db)) -> HealthResponse:
    db.execute(select(1))
    try:
        has_dataset = dataset_available()
    except DatasetError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    return HealthResponse(
        status="ok",
        database="ok",
        dataset_available=has_dataset,
        checked_at=datetime.now(timezone.utc),
        retrieval_available=retrieval_ready() if has_dataset else False,
        online_ai_configured=is_configured(),
        embedding_model=settings.embedding_model,
    )
