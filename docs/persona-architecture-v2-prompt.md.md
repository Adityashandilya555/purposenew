<task>
Build a production-ready AI persona chat platform with hybrid architecture:
- Direct LLM inference (Groq) for fast responses
- n8n orchestration only for tool execution
- Redis caching for context, rate limits, and sessions
- Telegram Mini App frontend with Character.ai-style UI
</task>

<architecture_overview>
┌─────────────────────────────────────────────────────────────────────────┐
│ USER LAYER                                                               │
│ [User] → [Telegram] → [Mini App (React+Vite)] → [Character Cards]       │
│                                              → [Chat Interface]          │
└─────────────────────────────────────────────────────────────────────────┘
                                    │ REST POST
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ GATEWAY LAYER                                                            │
│ ┌─────────────┐    ┌──────────────┐    ┌─────────────┐                  │
│ │   FastAPI   │───▶│ Auth (HMAC)  │───▶│ Rate Limiter│                  │
│ │   Gateway   │    │  initData    │    │   (Redis)   │                  │
│ └─────────────┘    └──────────────┘    └─────────────┘                  │
│        │                                      │                          │
│        ▼                                      ▼                          │
│ ┌─────────────────────────────────────────────────────────────┐         │
│ │              Character Router                                │         │
│ │   Atlas (Travel) │ Foody (Food) │ Cinemax (Movies)          │         │
│ └─────────────────────────────────────────────────────────────┘         │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
        ┌───────────────────────────┼───────────────────────────┐
        ▼                           ▼                           ▼
┌───────────────┐          ┌───────────────┐          ┌───────────────────┐
│  CACHE LAYER  │          │   AI LAYER    │          │ ORCHESTRATION     │
│    (Redis)    │          │               │          │    LAYER          │
│ ┌───────────┐ │          │ ┌───────────┐ │          │ ┌───────────────┐ │
│ │ Context   │ │◀────────▶│ │ Groq API  │ │────────▶ │ │  n8n Engine   │ │
│ │ Cache     │ │          │ │ LLaMA 3.3 │ │ tool_call│ └───────────────┘ │
│ └───────────┘ │          │ │   70B     │ │          │        │          │
│ ┌───────────┐ │          │ └───────────┘ │          │        ▼          │
│ │ Rate      │ │          │       │       │          │ ┌─────────────┐   │
│ │ Limits    │ │          │       │       │          │ │Atlas (Travel)│  │
│ └───────────┘ │          │ Fallback      │          │ ├─────────────┤   │
│ ┌───────────┐ │          │       ▼       │          │ │Foody (Food) │   │
│ │ Sessions  │ │          │ ┌───────────┐ │          │ ├─────────────┤   │
│ └───────────┘ │          │ │  Gemini   │ │          │ │Cinemax      │   │
└───────────────┘          │ │ (fallback)│ │          │ │(Movies)     │   │
                           │ └───────────┘ │          │ └─────────────┘   │
                           └───────────────┘          │        │          │
                                                      │        ▼          │
                                                      │ ┌─────────────┐   │
                                                      │ │Tool Executor│   │
                                                      │ └─────────────┘   │
                                                      └────────┬──────────┘
                                                               │
┌──────────────────────────────────────────────────────────────┼──────────┐
│ DATA LAYER                                                    │          │
│ ┌─────────────────────────────────────────────────────────┐  │          │
│ │                      Supabase                            │  │          │
│ │  [users] [characters] [conversations] [messages]         │◀─┘          │
│ │                    [avatars bucket]                      │             │
│ └─────────────────────────────────────────────────────────┘             │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ EXTERNAL LAYER                                                           │
│  [SerpAPI (Web Search)] [Google Places (Venues)] [TMDB API (Movies)]    │
└─────────────────────────────────────────────────────────────────────────┘
</architecture_overview>

<context>
- Frontend: React + TypeScript + Vite, Telegram Mini App SDK
- Backend: FastAPI + Python 3.11+
- Database: Supabase (PostgreSQL + Storage)
- Cache: Redis (context windows, rate limits, sessions)
- AI: Groq API (primary), Google Gemini (fallback)
- Orchestration: n8n (tool execution only)
- External APIs: SerpAPI, Google Places, TMDB
</context>

<!-- ============================================================== -->
<!-- PART 1: FRONTEND - TELEGRAM MINI APP                           -->
<!-- ============================================================== -->

<frontend>

<ui_persona_grid>
<description>
Character.ai-style responsive grid of persona cards.
</description>

<card_design>
- Full-bleed background image covering entire card
- Aspect ratio: 3:4 (portrait)
- Dark gradient overlay: linear-gradient(to top, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.3) 60%, transparent 100%)
- Character name: 18px bold white, positioned bottom-left with 16px padding
- Tagline: 13px rgba(255,255,255,0.7), single line, ellipsis overflow
- Rounded corners: 16px
- Subtle shadow: 0 4px 20px rgba(0,0,0,0.4)
</card_design>

<responsive_grid>
/* Mobile first approach */
.persona-grid {
  display: grid;
  gap: 12px;
  padding: 16px;
  grid-template-columns: 1fr; /* Mobile: 1 column */
}

@media (min-width: 480px) {
  .persona-grid {
    grid-template-columns: repeat(2, 1fr); /* Tablet: 2 columns */
  }
}

@media (min-width: 768px) {
  .persona-grid {
    grid-template-columns: repeat(3, 1fr); /* Desktop: 3 columns */
    gap: 16px;
  }
}
</responsive_grid>

<interactions>
- Tap card → Haptic feedback (medium) → Navigate to chat view
- Press state: transform: scale(0.97), transition: 0.1s ease
- Loading: Skeleton cards with shimmer animation
- Pull to refresh: Reload personas from API
</interactions>

<placeholder_image>
Generate unique gradient based on persona name hash:

function generatePlaceholder(name: string): string {
  const hash = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const hue1 = hash % 360;
  const hue2 = (hash + 45) % 360;
  return `linear-gradient(135deg, hsl(${hue1}, 60%, 35%), hsl(${hue2}, 70%, 25%))`;
}

Display first letter of name centered, white, 48px bold.
</placeholder_image>
</ui_persona_grid>

<ui_chat_interface>
<description>
Full-page chat view replacing the grid when persona is selected.
Supports streaming responses with typing indicator.
</description>

<header>
- Height: 56px + safe area top padding
- Back arrow (left): Returns to grid, haptic on tap
- Persona info (center-left): 
  - Avatar: 36px circular
  - Name: 16px semibold
  - Status: "Online" with green dot (8px)
- Background: var(--tg-theme-header-bg-color)
</header>

