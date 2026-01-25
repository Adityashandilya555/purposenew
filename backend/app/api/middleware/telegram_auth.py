"""
Telegram Authentication Middleware
Validates initData from Telegram Mini App requests
"""
import logging
from typing import Optional, Dict, Any

from fastapi import Request, HTTPException
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response

from app.core.security import validate_telegram_init_data, is_auth_fresh

logger = logging.getLogger(__name__)


class TelegramAuthMiddleware(BaseHTTPMiddleware):
    """
    Middleware to validate Telegram Mini App initData.
    
    Expects the initData in the Authorization header:
    Authorization: tma <initData>
    
    Or as a query parameter:
    ?initData=<initData>
    """
    
    # Paths that don't require authentication
    EXEMPT_PATHS = [
        "/api/health",
        "/docs",
        "/redoc",
        "/openapi.json",
    ]
    
    async def dispatch(
        self, 
        request: Request, 
        call_next: RequestResponseEndpoint
    ) -> Response:
        # Skip auth for exempt paths
        if any(request.url.path.startswith(path) for path in self.EXEMPT_PATHS):
            return await call_next(request)
        
        # Try to get initData from Authorization header
        init_data = self._extract_init_data(request)
        
        if not init_data:
            logger.warning(f"Missing initData for {request.url.path}")
            raise HTTPException(
                status_code=401,
                detail="Missing Telegram authentication"
            )
        
        # Validate initData
        validated_data = validate_telegram_init_data(init_data)
        
        if not validated_data:
            logger.warning(f"Invalid initData for {request.url.path}")
            raise HTTPException(
                status_code=401,
                detail="Invalid Telegram authentication"
            )
        
        # Check if auth is fresh (within 24 hours)
        if not is_auth_fresh(validated_data):
            logger.warning(f"Stale initData for {request.url.path}")
            raise HTTPException(
                status_code=401,
                detail="Authentication expired"
            )
        
        # Attach validated data to request state
        request.state.telegram_user = validated_data.get('user', {})
        request.state.telegram_auth = validated_data
        
        return await call_next(request)
    
    def _extract_init_data(self, request: Request) -> Optional[str]:
        """Extract initData from request (header or query param)."""
        # Try Authorization header first
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("tma "):
            return auth_header[4:]
        
        # Fall back to query parameter
        return request.query_params.get("initData")


def get_telegram_user(request: Request) -> Dict[str, Any]:
    """
    FastAPI dependency to get validated Telegram user from request.
    
    Usage:
        @app.get("/profile")
        async def profile(user: dict = Depends(get_telegram_user)):
            return {"id": user["id"]}
    """
    user = getattr(request.state, 'telegram_user', None)
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Telegram authentication required"
        )
    return user


def get_telegram_user_id(request: Request) -> int:
    """FastAPI dependency to get Telegram user ID."""
    user = get_telegram_user(request)
    return user.get('id')
