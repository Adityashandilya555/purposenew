"""
Conversation Repository
Database operations for conversation management
"""
import logging
from typing import Optional
from datetime import datetime

from app.db.supabase import supabase_client
from app.core.exceptions import DatabaseError

logger = logging.getLogger(__name__)


class ConversationRepository:
    """Repository for conversation database operations."""
    
    TABLE_NAME = "conversations"
    
    @staticmethod
    async def get_or_create(user_id: int, persona_id: str) -> dict:
        """
        Get existing conversation or create a new one.
        Each user has one conversation per persona.
        """
        try:
            # Convert user_id to string for database (DB uses text type)
            user_id_str = str(user_id)
            
            # Try to get existing conversation
            response = supabase_client.table(ConversationRepository.TABLE_NAME)\
                .select("*")\
                .eq("user_id", user_id_str)\
                .eq("character_id", persona_id)\
                .single()\
                .execute()
            
            return response.data
            
        except Exception as e:
            if "PGRST116" in str(e):  # No rows found - create new
                return await ConversationRepository.create(user_id, persona_id)
            logger.error(f"Failed to get conversation: {e}")
            raise DatabaseError("get conversation", str(e))
    
    @staticmethod
    async def create(user_id: int, persona_id: str) -> dict:
        """Create a new conversation."""
        try:
            # Convert user_id to string for database
            user_id_str = str(user_id)
            
            response = supabase_client.table(ConversationRepository.TABLE_NAME)\
                .insert({
                    "user_id": user_id_str,
                    "character_id": persona_id,
                    "message_count": 0
                })\
                .execute()
            
            if not response.data:
                raise DatabaseError("create conversation", "No data returned")
            
            return response.data[0]
            
        except Exception as e:
            logger.error(f"Failed to create conversation: {e}")
            raise DatabaseError("create conversation", str(e))
    
    @staticmethod
    async def get_by_id(conversation_id: str) -> Optional[dict]:
        """Get a conversation by ID."""
        try:
            response = supabase_client.table(ConversationRepository.TABLE_NAME)\
                .select("*")\
                .eq("id", conversation_id)\
                .single()\
                .execute()
            
            return response.data
            
        except Exception as e:
            if "PGRST116" in str(e):
                return None
            logger.error(f"Failed to get conversation {conversation_id}: {e}")
            raise DatabaseError("get conversation", str(e))
    
    @staticmethod
    async def increment_message_count(conversation_id: str) -> None:
        """Increment the message count for a conversation."""
        try:
            # Get current count
            current = await ConversationRepository.get_by_id(conversation_id)
            if current:
                new_count = current.get("message_count", 0) + 1
                supabase_client.table(ConversationRepository.TABLE_NAME)\
                    .update({
                        "message_count": new_count,
                        "updated_at": datetime.utcnow().isoformat(),
                        "last_message_at": datetime.utcnow().isoformat()
                    })\
                    .eq("id", conversation_id)\
                    .execute()
        except Exception as e:
            logger.error(f"Failed to increment message count: {e}")
            # Non-critical error, don't raise
    
    @staticmethod
    async def update_last_activity(conversation_id: str) -> None:
        """Update the last activity timestamp."""
        try:
            supabase_client.table(ConversationRepository.TABLE_NAME)\
                .update({"updated_at": datetime.utcnow().isoformat()})\
                .eq("id", conversation_id)\
                .execute()
        except Exception as e:
            logger.error(f"Failed to update last activity: {e}")


# Singleton instance
conversation_repo = ConversationRepository()