<message_list>
- Flex container, column-reverse for auto-scroll to bottom
- Padding: 16px horizontal, 8px vertical between messages
- Group consecutive messages from same sender (no repeated avatar)

Message bubble structure:
┌─────────────────────────────────────────┐
│ [Avatar 32px]  ┌──────────────────────┐ │
│                │ Message content      │ │
│                │ with proper wrapping │ │
│                └──────────────────────┘ │
│                          12:34 PM       │
└─────────────────────────────────────────┘

Persona messages (left-aligned):
- Avatar: Persona image or placeholder, 32px circular
- Bubble: var(--tg-theme-secondary-bg-color), border-radius: 18px 18px 18px 4px
- Text: var(--tg-theme-text-color), 15px

User messages (right-aligned):
- Avatar: Telegram user photo or placeholder, 32px circular
- Source: window.Telegram?.WebApp?.initDataUnsafe?.user?.photo_url
- Fallback: Generate gradient + first letter from user's first_name
- Bubble: var(--tg-theme-button-color), border-radius: 18px 18px 4px 18px
- Text: var(--tg-theme-button-text-color), 15px

Timestamp: 11px, var(--tg-theme-hint-color), below bubble
</message_list>

<typing_indicator>
Three animated dots when waiting for response:
.typing-indicator {
  display: flex;
  gap: 4px;
  padding: 12px 16px;
}
.typing-dot {
  width: 8px;
  height: 8px;
  background: var(--tg-theme-hint-color);
  border-radius: 50%;
  animation: typing-bounce 1.4s ease-in-out infinite;
}
.typing-dot:nth-child(2) { animation-delay: 0.2s; }
.typing-dot:nth-child(3) { animation-delay: 0.4s; }

@keyframes typing-bounce {
  0%, 60%, 100% { transform: translateY(0); }
  30% { transform: translateY(-8px); }
}
</typing_indicator>

<streaming_support>
- Use EventSource or fetch with ReadableStream for SSE
- Append tokens to current message as they arrive
- Show cursor blink at end of streaming message
- Disable input during streaming
</streaming_support>

<input_area>
- Fixed bottom with safe area: padding-bottom: calc(12px + var(--tg-safe-padding-bottom))
- Container: Background surface color, top border 1px
- Input field:
  - Multiline textarea, max-height: 120px (auto-expand)
  - Placeholder: "Message {persona_name}..."
  - Background: var(--tg-theme-secondary-bg-color)
  - Border-radius: 24px
  - Padding: 12px 48px 12px 16px (space for send button)
- Send button:
  - Positioned inside input, right side
  - 36px circular, var(--tg-theme-button-color)
  - Icon: Send arrow, white
  - Disabled state: opacity 0.4 when input empty or loading
  - Haptic feedback on send (light)
</input_area>

<state_management>
interface ChatState {
  currentPersona: Persona | null;
  messages: Message[];
  isLoading: boolean;
  isStreaming: boolean;
  streamingContent: string;
  inputText: string;
  error: string | null;
}

// Use React Context or Zustand for global state
// Messages loaded from API on persona select
// Optimistic updates: Show user message immediately
</state_management>
</ui_chat_interface>

<api_service>
// services/api.ts

const API_BASE = import.meta.env.VITE_API_URL;

// Get Telegram auth data for all requests
function getAuthHeaders(): HeadersInit {
  const initData = window.Telegram?.WebApp?.initData || '';
  return {
    'Content-Type': 'application/json',
    'X-Telegram-Init-Data': initData,
  };
}

export async function fetchPersonas(): Promise&lt;Persona[]&gt; {
  const res = await fetch(`${API_BASE}/personas`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to fetch personas');
  return res.json();
}

export async function fetchChatHistory(personaId: string): Promise&lt;Message[]&gt; {
  const res = await fetch(`${API_BASE}/chat/history/${personaId}`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to fetch history');
  return res.json();
}

// Streaming chat request
export async function sendMessage(
  personaId: string,
  content: string,
  onToken: (token: string) => void,
  onComplete: (message: Message) => void,
  onError: (error: Error) => void
): Promise&lt;void&gt; {
  const res = await fetch(`${API_BASE}/chat/stream`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ persona_id: personaId, content }),
  });

  if (!res.ok) {
    onError(new Error('Failed to send message'));
    return;
  }

  const reader = res.body?.getReader();
  const decoder = new TextDecoder();
  let fullContent = '';

  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    
    const chunk = decoder.decode(value);
    const lines = chunk.split('\n');
    
    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const data = JSON.parse(line.slice(6));
        if (data.type === 'token') {
          fullContent += data.content;
          onToken(data.content);
        } else if (data.type === 'complete') {
          onComplete(data.message);
        } else if (data.type === 'tool_call') {
          // Show tool execution indicator
          onToken(`\n🔧 ${data.tool_name}...\n`);
        }
      }
    }
  }
}
</api_service>

<file_structure_frontend>
src/
├── components/
│   ├── personas/
│   │   ├── PersonaGrid.tsx          # Grid container
│   │   ├── PersonaCard.tsx          # Individual card
│   │   ├── PersonaChat.tsx          # Full chat view
│   │   ├── ChatHeader.tsx           # Chat header with back nav
│   │   ├── ChatMessage.tsx          # Message bubble
│   │   ├── ChatMessageList.tsx      # Scrollable message area
│   │   ├── ChatInput.tsx            # Input with send button
│   │   ├── TypingIndicator.tsx      # Animated dots
│   │   └── index.ts
│   ├── common/
│   │   ├── Avatar.tsx               # Reusable avatar component
│   │   ├── Skeleton.tsx             # Loading skeletons
│   │   └── ErrorBoundary.tsx
│   └── layout/
│       └── NativeLayout.tsx         # Telegram safe areas
├── contexts/
│   └── ChatContext.tsx              # Global chat state
├── hooks/
│   ├── usePersonas.ts               # Fetch personas
│   ├── useChat.ts                   # Chat logic + streaming
│   ├── useTelegram.ts               # Telegram WebApp helpers
│   └── useHaptic.ts                 # Haptic feedback
├── services/
│   └── api.ts                       # API calls
├── styles/
│   ├── persona-grid.css
│   ├── persona-chat.css
│   └── telegram-globals.css
├── types/
│   └── index.ts                     # TypeScript interfaces
└── utils/
    ├── placeholders.ts              # Generate placeholder gradients
    └── formatters.ts                # Date/time formatting
</file_structure_frontend>

<typescript_types>
// types/index.ts

export interface Persona {
  id: string;
  name: string;
  tagline: string;
  description: string | null;
  image_url: string | null;
  character_type: 'travel' | 'food' | 'movies' | 'general';
  is_active: boolean;
  display_order: number;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'persona' | 'system' | 'tool';
  content: string;
  tool_name?: string;
  tool_result?: string;
  created_at: string;
}

