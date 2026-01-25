"""
Message Repository
Database operations for message management
"""
import logging
from typing import List, Optional
from datetime import datetime

from app.db.supabase import supabase_client
from app.core.exceptions import DatabaseError

logger = logging.getLogger(__name__)


class MessageRepository:
    """Repository for message database operations."""
    
    TABLE_NAME = "messages"
    
    @staticmethod
    async def create(
        conversation_id: str,
        role: str,
        content: str,
        tool_name: Optional[str] = None,
        tool_input: Optional[dict] = None,
        tool_output: Optional[str] = None
    ) -> dict:
        """Create a new message."""
        try:
            # Map 'persona' role to 'assistant' for database compatibility
            db_role = "assistant" if role == "persona" else role
            
            data = {
                "conversation_id": conversation_id,
                "role": db_role,
                "content": content,
            }
            
            if tool_name:
                data["tool_name"] = tool_name
            if tool_input:
                data["tool_input"] = tool_input
            if tool_output:
                data["tool_result"] = tool_output  # DB column is tool_result, not tool_output
            
            response = supabase_client.table(MessageRepository.TABLE_NAME)\
                .insert(data)\
                .execute()
            
            if not response.data:
                raise DatabaseError("create message", "No data returned")
            
            # Map back to frontend expected format
            result = response.data[0]
            result["role"] = "persona" if result.get("role") == "assistant" else result.get("role")
            if "tool_result" in result:
                result["tool_output"] = result.pop("tool_result")
            
            return result
            
        except Exception as e:
            logger.error(f"Failed to create message: {e}")
            raise DatabaseError("create message", str(e))
    
    @staticmethod
    async def get_conversation_messages(
        conversation_id: str,
        limit: int = 50,
        offset: int = 0
    ) -> List[dict]:
        """Get messages for a conversation, ordered by creation time."""
        try:
            response = supabase_client.table(MessageRepository.TABLE_NAME)\
                .select("*")\
                .eq("conversation_id", conversation_id)\
                .order("created_at", desc=False)\
                .range(offset, offset + limit - 1)\
                .execute()
            
            return response.data or []
            
        except Exception as e:
            logger.error(f"Failed to get messages for conversation {conversation_id}: {e}")
            raise DatabaseError("get messages", str(e))
    
    @staticmethod
    async def get_recent_messages(
        conversation_id: str,
        limit: int = 20
    ) -> List[dict]:
        """Get the most recent messages for context (ordered oldest first)."""
        try:
            # Get latest N messages
            response = supabase_client.table(MessageRepository.TABLE_NAME)\
                .select("*")\
                .eq("conversation_id", conversation_id)\
                .order("created_at", desc=True)\
                .limit(limit)\
                .execute()
            
            # Reverse to get oldest first
            messages = response.data or []
            return list(reversed(messages))
            
        except Exception as e:
            logger.error(f"Failed to get recent messages: {e}")
            raise DatabaseError("get recent messages", str(e))
    
    @staticmethod
    async def get_by_id(message_id: str) -> Optional[dict]:
        """Get a message by ID."""
        try:
            response = supabase_client.table(MessageRepository.TABLE_NAME)\
                .select("*")\
                .eq("id", message_id)\
                .single()\
                .execute()
            
            return response.data
            
        except Exception as e:
            if "PGRST116" in str(e):
                return None
            logger.error(f"Failed to get message {message_id}: {e}")
            raise DatabaseError("get message", str(e))
    
    @staticmethod
    async def count_messages(conversation_id: str) -> int:
        """Count messages in a conversation."""
        try:
            response = supabase_client.table(MessageRepository.TABLE_NAME)\
                .select("id", count="exact")\
                .eq("conversation_id", conversation_id)\
                .execute()
            
            return response.count or 0
            
        except Exception as e:
            logger.error(f"Failed to count messages: {e}")
            return 0
    
    @staticmethod
    async def delete_conversation_messages(conversation_id: str) -> int:
        """Delete all messages in a conversation."""
        try:
            response = supabase_client.table(MessageRepository.TABLE_NAME)\
                .delete()\
                .eq("conversation_id", conversation_id)\
                .execute()
            
            return len(response.data) if response.data else 0
            
        except Exception as e:
            logger.error(f"Failed to delete messages: {e}")
            raise DatabaseError("delete messages", str(e))


# Singleton instance
message_repo = MessageRepository()
