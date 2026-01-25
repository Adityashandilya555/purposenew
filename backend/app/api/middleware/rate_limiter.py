"""
Redis-based Rate Limiter Middleware
Implements token bucket / sliding window rate limiting
"""
import logging
import time
from typing import Optional

from fastapi import Request, HTTPException
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response

from app.config import get_settings
from app.core.redis_client import redis_manager

logger = logging.getLogger(__name__)


class RateLimiterMiddleware(BaseHTTPMiddleware):
    """
    Rate limiter middleware using Redis sliding window.
    
    Limits requests per user per minute.
    """
    
    # Paths exempt from rate limiting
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
        # Skip rate limiting for exempt paths
        if any(request.url.path.startswith(path) for path in self.EXEMPT_PATHS):
            return await call_next(request)
        
        # Get user ID from request state (set by auth middleware)
        user_id = self._get_user_id(request)
        
        if user_id:
            is_allowed, remaining, reset_at = await self._check_rate_limit(user_id)
            
            if not is_allowed:
                logger.warning(f"Rate limit exceeded for user {user_id}")
                raise HTTPException(
                    status_code=429,
                    detail="Rate limit exceeded",
                    headers={
                        "X-RateLimit-Remaining": "0",
                        "X-RateLimit-Reset": str(reset_at),
                        "Retry-After": str(reset_at - int(time.time()))
                    }
                )
            
            # Add rate limit headers to response
            response = await call_next(request)
            response.headers["X-RateLimit-Remaining"] = str(remaining)
            response.headers["X-RateLimit-Reset"] = str(reset_at)
            return response
        
        return await call_next(request)
    
    def _get_user_id(self, request: Request) -> Optional[int]:
        """Get user ID from request state."""
        user = getattr(request.state, 'telegram_user', None)
        if user:
            return user.get('id')
        return None
    
    async def _check_rate_limit(self, user_id: int) -> tuple[bool, int, int]:
        """
        Check rate limit using sliding window algorithm.
        
        Returns:
            (is_allowed, remaining_requests, reset_timestamp)
        """
        settings = get_settings()
        
        key = f"ratelimit:{user_id}"
        window_seconds = 60
        max_requests = settings.rate_limit_requests_per_minute
        
        current_time = int(time.time())
        window_start = current_time - window_seconds
        
        try:
            redis = redis_manager.client
            
            # Use pipeline for atomic operations
            pipe = redis.pipeline()
            
            # Remove old entries outside the window
            pipe.zremrangebyscore(key, 0, window_start)
            
            # Count current entries in window
            pipe.zcard(key)
            
            # Add current request with timestamp as score
            pipe.zadd(key, {f"{current_time}:{id(current_time)}": current_time})
            
            # Set expiration on the key
            pipe.expire(key, window_seconds + 10)
            
            results = await pipe.execute()
            
            # Number of requests in current window (before adding this one)
            request_count = results[1]
            
            remaining = max(0, max_requests - request_count - 1)
            reset_at = current_time + window_seconds
            
            is_allowed = request_count < max_requests
            
            return is_allowed, remaining, reset_at
            
        except Exception as e:
            logger.error(f"Rate limit check failed: {e}")
            # Fail open - allow request if Redis is down
            return True, max_requests, current_time + window_seconds


class ChatRateLimiter:
    """
    Specialized rate limiter for chat endpoints.
    Limits both requests and estimated tokens per minute.
    """
    
    @staticmethod
    async def check_chat_limit(user_id: int) -> tuple[bool, str]:
        """
        Check if user can make a chat request.
        
        Returns:
            (is_allowed, reason_if_denied)
        """
        settings = get_settings()
        
        # Check request rate
        request_key = f"chat_requests:{user_id}"
        token_key = f"chat_tokens:{user_id}"
        
        try:
            redis = redis_manager.client
            current_time = int(time.time())
            window_start = current_time - 60
            
            # Check request count
            await redis.zremrangebyscore(request_key, 0, window_start)
            request_count = await redis.zcard(request_key)
            
            if request_count >= settings.rate_limit_requests_per_minute:
                return False, "Too many requests. Please wait a moment."
            
            # Check token count
            await redis.zremrangebyscore(token_key, 0, window_start)
            token_count = await redis.zcard(token_key)  # Each entry represents ~100 tokens
            
            if token_count * 100 >= settings.rate_limit_tokens_per_minute:
                return False, "Token limit reached. Please wait a moment."
            
            return True, ""
            
        except Exception as e:
            logger.error(f"Chat rate limit check failed: {e}")
            return True, ""  # Fail open
    
    @staticmethod
    async def record_chat_usage(user_id: int, estimated_tokens: int) -> None:
        """Record chat usage for rate limiting."""
        try:
            redis = redis_manager.client
            current_time = int(time.time())
            
            request_key = f"chat_requests:{user_id}"
            token_key = f"chat_tokens:{user_id}"
            
            # Record request
            await redis.zadd(request_key, {f"{current_time}:{id(current_time)}": current_time})
            await redis.expire(request_key, 70)
            
            # Record tokens (in chunks of 100)
            token_entries = estimated_tokens // 100
            for i in range(token_entries):
                await redis.zadd(token_key, {f"{current_time}:{i}": current_time})
            await redis.expire(token_key, 70)
            
        except Exception as e:
            logger.error(f"Failed to record chat usage: {e}")