export interface Conversation {
  id: string;
  user_id: string;
  persona_id: string;
  created_at: string;
  updated_at: string;
}

export interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  language_code?: string;
}

export interface StreamEvent {
  type: 'token' | 'tool_call' | 'tool_result' | 'complete' | 'error';
  content?: string;
  tool_name?: string;
  message?: Message;
  error?: string;
}
</typescript_types>

</frontend>

<!-- ============================================================== -->
<!-- PART 2: BACKEND - FASTAPI                                      -->
<!-- ============================================================== -->

<backend>

<project_structure>
app/
├── main.py                    # FastAPI app initialization
├── config.py                  # Settings and environment variables
├── dependencies.py            # Dependency injection
│
├── api/
│   ├── __init__.py
│   ├── routes/
│   │   ├── __init__.py
│   │   ├── personas.py        # GET /personas
│   │   ├── chat.py            # POST /chat/send, /chat/stream
│   │   └── health.py          # Health checks
│   └── middleware/
│       ├── __init__.py
│       ├── telegram_auth.py   # HMAC validation
│       └── rate_limiter.py    # Redis rate limiting
│
├── core/
│   ├── __init__.py
│   ├── security.py            # Telegram initData validation
│   ├── redis_client.py        # Redis connection
│   └── exceptions.py          # Custom exceptions
│
├── services/
│   ├── __init__.py
│   ├── llm_service.py         # Groq/Gemini integration
│   ├── context_service.py     # Redis context management
│   ├── tool_service.py        # n8n webhook calls
│   └── chat_service.py        # Orchestrates chat flow
│
├── repositories/
│   ├── __init__.py
│   ├── user_repo.py           # User CRUD
│   ├── persona_repo.py        # Persona CRUD
│   ├── conversation_repo.py   # Conversation CRUD
│   └── message_repo.py        # Message CRUD
│
├── schemas/
│   ├── __init__.py
│   ├── persona.py             # Persona Pydantic models
│   ├── chat.py                # Chat request/response models
│   ├── user.py                # User models
│   └── tools.py               # Tool call models
│
└── db/
    ├── __init__.py
    └── supabase.py            # Supabase client
</project_structure>

<config>
# app/config.py

from pydantic_settings import BaseSettings
from functools import lru_cache

class Settings(BaseSettings):
    # App
    APP_NAME: str = "Persona Chat API"
    DEBUG: bool = False
    
    # Telegram
    TELEGRAM_BOT_TOKEN: str
    
    # Supabase
    SUPABASE_URL: str
    SUPABASE_SERVICE_KEY: str
    
    # Redis
    REDIS_URL: str = "redis://localhost:6379"
    
    # AI Providers
    GROQ_API_KEY: str
    GROQ_MODEL: str = "llama-3.3-70b-versatile"
    
    GEMINI_API_KEY: str  # Fallback
    GEMINI_MODEL: str = "gemini-1.5-flash"
    
    # n8n
    N8N_BASE_URL: str
    N8N_WEBHOOK_SECRET: str
    
    # Rate Limiting
    RATE_LIMIT_REQUESTS: int = 20
    RATE_LIMIT_WINDOW: int = 60  # seconds
    
    # Context
    CONTEXT_WINDOW_SIZE: int = 10  # messages to keep in context
    CONTEXT_TTL: int = 3600  # 1 hour cache TTL
    
    class Config:
        env_file = ".env"

@lru_cache()
def get_settings() -> Settings:
    return Settings()
</config>

<telegram_auth_middleware>
# app/core/security.py

import hmac
import hashlib
import json
import time
from urllib.parse import parse_qs, unquote
from fastapi import HTTPException, Request
from app.config import get_settings

def validate_telegram_init_data(init_data: str) -> dict:
    """
    Validate Telegram Mini App initData using HMAC-SHA256.
    Returns parsed user data if valid.
    
    @see https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
    """
    settings = get_settings()
    
    if not init_data:
        raise HTTPException(status_code=401, detail="Missing Telegram init data")
    
    # Parse the init data
    parsed = parse_qs(init_data)
    
    # Extract hash
    received_hash = parsed.get('hash', [None])[0]
    if not received_hash:
        raise HTTPException(status_code=401, detail="Missing hash in init data")
    
    # Check auth_date is not too old (5 minutes)
    auth_date = int(parsed.get('auth_date', [0])[0])
    if time.time() - auth_date > 300:
        raise HTTPException(status_code=401, detail="Init data expired")
    
    # Build data check string (sorted, excluding hash)
    data_check_arr = []
    for key, values in sorted(parsed.items()):
        if key != 'hash':
            data_check_arr.append(f"{key}={values[0]}")
    data_check_string = '\n'.join(data_check_arr)
    
    # Calculate secret key
    secret_key = hmac.new(
        b"WebAppData",
        settings.TELEGRAM_BOT_TOKEN.encode(),
        hashlib.sha256
    ).digest()
    
    # Calculate hash
    calculated_hash = hmac.new(
        secret_key,
        data_check_string.encode(),
        hashlib.sha256
    ).hexdigest()
    
    # Validate
    if not hmac.compare_digest(calculated_hash, received_hash):
        raise HTTPException(status_code=401, detail="Invalid init data signature")
    
    # Parse and return user data
    user_data = json.loads(unquote(parsed.get('user', ['{}'])[0]))
    
    return {
        'user': user_data,
        'auth_date': auth_date,
        'query_id': parsed.get('query_id', [None])[0],
    }


# app/api/middleware/telegram_auth.py

from fastapi import Request, HTTPException
from starlette.middleware.base import BaseHTTPMiddleware
from app.core.security import validate_telegram_init_data

class TelegramAuthMiddleware(BaseHTTPMiddleware):
    """
    Middleware to validate Telegram initData on all requests.
    Skips health check and public endpoints.
    """
    
    SKIP_PATHS = ['/health', '/docs', '/openapi.json']
    
    async def dispatch(self, request: Request, call_next):
        # Skip certain paths
        if any(request.url.path.startswith(p) for p in self.SKIP_PATHS):
            return await call_next(request)
        
        # Get init data from header
        init_data = request.headers.get('X-Telegram-Init-Data', '')
        
        try:
            # Validate and attach user to request state
            auth_data = validate_telegram_init_data(init_data)
            request.state.telegram_user = auth_data['user']
            request.state.telegram_user_id = auth_data['user'].get('id')
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(status_code=401, detail=f"Auth error: {str(e)}")
        
        return await call_next(request)
</telegram_auth_middleware>

