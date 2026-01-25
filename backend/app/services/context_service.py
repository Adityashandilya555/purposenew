"""
Context Service
Manages conversation context with Redis caching
"""
import logging
import json
from typing import List, Dict, Optional

from app.config import get_settings
from app.core.redis_client import redis_manager
from app.repositories.message_repo import message_repo

logger = logging.getLogger(__name__)


class ContextService:
    """Service for managing conversation context with caching."""
    
    def __init__(self):
        self.settings = get_settings()
    
    def _get_cache_key(self, conversation_id: str) -> str:
        """Generate Redis cache key for conversation context."""
        return f"context:{conversation_id}"
    
    async def get_context(
        self,
        conversation_id: str,
        max_messages: Optional[int] = None
    ) -> List[Dict[str, str]]:
        """
        Get conversation context, using cache if available.
        
        Returns list of messages in LLM format:
        [{"role": "user", "content": "..."}, {"role": "assistant", "content": "..."}]
        """
        max_msgs = max_messages or self.settings.max_context_messages
        cache_key = self._get_cache_key(conversation_id)
        
        try:
            # Try cache first
            cached = await redis_manager.get(cache_key)
            if cached:
                context = json.loads(cached)
                logger.debug(f"Cache hit for context {conversation_id}")
                return context[-max_msgs:]
            
        except Exception as e:
            logger.warning(f"Cache read failed: {e}")
        
        # Fetch from database
        messages = await message_repo.get_recent_messages(
            conversation_id, 
            limit=max_msgs
        )
        
        # Convert to LLM format
        context = []
        for msg in messages:
            role = "user" if msg["role"] == "user" else "assistant"
            
            # Include tool calls in content if present
            content = msg["content"]
            if msg.get("tool_name"):
                content = f"[Used tool: {msg['tool_name']}]\n{content}"
            
            context.append({
                "role": role,
                "content": content
            })
        
        # Update cache
        await self._update_cache(conversation_id, context)
        
        return context
    
    async def add_message(
        self,
        conversation_id: str,
        role: str,
        content: str
    ) -> None:
        """Add a message to the context cache."""
        cache_key = self._get_cache_key(conversation_id)
        
        try:
            # Get current context
            cached = await redis_manager.get(cache_key)
            context = json.loads(cached) if cached else []
            
            # Add new message
            llm_role = "user" if role == "user" else "assistant"
            context.append({"role": llm_role, "content": content})
            
            # Trim to max size
            max_msgs = self.settings.max_context_messages
            if len(context) > max_msgs:
                context = context[-max_msgs:]
            
            # Update cache
            await self._update_cache(conversation_id, context)
            
        except Exception as e:
            logger.warning(f"Failed to add message to cache: {e}")
    
    async def _update_cache(
        self,
        conversation_id: str,
        context: List[Dict[str, str]]
    ) -> None:
        """Update the context cache."""
        cache_key = self._get_cache_key(conversation_id)
        
        try:
            await redis_manager.set(
                cache_key,
                json.dumps(context),
                ex=self.settings.context_ttl_seconds
            )
            logger.debug(f"Updated cache for {conversation_id}")
            
        except Exception as e:
            logger.warning(f"Failed to update cache: {e}")
    
    async def invalidate_cache(self, conversation_id: str) -> None:
        """Invalidate the context cache for a conversation."""
        cache_key = self._get_cache_key(conversation_id)
        
        try:
            await redis_manager.delete(cache_key)
            logger.debug(f"Invalidated cache for {conversation_id}")
            
        except Exception as e:
            logger.warning(f"Failed to invalidate cache: {e}")
    
    async def get_summary(self, conversation_id: str) -> Optional[str]:
        """Get cached conversation summary if available."""
        summary_key = f"summary:{conversation_id}"
        
        try:
            return await redis_manager.get(summary_key)
        except Exception as e:
            logger.warning(f"Failed to get summary: {e}")
            return None
    
    async def set_summary(self, conversation_id: str, summary: str) -> None:
        """Cache a conversation summary."""
        summary_key = f"summary:{conversation_id}"
        
        try:
            await redis_manager.set(
                summary_key,
                summary,
                ex=self.settings.context_ttl_seconds * 2  # Longer TTL for summaries
            )
        except Exception as e:
            logger.warning(f"Failed to cache summary: {e}")


# Singleton instance
context_service = ContextService()
