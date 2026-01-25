"""
Chat Routes
API endpoints for chat functionality with streaming support
"""
import logging
import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Query
from fastapi.responses import StreamingResponse
from sse_starlette.sse import EventSourceResponse

from app.services.chat_service import chat_service
from app.schemas.chat import (
    ChatRequest,
    ChatHistoryResponse,
    MessageResponse,
    ConversationResponse
)
from app.api.middleware.telegram_auth import get_telegram_user, get_telegram_user_id
from app.api.middleware.rate_limiter import ChatRateLimiter

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/chat")


@router.post("/stream/{persona_id}")
async def stream_chat(
    persona_id: str,
    chat_request: ChatRequest,
    request: Request,
    user: dict = Depends(get_telegram_user)
):
    """
    Stream a chat response using Server-Sent Events (SSE).
    
    The stream will emit events in the following format:
    - data: {"type": "token", "content": "..."}
    - data: {"type": "tool_call", "tool_name": "...", "tool_input": {...}}
    - data: {"type": "tool_result", "tool_name": "...", "content": "..."}
    - data: {"type": "complete", "content": "...", "message": {...}}
    - data: {"type": "error", "error": "..."}
    """
    user_id = user.get("id")
    
    if not user_id:
        raise HTTPException(status_code=401, detail="User ID required")
    
    # Check rate limit
    is_allowed, reason = await ChatRateLimiter.check_chat_limit(user_id)
    if not is_allowed:
        raise HTTPException(status_code=429, detail=reason)
    
    async def generate():
        """Generate SSE events from chat stream."""
        try:
            async for event in chat_service.stream_chat(
                user_id=user_id,
                persona_id=persona_id,
                user_message=chat_request.content,
                use_mock_tools=True  # Use mock tools for now
            ):
                # Convert StreamEvent to dict
                event_data = {
                    "type": event.type,
                }
                
                if event.content:
                    event_data["content"] = event.content
                if event.tool_name:
                    event_data["tool_name"] = event.tool_name
                if event.tool_input:
                    event_data["tool_input"] = event.tool_input
                if event.message:
                    event_data["message"] = {
                        "id": event.message.id,
                        "conversation_id": event.message.conversation_id,
                        "role": event.message.role,
                        "content": event.message.content,
                        "created_at": event.message.created_at.isoformat()
                    }
                if event.error:
                    event_data["error"] = event.error
                
                yield {
                    "event": event.type,
                    "data": json.dumps(event_data)
                }
                
            # Record usage for rate limiting
            await ChatRateLimiter.record_chat_usage(user_id, estimated_tokens=500)
            
        except Exception as e:
            logger.error(f"Stream error: {e}", exc_info=True)
            yield {
                "event": "error",
                "data": json.dumps({"type": "error", "error": str(e)})
            }
    
    return EventSourceResponse(generate())


@router.get("/history/{persona_id}", response_model=ChatHistoryResponse)
async def get_chat_history(
    persona_id: str,
    request: Request,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    user: dict = Depends(get_telegram_user)
):
    """
    Get chat history for a specific persona.
    
    Returns the conversation and messages between the user and persona.
    """
    user_id = user.get("id")
    
    if not user_id:
        raise HTTPException(status_code=401, detail="User ID required")
    
    try:
        result = await chat_service.get_chat_history(
            user_id=user_id,
            persona_id=persona_id,
            limit=limit,
            offset=offset
        )
        
        # Convert to response models
        conversation = None
        if result["conversation"]:
            conv = result["conversation"]
            conversation = ConversationResponse(
                id=conv["id"],
                user_id=conv["user_id"],
                persona_id=conv["character_id"],
                created_at=conv["created_at"],
                updated_at=conv["updated_at"],
                message_count=conv.get("message_count", 0)
            )
        
        messages = [
            MessageResponse(
                id=msg["id"],
                conversation_id=msg["conversation_id"],
                role=msg["role"],
                content=msg["content"],
                created_at=msg["created_at"],
                tool_name=msg.get("tool_name"),
                tool_input=msg.get("tool_input"),
                tool_output=msg.get("tool_output")
            )
            for msg in result["messages"]
        ]
        
        return ChatHistoryResponse(
            conversation=conversation,
            messages=messages,
            has_more=result["has_more"]
        )
        
    except Exception as e:
        logger.error(f"Failed to get chat history: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch chat history")