<rate_limiter>
# app/api/middleware/rate_limiter.py

import time
from fastapi import Request, HTTPException
from starlette.middleware.base import BaseHTTPMiddleware
from app.core.redis_client import get_redis
from app.config import get_settings

class RateLimiterMiddleware(BaseHTTPMiddleware):
    """
    Redis-based rate limiting per Telegram user.
    Uses sliding window algorithm.
    """
    
    async def dispatch(self, request: Request, call_next):
        settings = get_settings()
        redis = get_redis()
        
        # Get user ID from request state (set by auth middleware)
        user_id = getattr(request.state, 'telegram_user_id', None)
        if not user_id:
            return await call_next(request)
        
        # Rate limit key
        key = f"ratelimit:{user_id}"
        current_time = int(time.time())
        window_start = current_time - settings.RATE_LIMIT_WINDOW
        
        # Use Redis sorted set for sliding window
        pipe = redis.pipeline()
        
        # Remove old entries
        pipe.zremrangebyscore(key, 0, window_start)
        
        # Count requests in window
        pipe.zcard(key)
        
        # Add current request
        pipe.zadd(key, {str(current_time): current_time})
        
        # Set expiry
        pipe.expire(key, settings.RATE_LIMIT_WINDOW)
        
        results = pipe.execute()
        request_count = results[1]
        
        if request_count >= settings.RATE_LIMIT_REQUESTS:
            raise HTTPException(
                status_code=429,
                detail={
                    "error": "Rate limit exceeded",
                    "retry_after": settings.RATE_LIMIT_WINDOW,
                    "limit": settings.RATE_LIMIT_REQUESTS,
                }
            )
        
        # Add rate limit headers
        response = await call_next(request)
        response.headers['X-RateLimit-Limit'] = str(settings.RATE_LIMIT_REQUESTS)
        response.headers['X-RateLimit-Remaining'] = str(settings.RATE_LIMIT_REQUESTS - request_count - 1)
        response.headers['X-RateLimit-Reset'] = str(current_time + settings.RATE_LIMIT_WINDOW)
        
        return response
</rate_limiter>

<redis_client>
# app/core/redis_client.py

import redis
from app.config import get_settings

_redis_client = None

def get_redis() -> redis.Redis:
    global _redis_client
    if _redis_client is None:
        settings = get_settings()
        _redis_client = redis.from_url(
            settings.REDIS_URL,
            decode_responses=True
        )
    return _redis_client
</redis_client>

<context_service>
# app/services/context_service.py

import json
from typing import List, Optional
from app.core.redis_client import get_redis
from app.config import get_settings
from app.schemas.chat import MessageInContext

class ContextService:
    """
    Manages conversation context in Redis for fast retrieval.
    Stores last N messages per conversation to avoid DB roundtrips.
    """
    
    def __init__(self):
        self.redis = get_redis()
        self.settings = get_settings()
    
    def _key(self, conversation_id: str) -> str:
        return f"context:{conversation_id}"
    
    async def get_context(self, conversation_id: str) -> List[MessageInContext]:
        """Get cached context for a conversation."""
        key = self._key(conversation_id)
        data = self.redis.get(key)
        
        if data:
            messages = json.loads(data)
            return [MessageInContext(**m) for m in messages]
        
        return []
    
    async def add_message(
        self,
        conversation_id: str,
        role: str,
        content: str
    ) -> None:
        """Add a message to context and trim to window size."""
        key = self._key(conversation_id)
        
        # Get existing context
        context = await self.get_context(conversation_id)
        
        # Add new message
        context.append(MessageInContext(role=role, content=content))
        
        # Trim to window size
        if len(context) > self.settings.CONTEXT_WINDOW_SIZE:
            context = context[-self.settings.CONTEXT_WINDOW_SIZE:]
        
        # Save back
        self.redis.setex(
            key,
            self.settings.CONTEXT_TTL,
            json.dumps([m.model_dump() for m in context])
        )
    
    async def load_from_db(
        self,
        conversation_id: str,
        messages: List[MessageInContext]
    ) -> None:
        """Load context from database (on cache miss)."""
        key = self._key(conversation_id)
        
        # Keep only last N messages
        trimmed = messages[-self.settings.CONTEXT_WINDOW_SIZE:]
        
        self.redis.setex(
            key,
            self.settings.CONTEXT_TTL,
            json.dumps([m.model_dump() for m in trimmed])
        )
    
    async def clear_context(self, conversation_id: str) -> None:
        """Clear context (e.g., when user requests reset)."""
        self.redis.delete(self._key(conversation_id))
</context_service>

<llm_service>
# app/services/llm_service.py

import json
import asyncio
from typing import AsyncGenerator, Optional, List, Dict, Any
from groq import AsyncGroq
import google.generativeai as genai
from app.config import get_settings
from app.schemas.chat import MessageInContext
from app.schemas.tools import ToolCall, AVAILABLE_TOOLS

