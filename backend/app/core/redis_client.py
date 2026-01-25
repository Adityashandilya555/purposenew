"""
Redis Client with Connection Pooling
Handles caching for conversation context and rate limiting
"""
import logging
from typing import Optional, Any
import redis.asyncio as redis
from redis.asyncio.connection import ConnectionPool

from app.config import get_settings

logger = logging.getLogger(__name__)


class RedisManager:
    """Manages Redis connection with async support and connection pooling."""
    
    def __init__(self):
        self._pool: Optional[ConnectionPool] = None
        self._client: Optional[redis.Redis] = None
    
    async def connect(self) -> None:
        """Initialize Redis connection pool."""
        settings = get_settings()
        
        try:
            self._pool = ConnectionPool.from_url(
                settings.redis_url,
                password=settings.redis_password if settings.redis_password else None,
                max_connections=10,
                decode_responses=True
            )
            self._client = redis.Redis(connection_pool=self._pool)
            
            # Test connection
            await self._client.ping()
            logger.info("Redis connection established")
        except Exception as e:
            logger.error(f"Failed to connect to Redis: {e}")
            raise
    
    async def disconnect(self) -> None:
        """Close Redis connection pool."""
        if self._client:
            await self._client.close()
            logger.info("Redis connection closed")
    
    @property
    def client(self) -> redis.Redis:
        """Get Redis client instance."""
        if not self._client:
            raise RuntimeError("Redis not connected. Call connect() first.")
        return self._client
    
    # Convenience methods
    async def get(self, key: str) -> Optional[str]:
        """Get value from Redis."""
        return await self.client.get(key)
    
    async def set(
        self, 
        key: str, 
        value: str, 
        ex: Optional[int] = None
    ) -> bool:
        """Set value in Redis with optional expiration."""
        return await self.client.set(key, value, ex=ex)
    
    async def delete(self, key: str) -> int:
        """Delete key from Redis."""
        return await self.client.delete(key)
    
    async def exists(self, key: str) -> bool:
        """Check if key exists in Redis."""
        return await self.client.exists(key) > 0
    
    async def incr(self, key: str) -> int:
        """Increment integer value at key."""
        return await self.client.incr(key)
    
    async def expire(self, key: str, seconds: int) -> bool:
        """Set TTL on a key."""
        return await self.client.expire(key, seconds)
    
    async def lpush(self, key: str, *values: str) -> int:
        """Push values to the left of a list."""
        return await self.client.lpush(key, *values)
    
    async def rpush(self, key: str, *values: str) -> int:
        """Push values to the right of a list."""
        return await self.client.rpush(key, *values)
    
    async def lrange(self, key: str, start: int, end: int) -> list:
        """Get range of elements from list."""
        return await self.client.lrange(key, start, end)
    
    async def ltrim(self, key: str, start: int, end: int) -> bool:
        """Trim list to specified range."""
        return await self.client.ltrim(key, start, end)
    
    async def llen(self, key: str) -> int:
        """Get length of list."""
        return await self.client.llen(key)
    
    async def hget(self, name: str, key: str) -> Optional[str]:
        """Get hash field value."""
        return await self.client.hget(name, key)
    
    async def hset(self, name: str, key: str, value: str) -> int:
        """Set hash field value."""
        return await self.client.hset(name, key, value)
    
    async def hgetall(self, name: str) -> dict:
        """Get all hash fields and values."""
        return await self.client.hgetall(name)


# Singleton instance
redis_manager = RedisManager()


# Dependency injection helper
async def get_redis() -> redis.Redis:
    """FastAPI dependency for Redis client."""
    return redis_manager.client
