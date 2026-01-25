"""
Tool Schemas for LLM Function Calling
"""
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


class ToolResult(BaseModel):
    """Schema for tool execution result."""
    tool_name: str
    success: bool
    result: Optional[Any] = None
    error: Optional[str] = None


class ToolParameter(BaseModel):
    """Schema for a tool parameter."""
    name: str
    type: str
    description: str
    required: bool = True
    enum: Optional[List[str]] = None
    default: Optional[Any] = None


class ToolSchema(BaseModel):
    """Schema for tool definition (for LLM function calling)."""
    name: str
    description: str
    parameters: List[ToolParameter] = Field(default_factory=list)
    
    def to_openai_function(self) -> dict:
        """Convert to OpenAI function calling format."""
        properties = {}
        required = []
        
        for param in self.parameters:
            prop = {
                "type": param.type,
                "description": param.description
            }
            if param.enum:
                prop["enum"] = param.enum
            if param.default is not None:
                prop["default"] = param.default
            
            properties[param.name] = prop
            
            if param.required:
                required.append(param.name)
        
        return {
            "type": "function",
            "function": {
                "name": self.name,
                "description": self.description,
                "parameters": {
                    "type": "object",
                    "properties": properties,
                    "required": required
                }
            }
        }


# Predefined tool schemas for personas
ATLAS_TOOLS = [
    ToolSchema(
        name="search_flights",
        description="Search for available flights between two cities",
        parameters=[
            ToolParameter(name="origin", type="string", description="Departure city or airport code"),
            ToolParameter(name="destination", type="string", description="Arrival city or airport code"),
            ToolParameter(name="date", type="string", description="Travel date in YYYY-MM-DD format"),
            ToolParameter(name="passengers", type="integer", description="Number of passengers", default=1),
        ]
    ),
    ToolSchema(
        name="search_hotels",
        description="Search for hotels in a specified location",
        parameters=[
            ToolParameter(name="location", type="string", description="City or area to search"),
            ToolParameter(name="check_in", type="string", description="Check-in date in YYYY-MM-DD format"),
            ToolParameter(name="check_out", type="string", description="Check-out date in YYYY-MM-DD format"),
            ToolParameter(name="guests", type="integer", description="Number of guests", default=2),
        ]
    ),
    ToolSchema(
        name="get_travel_recommendations",
        description="Get personalized travel recommendations for a destination",
        parameters=[
            ToolParameter(name="destination", type="string", description="City or country to get recommendations for"),
            ToolParameter(
                name="category", 
                type="string", 
                description="Type of recommendations",
                enum=["attractions", "restaurants", "activities", "hidden_gems"]
            ),
        ]
    ),
]

FOODY_TOOLS = [
    ToolSchema(
        name="search_restaurants",
        description="Search for restaurants based on cuisine and location",
        parameters=[
            ToolParameter(name="location", type="string", description="City or area to search"),
            ToolParameter(name="cuisine", type="string", description="Type of cuisine", required=False),
            ToolParameter(
                name="price_range", 
                type="string", 
                description="Price range filter",
                enum=["$", "$$", "$$$", "$$$$"],
                required=False
            ),
        ]
    ),
    ToolSchema(
        name="get_recipe",
        description="Get a recipe for a specific dish",
        parameters=[
            ToolParameter(name="dish_name", type="string", description="Name of the dish to get recipe for"),
            ToolParameter(
                name="dietary", 
                type="string", 
                description="Dietary restrictions",
                enum=["vegetarian", "vegan", "gluten-free", "none"],
                default="none"
            ),
        ]
    ),
]

CINEMAX_TOOLS = [
    ToolSchema(
        name="search_movies",
        description="Search for movies based on genre or title",
        parameters=[
            ToolParameter(name="query", type="string", description="Search query (title, actor, or keyword)"),
            ToolParameter(
                name="genre", 
                type="string", 
                description="Movie genre filter",
                enum=["action", "comedy", "drama", "horror", "sci-fi", "romance", "thriller"],
                required=False
            ),
        ]
    ),
    ToolSchema(
        name="get_movie_details",
        description="Get detailed information about a specific movie",
        parameters=[
            ToolParameter(name="movie_id", type="string", description="Movie ID or title"),
        ]
    ),
    ToolSchema(
        name="get_recommendations",
        description="Get movie recommendations based on user preferences",
        parameters=[
            ToolParameter(name="liked_movies", type="string", description="Comma-separated list of liked movie titles"),
            ToolParameter(
                name="mood", 
                type="string", 
                description="Current mood for recommendations",
                enum=["happy", "sad", "excited", "relaxed", "adventurous"],
                required=False
            ),
        ]
    ),
]

# Tool registry by persona type
TOOL_REGISTRY = {
    "travel": ATLAS_TOOLS,
    "food": FOODY_TOOLS,
    "movies": CINEMAX_TOOLS,
    "general": [],  # General personas don't have tools
}


def get_tools_for_persona(character_type: str) -> List[ToolSchema]:
    """Get tool schemas for a persona type."""
    return TOOL_REGISTRY.get(character_type, [])