@router.delete("/history/{persona_id}")
async def clear_chat_history(
    persona_id: str,
    request: Request,
    user: dict = Depends(get_telegram_user)
):
    """
    Clear chat history for a specific persona.
    
    This permanently deletes all messages in the conversation.
    """
    user_id = user.get("id")
    
    if not user_id:
        raise HTTPException(status_code=401, detail="User ID required")
    
    try:
        success = await chat_service.clear_chat_history(
            user_id=user_id,
            persona_id=persona_id
        )
        
        if success:
            return {"status": "success", "message": "Chat history cleared"}
        else:
            raise HTTPException(status_code=500, detail="Failed to clear chat history")
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to clear chat history: {e}")
        raise HTTPException(status_code=500, detail="Failed to clear chat history")


# Non-authenticated endpoint for testing
@router.post("/test/stream/{persona_id}")
async def test_stream_chat(
    persona_id: str,
    chat_request: ChatRequest,
    request: Request
):
    """
    Test endpoint for streaming chat (no auth required).
    For development/testing purposes only.
    """
    # Use a mock user ID for testing
    test_user_id = 12345
    
    async def generate():
        try:
            async for event in chat_service.stream_chat(
                user_id=test_user_id,
                persona_id=persona_id,
                user_message=chat_request.content,
                use_mock_tools=True
            ):
                event_data = {"type": event.type}
                
                if event.content:
                    event_data["content"] = event.content
                if event.tool_name:
                    event_data["tool_name"] = event.tool_name
                if event.error:
                    event_data["error"] = event.error
                
                yield {
                    "event": event.type,
                    "data": json.dumps(event_data)
                }
                
        except Exception as e:
            logger.error(f"Test stream error: {e}", exc_info=True)
            yield {
                "event": "error",
                "data": json.dumps({"type": "error", "error": str(e)})
            }
    
    return EventSourceResponse(generate())


# Test endpoint for getting chat history (no auth required)
@router.get("/test/history/{persona_id}")
async def test_get_chat_history(
    persona_id: str,
    request: Request,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0)
):
    """
    Test endpoint for fetching chat history (no auth required).
    For development/testing purposes only.
    """
    test_user_id = 12345
    
    try:
        result = await chat_service.get_chat_history(
            user_id=test_user_id,
            persona_id=persona_id,
            limit=limit,
            offset=offset
        )
        
        # Convert to response format
        conversation = None
        if result["conversation"]:
            conv = result["conversation"]
            conversation = {
                "id": conv["id"],
                "user_id": conv["user_id"],
                "persona_id": conv["character_id"],
                "created_at": conv["created_at"].isoformat() if hasattr(conv["created_at"], 'isoformat') else conv["created_at"],
                "updated_at": conv["updated_at"].isoformat() if hasattr(conv["updated_at"], 'isoformat') else conv["updated_at"],
                "message_count": conv.get("message_count", 0)
            }
        
        messages = [
            {
                "id": msg["id"],
                "conversation_id": msg["conversation_id"],
                "role": msg["role"],
                "content": msg["content"],
                "created_at": msg["created_at"].isoformat() if hasattr(msg["created_at"], 'isoformat') else msg["created_at"],
            }
            for msg in result["messages"]
        ]
        
        return {
            "conversation": conversation,
            "messages": messages,
            "has_more": result["has_more"]
        }
        
    except Exception as e:
        logger.error(f"Test get history error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


# Test endpoint for clearing chat history (no auth required)
@router.delete("/test/history/{persona_id}")
async def test_clear_chat_history(
    persona_id: str,
    request: Request
):
    """
    Test endpoint for clearing chat history (no auth required).
    For development/testing purposes only.
    """
    test_user_id = 12345
    
    try:
        success = await chat_service.clear_chat_history(
            user_id=test_user_id,
            persona_id=persona_id
        )
        
        if success:
            return {"status": "success", "message": "Chat history cleared"}
        else:
            raise HTTPException(status_code=500, detail="Failed to clear chat history")
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Test clear history error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))

