"""
Persona Repository
Database operations for persona/character management
"""
import logging
from typing import List, Optional

from app.db.supabase import supabase_client
from app.core.exceptions import NotFoundError, DatabaseError

logger = logging.getLogger(__name__)


class PersonaRepository:
    """Repository for persona/character database operations."""
    
    TABLE_NAME = "characters"
    
    @staticmethod
    async def get_all_active() -> List[dict]:
        """Get all active personas ordered by name."""
        try:
            # Query using actual database column names
            response = supabase_client.table(PersonaRepository.TABLE_NAME)\
                .select("id, name, description, avatar_url, character_type, traits, is_active, greeting_message")\
                .eq("is_active", True)\
                .order("name")\
                .execute()
            
            # Map database fields to expected frontend fields
            personas = []
            for row in (response.data or []):
                personas.append({
                    "id": row.get("id"),
                    "name": row.get("name"),
                    "tagline": row.get("greeting_message") or row.get("description", "")[:100] if row.get("description") else "Chat with me!",
                    "description": row.get("description"),
                    "image_url": row.get("avatar_url"),
                    "character_type": row.get("character_type", "general"),
                    "traits": row.get("traits", []),
                    "is_active": row.get("is_active", True),
                    "display_order": 0  # Not in DB, default to 0
                })
            
            return personas
            
        except Exception as e:
            logger.error(f"Failed to fetch personas: {e}")
            raise DatabaseError("fetch personas", str(e))
    
    @staticmethod
    async def get_by_id(persona_id: str) -> Optional[dict]:
        """Get a persona by ID."""
        try:
            response = supabase_client.table(PersonaRepository.TABLE_NAME)\
                .select("id, name, description, avatar_url, character_type, traits, is_active, greeting_message, system_prompt")\
                .eq("id", persona_id)\
                .single()\
                .execute()
            
            if not response.data:
                return None
            
            row = response.data
            # Map database fields to expected frontend fields
            return {
                "id": row.get("id"),
                "name": row.get("name"),
                "tagline": row.get("greeting_message") or row.get("description", "")[:100] if row.get("description") else "Chat with me!",
                "description": row.get("description"),
                "image_url": row.get("avatar_url"),
                "character_type": row.get("character_type", "general"),
                "traits": row.get("traits", []),
                "is_active": row.get("is_active", True),
                "display_order": 0,
                "system_prompt": row.get("system_prompt", "You are a helpful assistant.")
            }
            
        except Exception as e:
            if "PGRST116" in str(e):  # No rows found
                return None
            logger.error(f"Failed to fetch persona {persona_id}: {e}")
            raise DatabaseError("fetch persona", str(e))
    
    @staticmethod
    async def get_by_id_or_raise(persona_id: str) -> dict:
        """Get a persona by ID or raise NotFoundError."""
        persona = await PersonaRepository.get_by_id(persona_id)
        if not persona:
            raise NotFoundError("Persona", persona_id)
        return persona
    
    @staticmethod
    async def get_system_prompt(persona_id: str) -> str:
        """Get the system prompt for a persona."""
        try:
            response = supabase_client.table(PersonaRepository.TABLE_NAME)\
                .select("system_prompt")\
                .eq("id", persona_id)\
                .single()\
                .execute()
            
            if not response.data:
                raise NotFoundError("Persona", persona_id)
            
            return response.data.get("system_prompt", "")
            
        except NotFoundError:
            raise
        except Exception as e:
            logger.error(f"Failed to fetch system prompt for {persona_id}: {e}")
            raise DatabaseError("fetch system prompt", str(e))
    
    @staticmethod
    async def get_enabled_tools(persona_id: str) -> List[str]:
        """Get enabled tools for a persona."""
        try:
            response = supabase_client.table(PersonaRepository.TABLE_NAME)\
                .select("enabled_tools")\
                .eq("id", persona_id)\
                .single()\
                .execute()
            
            if not response.data:
                return []
            
            return response.data.get("enabled_tools", [])
            
        except Exception as e:
            logger.error(f"Failed to fetch enabled tools for {persona_id}: {e}")
            return []


# Singleton instance
persona_repo = PersonaRepository()
