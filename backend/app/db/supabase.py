"""
Supabase Client Configuration
"""
import logging
from supabase import create_client, Client

from app.config import get_settings

logger = logging.getLogger(__name__)


def get_supabase_client() -> Client:
    """
    Get Supabase client instance.
    Uses service role key for backend operations, falls back to anon key.
    """
    settings = get_settings()
    
    # Use service role key if available, otherwise fall back to anon key
    api_key = settings.supabase_service_role_key
    if not api_key or api_key == "your_supabase_service_role_key":
        logger.warning("SUPABASE_SERVICE_ROLE_KEY not set, using SUPABASE_KEY (anon key)")
        api_key = settings.supabase_key
    
    client = create_client(
        settings.supabase_url,
        api_key
    )
    
    return client


# Singleton client for application use
supabase_client = get_supabase_client()


def get_db() -> Client:
    """FastAPI dependency for Supabase client."""
    return supabase_client
