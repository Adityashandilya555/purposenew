"""
AI Persona Chat Platform - FastAPI Application Entry Point
"""
from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.core.redis_client import redis_manager
from app.db.supabase import supabase_client
from app.api.routes import health, personas, chat

# Configure logging
logging.basicConfig(
    level=logging.DEBUG if get_settings().debug else logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler for startup/shutdown events."""
    settings = get_settings()
    
    # Startup
    logger.info(f"Starting AI Persona Chat API in {settings.app_env} mode")
    
    # Initialize Redis connection
    await redis_manager.connect()
    logger.info("Connected to Redis")
    
    # Verify Supabase connection
    try:
        # Simple health check - this will raise if connection fails
        _ = supabase_client
        logger.info("Supabase client initialized")
    except Exception as e:
        logger.error(f"Failed to initialize Supabase: {e}")
        raise
    
    yield
    
    # Shutdown
    logger.info("Shutting down AI Persona Chat API")
    await redis_manager.disconnect()
    logger.info("Disconnected from Redis")


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()
    
    app = FastAPI(
        title="AI Persona Chat API",
        description="Backend API for AI Persona Chat Platform - Telegram Mini App",
        version="1.0.0",
        docs_url="/docs" if settings.debug else None,
        redoc_url="/redoc" if settings.debug else None,
        lifespan=lifespan
    )
    
    # CORS Middleware - Allow all origins in development
    # In production, use: allow_origins=settings.allowed_origins_list
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],  # Allow all origins for development/testing
        allow_credentials=False,  # Must be False when using "*"
        allow_methods=["*"],
        allow_headers=["*"],
    )
    
    # Include routers
    app.include_router(health.router, prefix="/api", tags=["Health"])
    app.include_router(personas.router, prefix="/api", tags=["Personas"])
    app.include_router(chat.router, prefix="/api", tags=["Chat"])
    
    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn
    settings = get_settings()
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.debug
    )
