"""
Persona Routes
API endpoints for persona management
"""
import logging
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Request

from app.repositories.persona_repo import persona_repo
from app.schemas.persona import PersonaResponse, PersonaListResponse
from app.api.middleware.telegram_auth import get_telegram_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/personas")


@router.get("", response_model=PersonaListResponse)
async def list_personas(request: Request):
    """
    Get all active personas.
    
    Returns a list of personas that are available for chat.
    This endpoint is public (no auth required) for better UX on initial load.
    """
    try:
        personas = await persona_repo.get_all_active()
        
        # Convert to response model
        persona_responses = [
            PersonaResponse(
                id=p["id"],
                name=p["name"],
                tagline=p["tagline"],
                description=p.get("description"),
                image_url=p.get("image_url"),
                character_type=p.get("character_type", "general"),
                traits=p.get("traits", []),
                is_active=p.get("is_active", True),
                display_order=p.get("display_order", 0)
            )
            for p in personas
        ]
        
        return PersonaListResponse(
            personas=persona_responses,
            total=len(persona_responses)
        )
        
    except Exception as e:
        logger.error(f"Failed to list personas: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch personas")


@router.get("/{persona_id}", response_model=PersonaResponse)
async def get_persona(persona_id: str, request: Request):
    """
    Get a specific persona by ID.
    """
    try:
        persona = await persona_repo.get_by_id(persona_id)
        
        if not persona:
            raise HTTPException(status_code=404, detail="Persona not found")
        
        return PersonaResponse(
            id=persona["id"],
            name=persona["name"],
            tagline=persona["tagline"],
            description=persona.get("description"),
            image_url=persona.get("image_url"),
            character_type=persona.get("character_type", "general"),
            traits=persona.get("traits", []),
            is_active=persona.get("is_active", True),
            display_order=persona.get("display_order", 0)
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get persona {persona_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to fetch persona")
