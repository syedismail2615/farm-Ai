from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

LanguageCode = Literal["en", "hi", "kn"]
ResponseMode = Literal["auto", "online", "offline"]


class SourceRecord(BaseModel):
    question: str
    answer: str
    similarity: float
    metadata: dict[str, str] = Field(default_factory=dict)


class ChatRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    query: str = Field(min_length=1, max_length=500)
    session_id: str | None = Field(default=None, min_length=1, max_length=36)
    language: LanguageCode = "en"
    response_mode: ResponseMode = "online"


class ChatResponse(BaseModel):
    session_id: str
    query: str
    answer: str
    language: LanguageCode
    response_mode: ResponseMode
    created_at: datetime
    dataset_available: bool
    offline_answer: str | None = None
    online_answer: str | None = None
    sources: list[SourceRecord] = Field(default_factory=list)
    confidence: float | None = None
    fallback_status: str
    error: str | None = None


class MessageResponse(BaseModel):
    id: int
    role: Literal["user", "assistant"]
    content: str
    language: LanguageCode
    response_mode: ResponseMode
    created_at: datetime
    offline_answer: str | None = None
    online_answer: str | None = None
    sources: list[SourceRecord] = Field(default_factory=list)
    confidence: float | None = None
    fallback_status: str | None = None


class HistorySummary(BaseModel):
    id: str
    title: str
    language: LanguageCode
    response_mode: ResponseMode
    message_count: int
    created_at: datetime
    updated_at: datetime


class ConversationResponse(HistorySummary):
    messages: list[MessageResponse]


class HistoryListResponse(BaseModel):
    items: list[HistorySummary]
    total: int


class FeedbackRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str | None = Field(default=None, max_length=80)
    email: EmailStr | None = None
    topic: str = Field(min_length=1, max_length=80)
    message: str = Field(min_length=1, max_length=1000)

    @field_validator("name", "topic", "message", mode="before")
    @classmethod
    def blank_strings_become_none(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip() or None
        return value


class FeedbackResponse(BaseModel):
    id: int
    topic: str
    created_at: datetime


class LanguageInfo(BaseModel):
    code: LanguageCode
    name: str
    native_name: str


class LanguagesResponse(BaseModel):
    items: list[LanguageInfo]


class FAQItem(BaseModel):
    question: str
    answer: str


class FAQResponse(BaseModel):
    items: list[FAQItem]
    total: int
    dataset_available: bool


class HealthResponse(BaseModel):
    status: Literal["ok"]
    database: Literal["ok"]
    dataset_available: bool
    checked_at: datetime
    retrieval_available: bool
    online_ai_configured: bool
    embedding_model: str
