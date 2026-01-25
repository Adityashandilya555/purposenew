"""
Application Configuration
Centralized settings management using Pydantic Settings
"""
from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore"
    )
    
    # Server Configuration
    app_env: str = "development"
    debug: bool = True
    host: str = "0.0.0.0"
    port: int = 8000
    
    # Telegram Bot Token
    telegram_bot_token: str
    
    # Supabase Configuration
    supabase_url: str
    supabase_key: str
    supabase_service_role_key: str
    
    # Redis Configuration
    redis_url: str = "redis://localhost:6379"
    redis_password: str = ""
    
    # LLM Configuration - Primary: Groq
    groq_api_key: str
    groq_model: str = "llama-3.3-70b-versatile"
    
    # LLM Configuration - Fallback: Gemini
    gemini_api_key: str
    gemini_model: str = "gemini-2.0-flash-lite"
    
    # n8n Webhook Configuration
    n8n_webhook_base_url: str = "http://localhost:5678/webhook"
    
    # Rate Limiting
    rate_limit_requests_per_minute: int = 30
    rate_limit_tokens_per_minute: int = 10000
    
    # Context Window Settings
    max_context_messages: int = 20
    context_ttl_seconds: int = 3600
    
    # CORS Settings
    allowed_origins: str = "http://localhost:5173"
    
    @property
    def allowed_origins_list(self) -> List[str]:
        """Parse comma-separated origins into a list."""
        return [origin.strip() for origin in self.allowed_origins.split(",")]
    
    @property
    def is_production(self) -> bool:
        """Check if running in production mode."""
        return self.app_env.lower() == "production"


@lru_cache()
def get_settings() -> Settings:
    """Get cached application settings."""
    return Settings()
