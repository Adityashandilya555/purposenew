"""
Tool Service - Executes tools (mock or real via n8n webhooks)
"""
import re
import json
import httpx
import logging
from typing import Dict, Any, Optional

from tenacity import retry, stop_after_attempt, wait_exponential

from app.repositories.tool_repo import tool_repo
from app.config import get_settings
from app.schemas.tools import ToolResult

logger = logging.getLogger(__name__)


class ToolService:
    """
    Executes tools requested by the LLM.
    
    Supports two modes:
    1. Mock mode (is_mock=True): Returns mock_response_template with variable substitution
    2. Live mode (is_mock=False): Calls n8n webhook URL
    """
    
    def __init__(self):
        self.settings = get_settings()
        self.http_client = httpx.AsyncClient(timeout=30.0)
    
    async def execute_tool(
        self,
        tool_name: str,
        arguments: Dict[str, Any],
        user_id: Optional[int] = None
    ) -> ToolResult:
        """
        Execute a tool and return the result.
        
        Fetches tool configuration from database and executes either:
        - Mock response using template substitution
        - Real webhook call to n8n
        
        Args:
            tool_name: Name of the tool to execute (e.g., 'search_hotels')
            arguments: Parameters extracted by the LLM (e.g., {'location': 'Tokyo'})
            user_id: Optional user ID for context
            
        Returns:
            ToolResult with success status and result/error
        """
        logger.info(f"Executing tool: {tool_name} with args: {arguments}")
        
        # Fetch tool configuration from database
        tool = await tool_repo.get_tool_by_name(tool_name)
        
        if not tool:
            logger.warning(f"Tool not found: {tool_name}")
            return ToolResult(
                tool_name=tool_name,
                success=False,
                error=f"Tool '{tool_name}' not found or inactive."
            )
        
        try:
            if tool.get("is_mock", True):
                # Use mock response template
                result = self._execute_mock(tool, arguments)
                return ToolResult(
                    tool_name=tool_name,
                    success=True,
                    result=result
                )
            else:
                # Call real webhook
                return await self._execute_webhook(tool, arguments, user_id)
            
        except Exception as e:
            logger.error(f"Tool execution failed for {tool_name}: {e}")
            return ToolResult(
                tool_name=tool_name,
                success=False,
                error=f"Failed to execute {tool_name}: {str(e)}"
            )
    
    def _execute_mock(
        self,
        tool: Dict[str, Any],
        tool_input: Dict[str, Any]
    ) -> str:
        """
        Execute a mock tool by substituting variables in the template.
        
        Replaces {{variable_name}} placeholders with actual input values.
        """
        template = tool.get("mock_response_template", "")
        
        if not template:
            return f"[Mock] {tool['name']} executed with: {json.dumps(tool_input)}"
        
        # Substitute {{placeholders}} with actual values
        result = template
        for key, value in tool_input.items():
            placeholder = "{{" + key + "}}"
            result = result.replace(placeholder, str(value) if value else "[not specified]")
        
        # Clean up any remaining placeholders
        result = re.sub(r'\{\{[^}]+\}\}', '[not specified]', result)
        
        return result
    
    @retry(
        stop=stop_after_attempt(2),
        wait=wait_exponential(multiplier=1, min=1, max=4)
    )
    async def _execute_webhook(
        self,
        tool: Dict[str, Any],
        tool_input: Dict[str, Any],
        user_id: Optional[int] = None
    ) -> ToolResult:
        """
        Execute a real tool by calling the n8n webhook.
        
        The webhook should return a JSON response with a 'result' field.
        """
        webhook_url = tool.get("webhook_url")
        
        if not webhook_url:
            # Fall back to base URL + tool name pattern
            webhook_url = f"{self.settings.n8n_webhook_base_url.rstrip('/')}/{tool['name']}"
        
        logger.info(f"Calling webhook: {webhook_url}")
        
        payload = {
            "tool_name": tool["name"],
            "tool_input": tool_input,
            "user_id": user_id
        }
        
        try:
            response = await self.http_client.post(
                webhook_url,
                json=payload,
                headers={"Content-Type": "application/json"}
            )
            
            response.raise_for_status()
            
            data = response.json()
            
            # Extract result from response
            if isinstance(data, dict):
                result = data.get("result", data)
            else:
                result = data
            
            return ToolResult(
                tool_name=tool["name"],
                success=True,
                result=result
            )
            
        except httpx.HTTPStatusError as e:
            error_msg = f"HTTP {e.response.status_code}: {e.response.text}"
            logger.error(f"Webhook failed for {tool['name']}: {error_msg}")
            return ToolResult(
                tool_name=tool["name"],
                success=False,
                error=error_msg
            )
            
        except httpx.TimeoutException:
            error_msg = f"Webhook timed out for {tool['name']}"
            logger.error(error_msg)
            return ToolResult(
                tool_name=tool["name"],
                success=False,
                error=error_msg
            )
    
    async def execute_tool_mock(
        self,
        tool_name: str,
        arguments: Dict[str, Any]
    ) -> ToolResult:
        """
        Execute tool using mock mode (database-driven).
        
        This method fetches the tool from the database and uses its
        mock_response_template if available. Falls back to hardcoded
        mock data for backward compatibility.
        """
        logger.info(f"[MOCK] Executing tool {tool_name}")
        
        # First, try to get from database
        tool = await tool_repo.get_tool_by_name(tool_name)
        
        if tool and tool.get("mock_response_template"):
            result = self._execute_mock(tool, arguments)
            return ToolResult(
                tool_name=tool_name,
                success=True,
                result=result
            )
        
        # Fallback to hardcoded mock results for backward compatibility
        mock_results = {
            "search_flights": {
                "flights": [
                    {"airline": "indigo", "price": 4500, "departure": "10:00", "arrival": "12:30"},
                    {"airline": "Air India", "price": 5200, "departure": "14:15", "arrival": "16:45"},
                ],
                "currency": "INR"
            },
            "search_hotels": {
                "hotels": [
                    {"name": "Taj Palace", "rating": 4.5, "price_per_night": 8500},
                    {"name": "Oberoi", "rating": 4.8, "price_per_night": 12000},
                ],
                "currency": "INR"
            },
            "get_travel_recommendations": {
                "recommendations": [
                    {"name": "Red Fort", "category": "attractions", "rating": 4.6},
                    {"name": "India Gate", "category": "attractions", "rating": 4.7},
                ]
            },
            "search_restaurants": {
                "restaurants": [
                    {"name": "Bukhara", "cuisine": "North Indian", "rating": 4.7, "price": "$$$"},
                    {"name": "Indian Accent", "cuisine": "Modern Indian", "rating": 4.8, "price": "$$$$"},
                ]
            },
            "get_recipe": {
                "name": arguments.get("dish_name", "Butter Chicken"),
                "prep_time": "30 mins",
                "ingredients": ["chicken", "butter", "tomatoes", "cream", "spices"],
                "steps": ["Marinate chicken", "Cook in tandoor style", "Prepare gravy", "Combine"]
            },
            "search_movies": {
                "movies": [
                    {"title": "Inception", "year": 2010, "rating": 8.8, "genre": "Sci-Fi"},
                    {"title": "Interstellar", "year": 2014, "rating": 8.6, "genre": "Sci-Fi"},
                ]
            },
            "get_movie_details": {
                "title": "Inception",
                "director": "Christopher Nolan",
                "cast": ["Leonardo DiCaprio", "Marion Cotillard"],
                "plot": "A thief who steals corporate secrets through dream-sharing technology..."
            },
            "get_recommendations": {
                "recommendations": [
                    {"title": "The Dark Knight", "reason": "Same director, similar themes"},
                    {"title": "Memento", "reason": "Mind-bending narrative by Nolan"},
                ]
            }
        }
        
        if tool_name in mock_results:
            return ToolResult(
                tool_name=tool_name,
                success=True,
                result=mock_results[tool_name]
            )
        
        return ToolResult(
            tool_name=tool_name,
            success=False,
            error=f"Unknown tool: {tool_name}"
        )
    
    def format_tool_result_for_llm(self, result: ToolResult) -> str:
        """Format tool result as a string for LLM context."""
        if result.success:
            if isinstance(result.result, str):
                return f"Tool '{result.tool_name}' returned:\n{result.result}"
            else:
                return f"Tool '{result.tool_name}' returned:\n```json\n{json.dumps(result.result, indent=2)}\n```"
        else:
            return f"Tool '{result.tool_name}' failed: {result.error}"
    
    async def close(self):
        """Close the HTTP client."""
        await self.http_client.aclose()


# Singleton instance
tool_service = ToolService()