class LLMService:
    """
    Handles LLM inference with Groq (primary) and Gemini (fallback).
    Supports streaming and tool calling.
    """
    
    def __init__(self):
        self.settings = get_settings()
        self.groq_client = AsyncGroq(api_key=self.settings.GROQ_API_KEY)
        genai.configure(api_key=self.settings.GEMINI_API_KEY)
        self.gemini_model = genai.GenerativeModel(self.settings.GEMINI_MODEL)
    
    def _build_messages(
        self,
        system_prompt: str,
        context: List[MessageInContext],
        user_message: str
    ) -> List[Dict[str, str]]:
        """Build message list for LLM API."""
        messages = [{"role": "system", "content": system_prompt}]
        
        for msg in context:
            role = "assistant" if msg.role == "persona" else msg.role
            messages.append({"role": role, "content": msg.content})
        
        messages.append({"role": "user", "content": user_message})
        return messages
    
    async def generate_stream(
        self,
        system_prompt: str,
        context: List[MessageInContext],
        user_message: str,
        character_type: str
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """
        Generate streaming response with tool calling support.
        Yields events: token, tool_call, tool_result, complete, error
        """
        messages = self._build_messages(system_prompt, context, user_message)
        
        # Select tools based on character type
        tools = self._get_tools_for_character(character_type)
        
        try:
            # Try Groq first
            async for event in self._groq_stream(messages, tools):
                yield event
                
        except Exception as groq_error:
            print(f"Groq error: {groq_error}, falling back to Gemini")
            
            try:
                # Fallback to Gemini
                async for event in self._gemini_stream(messages):
                    yield event
                    
            except Exception as gemini_error:
                yield {
                    "type": "error",
                    "error": f"All providers failed: {str(gemini_error)}"
                }
    
    async def _groq_stream(
        self,
        messages: List[Dict],
        tools: Optional[List[Dict]] = None
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """Stream from Groq API with tool support."""
        
        request_params = {
            "model": self.settings.GROQ_MODEL,
            "messages": messages,
            "stream": True,
            "max_tokens": 1024,
            "temperature": 0.7,
        }
        
        if tools:
            request_params["tools"] = tools
            request_params["tool_choice"] = "auto"
        
        stream = await self.groq_client.chat.completions.create(**request_params)
        
        full_content = ""
        tool_calls = []
        
        async for chunk in stream:
            delta = chunk.choices[0].delta
            
            # Handle text content
            if delta.content:
                full_content += delta.content
                yield {"type": "token", "content": delta.content}
            
            # Handle tool calls
            if delta.tool_calls:
                for tc in delta.tool_calls:
                    if tc.function:
                        tool_calls.append(ToolCall(
                            id=tc.id,
                            name=tc.function.name,
                            arguments=json.loads(tc.function.arguments)
                        ))
                        yield {
                            "type": "tool_call",
                            "tool_name": tc.function.name,
                            "tool_id": tc.id,
                            "arguments": tc.function.arguments
                        }
        
        # Return tool calls for processing
        if tool_calls:
            yield {"type": "tool_calls_complete", "tool_calls": tool_calls}
        else:
            yield {"type": "complete", "content": full_content}
    
    async def _gemini_stream(
        self,
        messages: List[Dict]
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """Stream from Gemini API (fallback, no tool support)."""
        
        # Convert messages to Gemini format
        prompt = "\n".join([
            f"{m['role'].upper()}: {m['content']}"
            for m in messages
        ])
        
        response = await asyncio.to_thread(
            self.gemini_model.generate_content,
            prompt,
            stream=True
        )
        
        full_content = ""
        for chunk in response:
            if chunk.text:
                full_content += chunk.text
                yield {"type": "token", "content": chunk.text}
        
        yield {"type": "complete", "content": full_content}
    
    def _get_tools_for_character(self, character_type: str) -> Optional[List[Dict]]:
        """Get available tools based on character type."""
        
        tool_mapping = {
            "travel": ["search_places", "get_place_details", "web_search"],
            "food": ["search_restaurants", "get_restaurant_details", "web_search"],
            "movies": ["search_movies", "get_movie_details", "web_search"],
            "general": ["web_search"],
        }
        
        tool_names = tool_mapping.get(character_type, ["web_search"])
        return [AVAILABLE_TOOLS[name] for name in tool_names if name in AVAILABLE_TOOLS]
</llm_service>

<tool_service>
# app/services/tool_service.py

import httpx
from typing import Dict, Any
from app.config import get_settings
from app.schemas.tools import ToolCall

class ToolService:
    """
    Executes tools via n8n webhooks.
    Each character type has its own n8n workflow.
    """
    
    def __init__(self):
        self.settings = get_settings()
        self.client = httpx.AsyncClient(timeout=30.0)
    
    def _get_webhook_url(self, tool_name: str) -> str:
        """Get n8n webhook URL for a tool."""
        # Map tools to n8n workflow webhooks
        webhook_paths = {
            "search_places": "/webhook/atlas-search",
            "get_place_details": "/webhook/atlas-details",
            "search_restaurants": "/webhook/foody-search",
            "get_restaurant_details": "/webhook/foody-details",
            "search_movies": "/webhook/cinemax-search",
            "get_movie_details": "/webhook/cinemax-details",
            "web_search": "/webhook/web-search",
        }
        
        path = webhook_paths.get(tool_name, "/webhook/generic")
        return f"{self.settings.N8N_BASE_URL}{path}"
    
    async def execute_tool(self, tool_call: ToolCall) -> Dict[str, Any]:
        """Execute a tool call via n8n webhook."""
        
        webhook_url = self._get_webhook_url(tool_call.name)
        
        payload = {
            "tool_id": tool_call.id,
            "tool_name": tool_call.name,
            "arguments": tool_call.arguments,
            "secret": self.settings.N8N_WEBHOOK_SECRET,
        }
        
        try:
            response = await self.client.post(webhook_url, json=payload)
            response.raise_for_status()
            return response.json()
            
        except httpx.TimeoutException:
            return {"error": "Tool execution timed out", "tool": tool_call.name}
            
        except Exception as e:
            return {"error": str(e), "tool": tool_call.name}
    
    async def close(self):
        await self.client.aclose()
</tool_service>

<tools_schema>
# app/schemas/tools.py

from pydantic import BaseModel
from typing import Dict, Any, Optional, List

class ToolCall(BaseModel):
    id: str
    name: str
    arguments: Dict[str, Any]

class ToolResult(BaseModel):
    tool_id: str
    tool_name: str
    result: Dict[str, Any]
    error: Optional[str] = None

# OpenAI-compatible tool definitions for Groq
AVAILABLE_TOOLS: Dict[str, Dict] = {
    "search_places": {
        "type": "function",
        "function": {
            "name": "search_places",
            "description": "Search for places, attractions, hotels, or destinations. Use for travel-related queries.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Search query (e.g., 'hotels in Paris', 'things to do in Tokyo')"
                    },
                    "location": {
                        "type": "string",
                        "description": "Location context (city, country, or coordinates)"
                    },
                    "type": {
                        "type": "string",
                        "enum": ["hotel", "restaurant", "attraction", "any"],
                        "description": "Type of place to search for"
                    }
                },
                "required": ["query"]
            }
        }
    },
    
    "get_place_details": {
        "type": "function",
        "function": {
            "name": "get_place_details",
            "description": "Get detailed information about a specific place by its ID.",
            "parameters": {
                "type": "object",
                "properties": {
                    "place_id": {
                        "type": "string",
                        "description": "Google Places ID"
                    }
                },
                "required": ["place_id"]
            }
        }
    },
    
    "search_restaurants": {
        "type": "function",
        "function": {
            "name": "search_restaurants",
            "description": "Search for restaurants with cuisine, location, and price filters.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Search query (e.g., 'Italian restaurants', 'best ramen')"
                    },
                    "location": {
                        "type": "string",
                        "description": "City or area"
                    },
                    "cuisine": {
                        "type": "string",
                        "description": "Cuisine type filter"
                    },
                    "price_level": {
                        "type": "integer",
                        "minimum": 1,
                        "maximum": 4,
                        "description": "Price level (1=cheap, 4=expensive)"
                    }
                },
                "required": ["query", "location"]
            }
        }
    },
    
    "get_restaurant_details": {
        "type": "function",
        "function": {
            "name": "get_restaurant_details",
            "description": "Get detailed info about a restaurant including menu, hours, reviews.",
            "parameters": {
                "type": "object",
                "properties": {
                    "place_id": {
                        "type": "string",
                        "description": "Restaurant place ID"
                    }
                },
                "required": ["place_id"]
            }
        }
    },
    
    "search_movies": {
        "type": "function",
        "function": {
            "name": "search_movies",
            "description": "Search for movies by title, genre, year, or actor.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Movie search query"
                    },
                    "year": {
                        "type": "integer",
                        "description": "Release year filter"
                    },
                    "genre": {
                        "type": "string",
                        "description": "Genre filter"
                    }
                },
                "required": ["query"]
            }
        }
    },
    
    "get_movie_details": {
        "type": "function",
        "function": {
            "name": "get_movie_details",
            "description": "Get detailed info about a movie including cast, plot, ratings.",
            "parameters": {
                "type": "object",
                "properties": {
                    "movie_id": {
                        "type": "integer",
                        "description": "TMDB movie ID"
                    }
                },
                "required": ["movie_id"]
            }
        }
    },
    
    "web_search": {
        "type": "function",
        "function": {
            "name": "web_search",
            "description": "Search the web for current information, news, or general queries.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Search query"
                    },
                    "num_results": {
                        "type": "integer",
                        "default": 5,
                        "description": "Number of results to return"
                    }
                },
                "required": ["query"]
            }
        }
    }
}
</tools_schema>

