"""
Tool Repository - Database access for tools and character-tool mappings
"""
from typing import List, Optional, Dict, Any
from app.db.supabase import supabase_client
import logging

logger = logging.getLogger(__name__)


class ToolRepository:
    TABLE_NAME = "tools"
    CHARACTER_TOOLS_TABLE = "character_tools"
    
    @staticmethod
    async def get_tools_for_character(character_id: str) -> List[Dict[str, Any]]:
        """
        Get all active tools linked to a character, ordered by priority.
        Returns tools with their full definitions for LLM function calling.
        """
        try:
            # Query character_tools joined with tools
            response = supabase_client.table(ToolRepository.CHARACTER_TOOLS_TABLE)\
                .select("priority, tools(*)")\
                .eq("character_id", character_id)\
                .order("priority")\
                .execute()
            
            if not response.data:
                logger.info(f"No tools found for character: {character_id}")
                return []
            
            # Extract and filter active tools
            tools = []
            for item in response.data:
                tool_data = item.get("tools")
                if tool_data and tool_data.get("is_active", True):
                    tools.append(tool_data)
            
            logger.debug(f"Found {len(tools)} tools for character {character_id}")
            return tools
            
        except Exception as e:
            logger.error(f"Error fetching tools for character {character_id}: {e}")
            return []
    
    @staticmethod
    async def get_tool_by_name(tool_name: str) -> Optional[Dict[str, Any]]:
        """Get a specific tool by its name."""
        try:
            response = supabase_client.table(ToolRepository.TABLE_NAME)\
                .select("*")\
                .eq("name", tool_name)\
                .eq("is_active", True)\
                .single()\
                .execute()
            
            return response.data
            
        except Exception as e:
            logger.error(f"Error fetching tool {tool_name}: {e}")
            return None
    
    @staticmethod
    def convert_to_openai_function(tool: Dict[str, Any]) -> Dict[str, Any]:
        """
        Convert database tool definition to OpenAI function calling format.
        This format is compatible with Groq's function calling.
        """
        return {
            "type": "function",
            "function": {
                "name": tool["name"],
                "description": tool["description"],
                "parameters": tool.get("parameters", {})
            }
        }


# Singleton instance
tool_repo = ToolRepository()
