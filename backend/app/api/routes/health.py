"""
Health Check Routes
"""
from fastapi import APIRouter, Response
from datetime import datetime

from app.core.redis_client import redis_manager
from app.db.supabase import supabase_client

router = APIRouter()


@router.get("/health")
async def health_check():
    """
    Basic health check endpoint.
    Returns 200 if the service is running.
    """
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat(),
        "service": "ai-persona-chat-api"
    }


@router.get("/health/ready")
async def readiness_check():
    """
    Readiness check - verifies all dependencies are available.
    """
    checks = {
        "api": True,
        "redis": False,
        "database": False
    }
    
    # Check Redis
    try:
        await redis_manager.client.ping()
        checks["redis"] = True
    except Exception:
        pass
    
    # Check Supabase
    try:
        # Simple query to verify connection
        supabase_client.table("characters").select("id").limit(1).execute()
        checks["database"] = True
    except Exception:
        pass
    
    all_healthy = all(checks.values())
    
    return Response(
        content=str({
            "status": "ready" if all_healthy else "degraded",
            "checks": checks,
            "timestamp": datetime.utcnow().isoformat()
        }),
        status_code=200 if all_healthy else 503,
        media_type="application/json"
    )


@router.get("/health/live")
async def liveness_check():
    """
    Liveness check - simple ping to verify the service is responding.
    Used by container orchestrators to detect hung processes.
    """
    return {"status": "alive"}
