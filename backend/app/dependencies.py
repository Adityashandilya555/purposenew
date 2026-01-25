"""
FastAPI Dependencies
Centralized dependency injection for the application
"""
from fastapi import Depends, Request

from app.config import Settings, get_settings
from app.db.supabase import get_db, supabase_client
from app.core.redis_client import get_redis, redis_manager
from app.api.middleware.telegram_auth import get_telegram_user, get_telegram_user_id


# Re-export for convenience
__all__ = [
    "get_settings",
    "get_db",
    "get_redis",
    "get_telegram_user",
    "get_telegram_user_id",
]
