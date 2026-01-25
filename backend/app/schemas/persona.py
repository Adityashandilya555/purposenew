"""
Persona Pydantic Schemas
"""
from typing import Optional, List
from pydantic import BaseModel, Field
from datetime import datetime


class PersonaBase(BaseModel):
    """Base persona schema."""
    name: str = Field(..., min_length=1, max_length=100)
    tagline: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    image_url: Optional[str] = None
    character_type: str = Field(default="general")
    traits: List[str] = Field(default_factory=list)


class PersonaCreate(PersonaBase):
    """Schema for creating a persona."""
    system_prompt: str
    enabled_tools: List[str] = Field(default_factory=list)


class PersonaUpdate(BaseModel):
    """Schema for updating a persona."""
    name: Optional[str] = None
    tagline: Optional[str] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    traits: Optional[List[str]] = None
    is_active: Optional[bool] = None


class PersonaResponse(PersonaBase):
    """Persona response schema (public-facing)."""
    id: str
    is_active: bool = True
    display_order: int = 0
    
    class Config:
        from_attributes = True


class PersonaListResponse(BaseModel):
    """Response for list of personas."""
    personas: List[PersonaResponse]
    total: int
