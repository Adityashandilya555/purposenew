"""
LLM Service
Handles LLM inference with Groq (primary) and Gemini (fallback)
"""
import logging
from typing import List, Dict, Any, AsyncGenerator, Optional
import json

from groq import Groq, AsyncGroq
import google.generativeai as genai
from tenacity import retry, stop_after_attempt, wait_exponential

from app.config import get_settings
from app.core.exceptions import LLMError
from app.schemas.tools import ToolSchema

logger = logging.getLogger(__name__)


class LLMService:
    """Service for LLM inference with automatic fallback."""
    
    def __init__(self):
        self.settings = get_settings()
        
        # Initialize Groq client
        self.groq_client = AsyncGroq(api_key=self.settings.groq_api_key)
        
        # Initialize Gemini
        genai.configure(api_key=self.settings.gemini_api_key)
        self.gemini_model = genai.GenerativeModel(self.settings.gemini_model)
    
    async def stream_chat(
        self,
        messages: List[Dict[str, str]],
        system_prompt: str,
        tools: Optional[List[ToolSchema]] = None
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """
        Stream chat completion with tool support.
        
        Yields events:
        - {"type": "token", "content": "..."}
        - {"type": "tool_call", "name": "...", "arguments": {...}}
        - {"type": "complete", "content": "..."}
        - {"type": "error", "error": "..."}
        """
        try:
            # Try Groq first
            async for event in self._stream_groq(messages, system_prompt, tools):
                yield event
        except Exception as e:
            logger.warning(f"Groq failed, falling back to Gemini: {e}")
            
            try:
                async for event in self._stream_gemini(messages, system_prompt, tools):
                    yield event
            except Exception as gemini_error:
                logger.error(f"Gemini also failed: {gemini_error}")
                yield {"type": "error", "error": str(gemini_error)}
    
    async def _stream_groq(
        self,
        messages: List[Dict[str, str]],
        system_prompt: str,
        tools: Optional[List[ToolSchema]] = None
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """Stream from Groq API."""
        formatted_messages = [
            {"role": "system", "content": system_prompt}
        ] + messages
        
        # Prepare tool definitions if provided
        tool_defs = None
        if tools:
            tool_defs = []
            for tool in tools:
                if isinstance(tool, dict):
                    tool_defs.append(tool)
                elif hasattr(tool, "to_openai_function"):
                    tool_defs.append(tool.to_openai_function())
                else:
                    logger.warning(f"Skipping invalid tool definition: {tool}")
        
        stream = await self.groq_client.chat.completions.create(
            model=self.settings.groq_model,
            messages=formatted_messages,
            tools=tool_defs,
            stream=True,
            max_tokens=2048,
            temperature=0.7
        )
        
        full_content = ""
        tool_calls = []
        current_tool_call = None
        
        async for chunk in stream:
            delta = chunk.choices[0].delta if chunk.choices else None
            
            if not delta:
                continue
            
            # Handle content tokens
            if delta.content:
                full_content += delta.content
                yield {"type": "token", "content": delta.content}
            
            # Handle tool calls
            if delta.tool_calls:
                for tool_call in delta.tool_calls:
                    if tool_call.index is not None:
                        # Start of new tool call
                        if current_tool_call is None or tool_call.index != current_tool_call.get("index"):
                            if current_tool_call:
                                tool_calls.append(current_tool_call)
                            current_tool_call = {
                                "index": tool_call.index,
                                "id": tool_call.id or "",
                                "name": tool_call.function.name if tool_call.function else "",
                                "arguments": ""
                            }
                    
                    if tool_call.function:
                        if tool_call.function.name:
                            current_tool_call["name"] = tool_call.function.name
                        if tool_call.function.arguments:
                            current_tool_call["arguments"] += tool_call.function.arguments
        
        # Handle final tool call
        if current_tool_call:
            tool_calls.append(current_tool_call)
        
        # Yield tool calls
        for tc in tool_calls:
            try:
                args = json.loads(tc["arguments"]) if tc["arguments"] else {}
                yield {
                    "type": "tool_call",
                    "name": tc["name"],
                    "arguments": args
                }
            except json.JSONDecodeError:
                logger.error(f"Failed to parse tool arguments: {tc['arguments']}")
        
        yield {"type": "complete", "content": full_content}
    
    async def _stream_gemini(
        self,
        messages: List[Dict[str, str]],
        system_prompt: str,
        tools: Optional[List[ToolSchema]] = None
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """Stream from Gemini API (fallback)."""
        # Convert messages to Gemini format
        gemini_history = []
        
        for msg in messages:
            role = "user" if msg["role"] == "user" else "model"
            gemini_history.append({
                "role": role,
                "parts": [msg["content"]]
            })
        
        # Create chat with system prompt
        chat = self.gemini_model.start_chat(
            history=gemini_history[:-1] if gemini_history else []
        )
        
        # Send latest message with streaming
        last_message = gemini_history[-1]["parts"][0] if gemini_history else ""
        prompt_with_system = f"[System: {system_prompt}]\n\n{last_message}"
        
        full_content = ""
        
        # Note: Gemini async streaming is limited, using sync with yield
        response = await chat.send_message_async(prompt_with_system)
        
        # Gemini doesn't support true streaming in the same way
        # Return full response as single token
        full_content = response.text
        yield {"type": "token", "content": full_content}
        yield {"type": "complete", "content": full_content}
    
    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=1, max=10)
    )
    async def complete_single(
        self,
        prompt: str,
        system_prompt: str = ""
    ) -> str:
        """Non-streaming completion for simple queries."""
        try:
            response = await self.groq_client.chat.completions.create(
                model=self.settings.groq_model,
                messages=[
                    {"role": "system", "content": system_prompt} if system_prompt else None,
                    {"role": "user", "content": prompt}
                ],
                max_tokens=1024,
                temperature=0.7
            )
            return response.choices[0].message.content or ""
        except Exception as e:
            logger.warning(f"Groq single completion failed: {e}")
            
            # Fallback to Gemini
            response = await self.gemini_model.generate_content_async(
                f"[System: {system_prompt}]\n\n{prompt}" if system_prompt else prompt
            )
            return response.text


# Singleton instance
llm_service = LLMService()
