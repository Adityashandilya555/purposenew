"""
Chat Service
Orchestrates chat flow: context management, LLM calls, tool execution
"""
import logging
from typing import AsyncGenerator, Dict, Any, Optional, List

from app.config import get_settings
from app.repositories.persona_repo import persona_repo
from app.repositories.conversation_repo import conversation_repo
from app.repositories.message_repo import message_repo
from app.repositories.tool_repo import tool_repo
from app.services.llm_service import llm_service
from app.services.context_service import context_service
from app.services.tool_service import tool_service
from app.schemas.chat import MessageResponse, StreamEvent
from app.schemas.tools import get_tools_for_persona, ToolSchema

logger = logging.getLogger(__name__)


class ChatService:
    """
    Orchestrates the chat flow:
    1. Get/create conversation
    2. Load context from cache/DB
    3. Stream LLM response with tool handling
    4. Persist messages
    """
    
    def __init__(self):
        self.settings = get_settings()
    
    async def stream_chat(
        self,
        user_id: int,
        persona_id: str,
        user_message: str,
        use_mock_tools: bool = True
    ) -> AsyncGenerator[StreamEvent, None]:
        """
        Stream a chat response with tool support.
        
        Yields StreamEvent objects for:
        - token: New token from LLM
        - tool_call: Tool is being called
        - tool_result: Tool execution result
        - complete: Final message
        - error: Error occurred
        """
        try:
            # 1. Get persona details
            persona = await persona_repo.get_by_id_or_raise(persona_id)
            system_prompt = persona.get("system_prompt", "You are a helpful assistant.")
            character_type = persona.get("character_type", "general")
            
            # 2. Get or create conversation
            conversation = await conversation_repo.get_or_create(user_id, persona_id)
            conversation_id = conversation["id"]
            
            # 3. Save user message to DB
            user_msg = await message_repo.create(
                conversation_id=conversation_id,
                role="user",
                content=user_message
            )
            
            # 4. Add to context cache
            await context_service.add_message(conversation_id, "user", user_message)
            
            # 5. Get conversation context
            context = await context_service.get_context(conversation_id)
            
            # 6. Get tools for this persona - first try database, then fallback to hardcoded
            tools = await self._get_tools_for_persona(persona_id, character_type)
            
            # 7. Stream LLM response
            full_response = ""
            tool_calls_made = []
            
            async for event in llm_service.stream_chat(
                messages=context,
                system_prompt=system_prompt,
                tools=tools if tools else None
            ):
                if event["type"] == "token":
                    full_response += event.get("content", "")
                    yield StreamEvent(type="token", content=event.get("content", ""))
                
                elif event["type"] == "tool_call":
                    tool_name = event["name"]
                    tool_args = event["arguments"]
                    
                    yield StreamEvent(
                        type="tool_call",
                        tool_name=tool_name,
                        tool_input=tool_args
                    )
                    
                    # Execute tool
                    if use_mock_tools:
                        result = await tool_service.execute_tool_mock(tool_name, tool_args)
                    else:
                        result = await tool_service.execute_tool(tool_name, tool_args, user_id)
                    
                    tool_calls_made.append({
                        "name": tool_name,
                        "input": tool_args,
                        "result": result
                    })
                    
                    # Format result for display
                    result_text = tool_service.format_tool_result_for_llm(result)
                    
                    yield StreamEvent(
                        type="tool_result",
                        tool_name=tool_name,
                        content=result_text
                    )
                    
                    # If tool was called, we need to continue the conversation
                    # with the tool result as context
                    if result.success:
                        # Add tool result to context and get follow-up response
                        context.append({
                            "role": "assistant",
                            "content": f"[Called tool: {tool_name}]"
                        })
                        context.append({
                            "role": "user",
                            "content": f"Tool result: {result_text}"
                        })
                        
                        # Get follow-up response
                        async for follow_up_event in llm_service.stream_chat(
                            messages=context,
                            system_prompt=system_prompt,
                            tools=None  # No tools for follow-up
                        ):
                            if follow_up_event["type"] == "token":
                                full_response += follow_up_event.get("content", "")
                                yield StreamEvent(type="token", content=follow_up_event.get("content", ""))
                
                elif event["type"] == "error":
                    yield StreamEvent(type="error", error=event.get("error", "Unknown error"))
                    return
            
            # 8. Save assistant response to DB
            if full_response:
                # If tools were called, include tool info
                tool_name = tool_calls_made[0]["name"] if tool_calls_made else None
                tool_input = tool_calls_made[0]["input"] if tool_calls_made else None
                tool_output = str(tool_calls_made[0]["result"].result) if tool_calls_made else None
                
                assistant_msg = await message_repo.create(
                    conversation_id=conversation_id,
                    role="persona",
                    content=full_response,
                    tool_name=tool_name,
                    tool_input=tool_input,
                    tool_output=tool_output
                )
                
                # Update context cache
                await context_service.add_message(conversation_id, "persona", full_response)
                
                # Update conversation stats
                await conversation_repo.increment_message_count(conversation_id)
                await conversation_repo.increment_message_count(conversation_id)
                
                # Yield complete event with full message
                yield StreamEvent(
                    type="complete",
                    content=full_response,
                    message=MessageResponse(
                        id=assistant_msg["id"],
                        conversation_id=conversation_id,
                        role="persona",
                        content=full_response,
                        created_at=assistant_msg["created_at"]
                    )
                )
            
        except Exception as e:
            logger.error(f"Chat error: {e}", exc_info=True)
            yield StreamEvent(type="error", error=str(e))
    
    async def _get_tools_for_persona(
        self,
        persona_id: str,
        character_type: str
    ) -> Optional[List[Dict[str, Any]]]:
        """
        Get tools for a persona, first trying database then falling back to hardcoded.
        
        Args:
            persona_id: UUID of the persona
            character_type: Type of character (travel, food, movies, etc.)
            
        Returns:
            List of tools in OpenAI function calling format, or None if no tools
        """
        try:
            # Try to get tools from database
            tools_data = await tool_repo.get_tools_for_character(persona_id)
            
            if tools_data:
                # Convert database tools to OpenAI format
                return [tool_repo.convert_to_openai_function(t) for t in tools_data]
            
            # Fallback to hardcoded tools for backward compatibility
            logger.info(f"No database tools found for {persona_id}, using hardcoded fallback")
            hardcoded_tools = get_tools_for_persona(character_type)
            
            if hardcoded_tools:
                return [tool.to_openai_function() for tool in hardcoded_tools]
            
            return None
            
        except Exception as e:
            logger.error(f"Error fetching tools for persona {persona_id}: {e}")
            # Return hardcoded tools on error
            hardcoded_tools = get_tools_for_persona(character_type)
            if hardcoded_tools:
                return [tool.to_openai_function() for tool in hardcoded_tools]
            return None
    
    async def get_chat_history(
        self,
        user_id: int,
        persona_id: str,
        limit: int = 50,
        offset: int = 0
    ) -> Dict[str, Any]:
        """Get chat history for a user-persona conversation."""
        # Get or create conversation
        conversation = await conversation_repo.get_or_create(user_id, persona_id)
        conversation_id = conversation["id"]
        
        # Get messages
        messages = await message_repo.get_conversation_messages(
            conversation_id,
            limit=limit,
            offset=offset
        )
        
        # Check if there are more messages
        total_count = await message_repo.count_messages(conversation_id)
        has_more = (offset + limit) < total_count
        
        return {
            "conversation": conversation,
            "messages": messages,
            "has_more": has_more
        }
    
    async def clear_chat_history(
        self,
        user_id: int,
        persona_id: str
    ) -> bool:
        """Clear chat history for a user-persona conversation."""
        try:
            conversation = await conversation_repo.get_or_create(user_id, persona_id)
            conversation_id = conversation["id"]
            
            # Delete messages
            await message_repo.delete_conversation_messages(conversation_id)
            
            # Invalidate cache
            await context_service.invalidate_cache(conversation_id)
            
            return True
            
        except Exception as e:
            logger.error(f"Failed to clear chat history: {e}")
            return False


# Singleton instance
chat_service = ChatService()
