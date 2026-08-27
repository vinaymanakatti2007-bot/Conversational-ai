"""
ConversaAI - Data Models and Request/Response Validation
Provides robust data structures using Pydantic (with graceful fallback).
"""

from typing import List, Optional, Dict, Any
from datetime import datetime

try:
    from pydantic import BaseModel, Field, field_validator

    class ChatRequest(BaseModel):
        message: str = Field(..., min_length=1, max_length=8000, description="The user's prompt message")
        conversation_id: Optional[str] = Field(default=None, description="Optional conversation identifier")

        @field_validator("message")
        @classmethod
        def validate_non_empty(cls, v: str) -> str:
            cleaned = v.strip()
            if not cleaned:
                raise ValueError("Message cannot be blank or whitespace only.")
            return cleaned

    class RenameRequest(BaseModel):
        title: str = Field(..., min_length=1, max_length=120, description="New title for the conversation")

        @field_validator("title")
        @classmethod
        def validate_title(cls, v: str) -> str:
            cleaned = v.strip()
            if not cleaned:
                raise ValueError("Title cannot be empty.")
            return cleaned

    class MessageModel(BaseModel):
        id: str
        role: str  # 'user' or 'assistant'
        content: str
        timestamp: str
        intent: Optional[str] = None
        topics: Optional[List[str]] = Field(default_factory=list)

    class ConversationModel(BaseModel):
        id: str
        title: str
        created_at: str
        updated_at: str
        messages: List[MessageModel] = Field(default_factory=list)

    class ChatResponse(BaseModel):
        response: str
        conversation_id: str
        intent: str
        topics: List[str]
        timestamp: str
        stats: Optional[Dict[str, Any]] = None

    class HealthResponse(BaseModel):
        status: str
        gemini: str
        model: str
        version: str
        active_conversations: int

except ImportError:
    # Fallback basic classes if Pydantic is not yet installed in runtime
    class ChatRequest:
        def __init__(self, message: str, conversation_id: Optional[str] = None):
            cleaned = message.strip() if message else ""
            if not cleaned:
                raise ValueError("Message cannot be blank or whitespace only.")
            if len(cleaned) > 8000:
                raise ValueError("Message exceeds max length of 8000 characters.")
            self.message = cleaned
            self.conversation_id = conversation_id.strip() if conversation_id else None

        @classmethod
        def model_validate(cls, data: dict):
            if not isinstance(data, dict):
                raise ValueError("Request body must be a JSON object.")
            return cls(
                message=data.get("message", ""),
                conversation_id=data.get("conversation_id")
            )

    class RenameRequest:
        def __init__(self, title: str):
            cleaned = title.strip() if title else ""
            if not cleaned:
                raise ValueError("Title cannot be empty.")
            self.title = cleaned[:120]

        @classmethod
        def model_validate(cls, data: dict):
            if not isinstance(data, dict):
                raise ValueError("Request body must be a JSON object.")
            return cls(title=data.get("title", ""))

    class MessageModel:
        def __init__(self, id: str, role: str, content: str, timestamp: str, intent: str = None, topics: list = None):
            self.id = id
            self.role = role
            self.content = content
            self.timestamp = timestamp
            self.intent = intent
            self.topics = topics or []

        def dict(self):
            return {
                "id": self.id,
                "role": self.role,
                "content": self.content,
                "timestamp": self.timestamp,
                "intent": self.intent,
                "topics": self.topics
            }