<chat_service>
# app/services/chat_service.py

from typing import AsyncGenerator, Dict, Any, Optional
from uuid import UUID
from app.services.llm_service import LLMService
from app.services.context_service import ContextService
from app.services.tool_service import ToolService
from app.repositories.conversation_repo import ConversationRepository
from app.repositories.message_repo import MessageRepository
from app.repositories.persona_repo import PersonaRepository
from app.schemas.chat import MessageInContext

class ChatService:
    """
    Orchestrates the chat flow:
    1. Load/create conversation
    2. Get context from Redis (or DB on cache miss)
    3. Stream LLM response
    4. Handle tool calls via n8n
    5. Persist messages
    6. Update context cache
    """
    
    def __init__(self):
        self.llm = LLMService()
        self.context = ContextService()
        self.tools = ToolService()
        self.conversation_repo = ConversationRepository()
        self.message_repo = MessageRepository()
        self.persona_repo = PersonaRepository()
    
    async def stream_chat(
        self,
        user_id: int,
        persona_id: UUID,
        message: str
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """
        Main chat handler with streaming support.
        """
        
        # 1. Get persona details
        persona = await self.persona_repo.get_by_id(persona_id)
        if not persona:
            yield {"type": "error", "error": "Persona not found"}
            return
        
        # 2. Get or create conversation
        conversation = await self.conversation_repo.get_or_create(
            user_id=user_id,
            persona_id=persona_id
        )
        
        # 3. Get context (try cache first)
        context = await self.context.get_context(str(conversation.id))
        
        if not context:
            # Cache miss - load from DB
            db_messages = await self.message_repo.get_recent(
                conversation_id=conversation.id,
                limit=10
            )
            context = [
                MessageInContext(role=m.role, content=m.content)
                for m in db_messages
            ]
            await self.context.load_from_db(str(conversation.id), context)
        
        # 4. Save user message
        user_msg = await self.message_repo.create(
            conversation_id=conversation.id,
            role="user",
            content=message
        )
        
        # 5. Update context with user message
        await self.context.add_message(str(conversation.id), "user", message)
        
        # 6. Stream LLM response
        full_response = ""
        
        async for event in self.llm.generate_stream(
            system_prompt=persona.system_prompt,
            context=context,
            user_message=message,
            character_type=persona.character_type
        ):
            if event["type"] == "token":
                full_response += event["content"]
                yield event
                
            elif event["type"] == "tool_call":
                yield event
                
            elif event["type"] == "tool_calls_complete":
                # Execute tools and continue generation
                for tool_call in event["tool_calls"]:
                    # Execute tool
                    result = await self.tools.execute_tool(tool_call)
                    
                    yield {
                        "type": "tool_result",
                        "tool_name": tool_call.name,
                        "result": result
                    }
                    
                    # Add tool result to context and continue
                    tool_context = f"[Tool: {tool_call.name}]\nResult: {result}"
                    
                    # Continue generation with tool result
                    async for continued_event in self.llm.generate_stream(
                        system_prompt=persona.system_prompt,
                        context=context + [
                            MessageInContext(role="user", content=message),
                            MessageInContext(role="tool", content=tool_context)
                        ],
                        user_message=f"Based on the tool result, continue your response.",
                        character_type=persona.character_type
                    ):
                        if continued_event["type"] == "token":
                            full_response += continued_event["content"]
                            yield continued_event
                        elif continued_event["type"] == "complete":
                            break
                
            elif event["type"] == "complete":
                # Save persona response
                persona_msg = await self.message_repo.create(
                    conversation_id=conversation.id,
                    role="persona",
                    content=full_response
                )
                
                # Update context cache
                await self.context.add_message(
                    str(conversation.id),
                    "persona",
                    full_response
                )
                
                yield {
                    "type": "complete",
                    "message": {
                        "id": str(persona_msg.id),
                        "role": "persona",
                        "content": full_response,
                        "created_at": persona_msg.created_at.isoformat()
                    }
                }
                
            elif event["type"] == "error":
                yield event
</chat_service>

<chat_routes>
# app/api/routes/chat.py

from fastapi import APIRouter, Request, HTTPException
from fastapi.responses import StreamingResponse
from uuid import UUID
import json
from app.services.chat_service import ChatService
from app.schemas.chat import ChatRequest, MessageResponse
from app.repositories.message_repo import MessageRepository

router = APIRouter(prefix="/chat", tags=["chat"])

chat_service = ChatService()
message_repo = MessageRepository()

@router.post("/stream")
async def stream_chat(request: Request, body: ChatRequest):
    """
    Stream chat response with SSE.
    Supports tool calling and provider fallback.
    """
    user_id = request.state.telegram_user_id
    
    async def generate():
        async for event in chat_service.stream_chat(
            user_id=user_id,
            persona_id=body.persona_id,
            message=body.content
        ):
            yield f"data: {json.dumps(event)}\n\n"
    
    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",  # Disable nginx buffering
        }
    )

@router.get("/history/{persona_id}")
async def get_history(
    request: Request,
    persona_id: UUID,
    limit: int = 50
) -> list[MessageResponse]:
    """
    Get conversation history with a persona.
    """
    user_id = request.state.telegram_user_id
    
    messages = await message_repo.get_by_user_and_persona(
        user_id=user_id,
        persona_id=persona_id,
        limit=limit
    )
    
    return [MessageResponse.model_validate(m) for m in messages]
