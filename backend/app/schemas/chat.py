"""
Chat Pydantic Schemas
"""
from typing import Optional, List, Literal, Any
from pydantic import BaseModel, Field
from datetime import datetime


class MessageBase(BaseModel):
    """Base message schema."""
    role: Literal["user", "persona", "system", "tool"]
    content: str


class MessageCreate(BaseModel):
    """Schema for creating a new message (user input)."""
    content: str = Field(..., min_length=1, max_length=4000)


class MessageResponse(MessageBase):
    """Message response schema."""
    id: str
    conversation_id: str
    created_at: datetime
    tool_name: Optional[str] = None
    tool_input: Optional[dict] = None
    tool_output: Optional[str] = None
    
    class Config:
        from_attributes = True


class ConversationResponse(BaseModel):
    """Conversation response schema."""
    id: str
    user_id: int
    persona_id: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0
    
    class Config:
        from_attributes = True


class ChatHistoryResponse(BaseModel):
    """Response for chat history."""
    conversation: Optional[ConversationResponse]
    messages: List[MessageResponse]
    has_more: bool = False


class ChatRequest(BaseModel):
    """Request schema for sending a chat message."""
    content: str = Field(..., min_length=1, max_length=4000)
    persona_id: Optional[str] = None  # Optional since it's in the path


class StreamEvent(BaseModel):
    """SSE stream event schema."""
    type: Literal["token", "tool_call", "tool_result", "complete", "error"]
    content: Optional[str] = None
    tool_name: Optional[str] = None
    tool_input: Optional[dict] = None
    message: Optional[MessageResponse] = None
    error: Optional[str] = None


class ToolCall(BaseModel):
    """Tool call schema for LLM function calling."""
    name: str
    arguments: dict = Field(default_factory=dict)


class ToolResult(BaseModel):
    """Tool execution result schema."""
    tool_name: str
    success: bool
    result: Any = None
    error: Optional[str] = None