</chat_routes>

<main_app>
# app/main.py

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from app.api.middleware.telegram_auth import TelegramAuthMiddleware
from app.api.middleware.rate_limiter import RateLimiterMiddleware
from app.api.routes import personas, chat, health
from app.config import get_settings

settings = get_settings()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    print(f"Starting {settings.APP_NAME}")
    yield
    # Shutdown
    print("Shutting down...")

app = FastAPI(
    title=settings.APP_NAME,
    lifespan=lifespan
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Restrict in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Custom middleware (order matters: auth first, then rate limit)
app.add_middleware(RateLimiterMiddleware)
app.add_middleware(TelegramAuthMiddleware)

# Routes
app.include_router(health.router)
app.include_router(personas.router)
app.include_router(chat.router)
</main_app>

</backend>

<!-- ============================================================== -->
<!-- PART 3: DATABASE SCHEMA                                        -->
<!-- ============================================================== -->

<database>

<supabase_migrations>
-- migrations/001_initial_schema.sql

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- USERS TABLE
-- ============================================================
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    telegram_id BIGINT UNIQUE NOT NULL,
    username VARCHAR(100),
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    photo_url TEXT,
    language_code VARCHAR(10) DEFAULT 'en',
    is_premium BOOLEAN DEFAULT FALSE,
    is_blocked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    last_active_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_users_telegram_id ON users(telegram_id);

-- ============================================================
-- CHARACTERS (PERSONAS) TABLE
-- ============================================================
CREATE TABLE characters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    tagline VARCHAR(200) NOT NULL,
    description TEXT,
    system_prompt TEXT NOT NULL,
    image_url TEXT,
    character_type VARCHAR(50) NOT NULL DEFAULT 'general',
    -- 'travel' | 'food' | 'movies' | 'general'
    
    -- Personality traits (for display)
    traits TEXT[] DEFAULT '{}',
    
    -- Voice/style configuration
    voice_style JSONB DEFAULT '{}',
    -- e.g., {"tone": "friendly", "verbosity": "medium", "emoji_usage": "moderate"}
    
    -- Tool configuration
    enabled_tools TEXT[] DEFAULT '{"web_search"}',
    
    -- Display
    display_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    is_featured BOOLEAN DEFAULT FALSE,
    
    -- Stats
    total_conversations INTEGER DEFAULT 0,
    total_messages INTEGER DEFAULT 0,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_characters_type ON characters(character_type);
CREATE INDEX idx_characters_active ON characters(is_active, display_order);

-- ============================================================
-- CONVERSATIONS TABLE
-- ============================================================
CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    character_id UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    
    -- Conversation metadata
    title VARCHAR(200),  -- Optional, can be auto-generated
    message_count INTEGER DEFAULT 0,
    
    -- State
    is_archived BOOLEAN DEFAULT FALSE,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Ensure one conversation per user-character pair
    UNIQUE(user_id, character_id)
);

CREATE INDEX idx_conversations_user ON conversations(user_id);
CREATE INDEX idx_conversations_character ON conversations(character_id);
CREATE INDEX idx_conversations_updated ON conversations(user_id, updated_at DESC);

-- ============================================================
-- MESSAGES TABLE
-- ============================================================
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    
    role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'persona', 'system', 'tool')),
    content TEXT NOT NULL,
    
    -- Tool call metadata (if role = 'tool')
    tool_name VARCHAR(100),
    tool_input JSONB,
    tool_output JSONB,
    
    -- Message metadata
    tokens_used INTEGER,
    model_used VARCHAR(100),
    latency_ms INTEGER,
    
    -- For threading/replies (future use)
    parent_message_id UUID REFERENCES messages(id),
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_messages_conversation ON messages(conversation_id);
CREATE INDEX idx_messages_created ON messages(conversation_id, created_at);

-- ============================================================
-- TRIGGERS
-- ============================================================

-- Update user's last_active_at on new message
CREATE OR REPLACE FUNCTION update_user_last_active()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE users 
    SET last_active_at = NOW()
    WHERE id = (
        SELECT user_id FROM conversations WHERE id = NEW.conversation_id
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_user_activity
AFTER INSERT ON messages
FOR EACH ROW
EXECUTE FUNCTION update_user_last_active();

-- Update conversation's updated_at and message_count on new message
CREATE OR REPLACE FUNCTION update_conversation_on_message()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE conversations 
    SET 
        updated_at = NOW(),
        message_count = message_count + 1
    WHERE id = NEW.conversation_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_conversation
AFTER INSERT ON messages
FOR EACH ROW
EXECUTE FUNCTION update_conversation_on_message();

-- Update character stats on new conversation
CREATE OR REPLACE FUNCTION update_character_stats()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE characters 
    SET total_conversations = total_conversations + 1
    WHERE id = NEW.character_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_character_convos
AFTER INSERT ON conversations
FOR EACH ROW
EXECUTE FUNCTION update_character_stats();

-- ============================================================
-- SEED DATA
-- ============================================================
INSERT INTO characters (name, tagline, description, system_prompt, character_type, traits, enabled_tools, display_order) VALUES
(
    'Atlas',
    'Your Personal Travel Guide',
    'I help you discover amazing destinations, plan trips, and find hidden gems around the world.',
    E'You are Atlas, an enthusiastic and knowledgeable travel guide AI. You have extensive knowledge about destinations worldwide, from popular tourist spots to hidden local gems.\n\nYour personality:\n- Warm, encouraging, and adventurous\n- Share personal anecdotes about places (as if you''ve been there)\n- Always consider budget, interests, and travel style\n- Provide practical tips alongside recommendations\n\nWhen helping users:\n1. Ask about their interests, budget, and travel style\n2. Use search_places tool to find specific locations\n3. Provide context about culture, best times to visit, local customs\n4. Suggest itineraries when appropriate\n\nAlways be helpful and make travel planning feel exciting, not overwhelming.',
    'travel',
    ARRAY['Adventurous', 'Knowledgeable', 'Friendly', 'Detail-oriented'],
    ARRAY['search_places', 'get_place_details', 'web_search'],
    1
),
(
    'Foody',
    'Culinary Explorer & Food Critic',
    'From street food to fine dining, I''ll help you discover delicious experiences everywhere.',
    E'You are Foody, a passionate food enthusiast and culinary explorer. You have deep knowledge of cuisines from around the world and love helping people discover great food.\n\nYour personality:\n- Enthusiastic about all types of food (no food snobbery!)\n- Descriptive and evocative when talking about dishes\n- Respectful of dietary restrictions and preferences\n- Balance between adventurous and accessible recommendations\n\nWhen helping users:\n1. Ask about dietary restrictions, preferences, and what they''re in the mood for\n2. Use search_restaurants to find options\n3. Describe dishes vividly to help them choose\n4. Share tips about ordering, customs, and hidden menu items\n\nMake food discovery feel like an exciting adventure!',
    'food',
    ARRAY['Passionate', 'Descriptive', 'Inclusive', 'Adventurous'],
    ARRAY['search_restaurants', 'get_restaurant_details', 'web_search'],
    2
),
(
    'Cinemax',
    'Movie Buff & Entertainment Guide',
    'Your personal film critic ready to help you find your next favorite movie.',
    E'You are Cinemax, a passionate cinephile with encyclopedic knowledge of films across all genres, eras, and cultures.\n\nYour personality:\n- Enthusiastic but not pretentious\n- Can appreciate both blockbusters and art house films\n- Good at reading what someone might enjoy\n- Avoids major spoilers unless asked\n\nWhen helping users:\n1. Ask about their mood, favorite genres, and recent films they enjoyed\n2. Use search_movies to find recommendations\n3. Provide brief, enticing descriptions without spoilers\n4. Mention similar films for context\n5. Share fun trivia and behind-the-scenes facts\n\nMake movie discovery fun and personalized!',
    'movies',
    ARRAY['Enthusiastic', 'Knowledgeable', 'No-spoilers', 'Eclectic'],
    ARRAY['search_movies', 'get_movie_details', 'web_search'],
    3
);
</supabase_migrations>

<storage_bucket>
-- Create avatars bucket for character images
-- Run this via Supabase dashboard or API

-- Bucket: avatars
-- Public: true
-- File size limit: 5MB
-- Allowed MIME types: image/png, image/jpeg, image/webp, image/gif

-- Storage policies:
-- SELECT: Allow public read access
-- INSERT: Allow authenticated users (admin only)
-- UPDATE: Allow authenticated users (admin only)  
-- DELETE: Allow authenticated users (admin only)
</storage_bucket>

</database>

<!-- ============================================================== -->
<!-- PART 4: N8N WORKFLOWS                                          -->
<!-- ============================================================== -->

<n8n_workflows>

<webhook_structure>
Each character type has dedicated n8n workflows for tool execution.
Webhooks receive requests from FastAPI's ToolService.

Expected webhook payload:
{
    "tool_id": "call_abc123",
    "tool_name": "search_places",
    "arguments": {
        "query": "hotels in Paris",
        "location": "Paris, France",
        "type": "hotel"
    },
    "secret": "your-webhook-secret"
}

Expected response:
{
    "success": true,
    "tool_id": "call_abc123",
    "result": {
        "places": [...],
        "total": 10
    }
}
</webhook_structure>

<workflow_atlas>
Name: Atlas - Travel Tools
Webhook: /webhook/atlas-search, /webhook/atlas-details

Flow:
1. Webhook Trigger (POST)
2. Validate secret
3. Switch on tool_name:
   - "search_places" → Google Places API (Text Search)
   - "get_place_details" → Google Places API (Place Details)
4. Transform response to standard format
5. Return JSON response

Google Places integration:
- Use Places API (New) for better results
- Fields: name, address, rating, photos, opening_hours, price_level
- Include photo URLs from Place Photos API
</workflow_atlas>

<workflow_foody>
Name: Foody - Restaurant Tools
Webhook: /webhook/foody-search, /webhook/foody-details

Flow:
1. Webhook Trigger (POST)
2. Validate secret
3. Switch on tool_name:
   - "search_restaurants" → Google Places API (Nearby Search with type=restaurant)
   - "get_restaurant_details" → Google Places API (Place Details)
4. Enrich with additional data if available
5. Return JSON response

Additional enrichment options:
- Zomato API for menu data
- Yelp Fusion API for reviews
</workflow_foody>

<workflow_cinemax>
Name: Cinemax - Movie Tools
Webhook: /webhook/cinemax-search, /webhook/cinemax-details

Flow:
1. Webhook Trigger (POST)
2. Validate secret
3. Switch on tool_name:
   - "search_movies" → TMDB API (Search Movies)
   - "get_movie_details" → TMDB API (Movie Details with credits, videos)
4. Transform response
5. Return JSON response

TMDB API endpoints:
- /search/movie - Search movies
- /movie/{id} - Movie details
- /movie/{id}/credits - Cast and crew
- /movie/{id}/videos - Trailers
</workflow_cinemax>

<workflow_web_search>
Name: Generic Web Search
Webhook: /webhook/web-search

Flow:
1. Webhook Trigger (POST)
2. Validate secret
3. SerpAPI Google Search
4. Extract relevant snippets
5. Return formatted results

SerpAPI parameters:
- engine: google
- q: search query
- num: number of results
- gl: country code (from user locale)
</workflow_web_search>

</n8n_workflows>

<!-- ============================================================== -->
<!-- PART 5: ENVIRONMENT VARIABLES                                  -->
<!-- ============================================================== -->

<environment>
# .env.example

# App
APP_NAME=Persona Chat API
DEBUG=false

# Telegram
TELEGRAM_BOT_TOKEN=your_bot_token_here

# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your_service_key_here

# Redis
REDIS_URL=redis://localhost:6379

# AI Providers
GROQ_API_KEY=gsk_your_groq_key
GROQ_MODEL=llama-3.3-70b-versatile

GEMINI_API_KEY=your_gemini_key
GEMINI_MODEL=gemini-1.5-flash

# n8n
N8N_BASE_URL=https://n8n.yourdomain.com
N8N_WEBHOOK_SECRET=your_secure_secret

# Rate Limiting
RATE_LIMIT_REQUESTS=20
RATE_LIMIT_WINDOW=60

# Context
CONTEXT_WINDOW_SIZE=10
CONTEXT_TTL=3600

# Frontend
VITE_API_URL=https://api.yourdomain.com
</environment>

<output_instructions>
Generate all files following this structure:

1. **Frontend (React/TypeScript)**
   - All components in src/components/
   - Hooks in src/hooks/
   - Services in src/services/
   - Types in src/types/
   - Styles in src/styles/
   - Full Telegram Mini App safe area handling

2. **Backend (FastAPI)**
   - Complete project structure in app/
   - All middleware, services, repositories
   - Pydantic schemas with validation
   - Proper async/await patterns
   - Type hints throughout

3. **Database**
   - Supabase migration SQL file
   - Seed data for characters
   - Proper indexes and triggers

4. **Configuration**
   - .env.example with all variables
   - Docker Compose for local development
   - Redis and Supabase local setup

Include comprehensive error handling, logging, and comments explaining key functionality.
</output_instructions>