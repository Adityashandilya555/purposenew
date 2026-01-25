# Persona Chat Platform - Implementation Audit & Deployment Guide

> **Document Version:** 2.0  
> **Generated:** 2026-01-22  
> **Scope:** Implementation Status, Risk Analysis, Deployment Configuration

---

## 6. Implementation Status Audit

### 6.1 API Routes

| ENDPOINT | STATUS | EVIDENCE |
|----------|--------|----------|
| `POST /api/chat/stream/{persona_id}` | ✅ DONE | [chat.py:28-101](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/routes/chat.py#L28-L101) - SSE streaming with EventSourceResponse |
| `GET /api/chat/history/{persona_id}` | ✅ DONE | [chat.py:104-165](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/routes/chat.py#L104-L165) - Pagination with limit/offset |
| `DELETE /api/chat/history/{persona_id}` | ✅ DONE | [chat.py:168-199](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/routes/chat.py#L168-L199) - Clears messages and cache |
| `GET /api/chat/conversations` | ❌ MISSING | Not implemented - no endpoint to list all conversations |
| `POST /api/chat/conversations` | ❌ MISSING | Conversations auto-created in `get_or_create()` pattern |
| `GET /api/personas` | ✅ DONE | [personas.py:19-53](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/routes/personas.py#L19-L53) - Returns active personas |
| `GET /api/personas/{persona_id}` | ✅ DONE | [personas.py:56-83](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/routes/personas.py#L56-L83) |
| `GET /api/user/profile` | ❌ MISSING | No user profile endpoint |
| `GET /api/health` | ✅ DONE | [health.py:13-23](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/routes/health.py#L13-L23) |
| `GET /api/health/ready` | ✅ DONE | [health.py:26-62](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/routes/health.py#L26-L62) - Checks Redis + Supabase |
| `GET /api/health/live` | ✅ DONE | [health.py:65-71](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/routes/health.py#L65-L71) - Simple ping |

### 6.2 Middleware

| COMPONENT | STATUS | EVIDENCE |
|-----------|--------|----------|
| Telegram InitData HMAC Validation | ✅ DONE | [security.py:16-87](file:///Users/adityashandilya/Downloads/purpose/backend/app/core/security.py#L16-L87) - Full HMAC-SHA256 implementation per Telegram spec |
| Rate Limiter (Request Count) | ✅ DONE | [rate_limiter.py:76-125](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/middleware/rate_limiter.py#L76-L125) - Sliding window via Redis sorted sets |
| Rate Limiter (Token Count) | ✅ DONE | [rate_limiter.py:128-171](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/middleware/rate_limiter.py#L128-L171) - `ChatRateLimiter.check_chat_limit()` |
| Error Handling Middleware | 🟡 PARTIAL | Custom exceptions in [exceptions.py](file:///Users/adityashandilya/Downloads/purpose/backend/app/core/exceptions.py) but no global exception handler middleware |
| CORS Configuration | ✅ DONE | [main.py:66-72](file:///Users/adityashandilya/Downloads/purpose/backend/app/main.py#L66-L72) - Dynamic origins from config |
| Request Logging | 🟡 PARTIAL | Basic logging configured in [main.py:16-19](file:///Users/adityashandilya/Downloads/purpose/backend/app/main.py#L16-L19) but no request logging middleware |
| Auth Freshness Check | ✅ DONE | [security.py:102-118](file:///Users/adityashandilya/Downloads/purpose/backend/app/core/security.py#L102-L118) - `is_auth_fresh()` with 24hr default |

#### Missing: Global Exception Handler

The custom exceptions are defined but there's no FastAPI exception handler to convert them to proper HTTP responses:

```python
# MISSING: Should be added to main.py
from fastapi.exceptions import RequestValidationError
from app.core.exceptions import AppException

@app.exception_handler(AppException)
async def app_exception_handler(request: Request, exc: AppException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": exc.message, "details": exc.details}
    )
```

### 6.3 Services

| SERVICE | STATUS | KEY METHODS |
|---------|--------|-------------|
| **ChatService** | ✅ DONE | [chat_service.py:33-185](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/chat_service.py#L33-L185) |
| └─ Orchestration logic | ✅ DONE | Full flow: persona → conversation → context → LLM → tools → persist |
| └─ Error handling | ✅ DONE | Try/catch with StreamEvent error emission |
| **ContextService** | ✅ DONE | [context_service.py:26-75](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/context_service.py#L26-L75) |
| └─ Redis caching | ✅ DONE | JSON serialization with configurable TTL |
| └─ DB fallback | ✅ DONE | Falls back to `message_repo.get_recent_messages()` on cache miss |
| **LLMService** | ✅ DONE | [llm_service.py:33-139](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/llm_service.py#L33-L139) |
| └─ Groq integration | ✅ DONE | Async streaming with tool call parsing |
| └─ Gemini fallback | ✅ DONE | [llm_service.py:141-176](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/llm_service.py#L141-L176) - Auto-fallback on Groq failure |
| └─ Tool calling | ✅ DONE | OpenAI function calling format via `ToolSchema.to_openai_function()` |
| **ToolService** | ✅ DONE | [tool_service.py:18-192](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/tool_service.py#L18-L192) |
| └─ n8n webhook execution | ✅ DONE | HTTP POST with retry (tenacity) |
| └─ Mock tool execution | ✅ DONE | Realistic mock data for dev/testing |
| └─ Tool result formatting | ✅ DONE | `format_tool_result_for_llm()` |

### 6.4 Repositories (Data Access)

| REPOSITORY | STATUS | KEY METHODS |
|------------|--------|-------------|
| **MessageRepo** | ✅ DONE | [message_repo.py](file:///Users/adityashandilya/Downloads/purpose/backend/app/repositories/message_repo.py) |
| └─ create() | ✅ DONE | Lines 20-55 - With optional tool metadata |
| └─ get_conversation_messages() | ✅ DONE | Lines 57-76 - Pagination support |
| └─ get_recent_messages() | ✅ DONE | Lines 78-99 - For context loading |
| └─ count_messages() | ✅ DONE | Lines 119-132 |
| └─ delete_conversation_messages() | ✅ DONE | Lines 134-147 |
| **ConversationRepo** | ✅ DONE | [conversation_repo.py](file:///Users/adityashandilya/Downloads/purpose/backend/app/repositories/conversation_repo.py) |
| └─ get_or_create() | ✅ DONE | Lines 20-41 - Upsert pattern |
| └─ increment_message_count() | ✅ DONE | Lines 82-96 |
| **PersonaRepo** | ✅ DONE | [persona_repo.py](file:///Users/adityashandilya/Downloads/purpose/backend/app/repositories/persona_repo.py) |
| └─ get_all_active() | ✅ DONE | Lines 19-33 |
| └─ get_by_id() | ✅ DONE | Lines 35-51 |
| └─ get_by_id_or_raise() | ✅ DONE | Lines 53-59 |
| └─ get_system_prompt() | ✅ DONE | Lines 61-80 |
| └─ get_enabled_tools() | ✅ DONE | Lines 82-99 |
| **UserRepo** | ❌ MISSING | No user repository - users managed implicitly via Telegram ID |

### 6.5 Infrastructure

| COMPONENT | STATUS | NOTES |
|-----------|--------|-------|
| Supabase Client Setup | ✅ DONE | [supabase.py](file:///Users/adityashandilya/Downloads/purpose/backend/app/db/supabase.py) - Service role key used |
| Redis Client Setup | ✅ DONE | [redis_client.py](file:///Users/adityashandilya/Downloads/purpose/backend/app/core/redis_client.py) - Connection pooling, async support |
| Environment Config | ✅ DONE | [config.py](file:///Users/adityashandilya/Downloads/purpose/backend/app/config.py) - Pydantic Settings with validation |
| Dockerfile | 📁 NO FILE | Not found in backend directory |
| docker-compose.yml | 📁 NO FILE | Not found in backend directory |
| requirements.txt | ✅ DONE | [requirements.txt](file:///Users/adityashandilya/Downloads/purpose/backend/requirements.txt) - All dependencies specified |
| .env.example | ✅ DONE | [.env.example](file:///Users/adityashandilya/Downloads/purpose/backend/.env.example) - Complete template |

### 6.6 Priority Backlog (Missing Items)

| ITEM | PRIORITY | EFFORT | RATIONALE |
|------|----------|--------|-----------|
| Global Exception Handler Middleware | **P0** | Low | Exceptions thrown but not properly converted to HTTP responses |
| Dockerfile | **P0** | Low | Required for deployment |
| docker-compose.yml | **P0** | Medium | Required for local dev and deployment |
| `GET /api/chat/conversations` | **P1** | Low | List user's conversations for UI |
| `GET /api/user/profile` | **P2** | Low | User profile endpoint (optional, data from Telegram) |
| Request Logging Middleware | **P1** | Low | Essential for debugging/monitoring |
| UserRepo | **P2** | Medium | Only if user data persistence needed beyond Telegram ID |

---

## 7. Risk Analysis

### 7.1 Token Overflow Risk

> **Severity:** 🟡 MEDIUM

**Location:** [context_service.py:26-75](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/context_service.py#L26-L75)

**Current behavior:**
- Trims by message COUNT (`max_context_messages = 20`)
- Does NOT check token count

```python
# context_service.py:37-38, 96-98
max_msgs = max_messages or self.settings.max_context_messages  # Default: 20

# Trim to max size
if len(context) > max_msgs:
    context = context[-max_msgs:]
```

**Risk scenario:**
- User sends 20 messages, each averaging 400 tokens = 8000 tokens
- System prompt = ~1000 tokens
- Persona context = ~500 tokens
- Total = 9500+ tokens → **Exceeds llama-3.1-8b limit (8192)**

**Impact:** API error from Groq, response failure

**Recommended Fix:**
```python
import tiktoken

async def get_context(self, conversation_id: str, max_tokens: int = 6000):
    """Get context with token-based trimming."""
    encoding = tiktoken.encoding_for_model("gpt-4")  # Good approximation
    
    messages = await self._get_all_messages(conversation_id)
    context = []
    token_count = 0
    
    for msg in reversed(messages):
        msg_tokens = len(encoding.encode(msg["content"]))
        if token_count + msg_tokens > max_tokens:
            break
        context.insert(0, msg)
        token_count += msg_tokens
    
    return context
```

---

### 7.2 Redis-Database Consistency

> **Severity:** 🟡 MEDIUM

**Location:** [chat_service.py:61-68](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/chat_service.py#L61-L68)

**Current behavior:**
```python
# chat_service.py:61-68
# 3. Save user message to DB
user_msg = await message_repo.create(
    conversation_id=conversation_id,
    role="user",
    content=user_message
)

# 4. Add to context cache (SEPARATE OPERATION)
await context_service.add_message(conversation_id, "user", user_message)
```

**Risk scenario:**
1. `message_repo.create()` succeeds → Message in DB
2. `context_service.add_message()` fails (Redis down temporarily)
3. Context cache now **stale** - missing the new message
4. Next request: cache hit returns old context → LLM sees incomplete conversation

**Vice versa scenario:**
1. Redis SET succeeds
2. Supabase INSERT fails
3. Cache has message that doesn't exist in DB
4. On cache expiry → message disappears

**Recommended Fix:**
```python
async def stream_chat(self, ...):
    try:
        # Save to DB first (source of truth)
        user_msg = await message_repo.create(...)
        
        # Update cache - if it fails, invalidate to force rebuild
        try:
            await context_service.add_message(...)
        except Exception as cache_err:
            logger.warning(f"Cache update failed, invalidating: {cache_err}")
            await context_service.invalidate_cache(conversation_id)
```

---

### 7.3 Rate Limiting Race Condition

> **Severity:** 🟢 LOW

**Location:** [rate_limiter.py:128-171](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/middleware/rate_limiter.py#L128-L171)

**Current behavior:**
```python
# rate_limiter.py:154-171 (ChatRateLimiter.check_chat_limit)
await redis.zremrangebyscore(request_key, 0, window_start)
request_count = await redis.zcard(request_key)  # CHECK

if request_count >= settings.rate_limit_requests_per_minute:
    return False, "Too many requests..."

return True, ""  # ALLOWED - but not yet recorded!

# Recording happens AFTER the stream completes (chat.py:92)
await ChatRateLimiter.record_chat_usage(user_id, estimated_tokens=500)
```

**Risk scenario:**
- Request A: `check_chat_limit()` → 29/30 → allowed
- Request B: `check_chat_limit()` → 29/30 → allowed (before A recorded)
- Both proceed → Now at 31/30 (minor overrun)

**Mitigation Already Present:**
The middleware rate limiter ([rate_limiter.py:76-125](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/middleware/rate_limiter.py#L76-L125)) uses atomic pipeline operations:

```python
pipe = redis.pipeline()
pipe.zremrangebyscore(key, 0, window_start)
pipe.zcard(key)
pipe.zadd(key, {f"{current_time}:{id(current_time)}": current_time})  # Atomic add
pipe.expire(key, window_seconds + 10)
results = await pipe.execute()
```

**Impact:** Minor overrun (1-2 extra requests) acceptable for chat use case.

**Optional Fix:** Use Lua script for fully atomic check+increment in ChatRateLimiter.

---

### 7.4 SSE Connection Cleanup

> **Severity:** 🟢 LOW

**Location:** [chat.py:55-101](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/routes/chat.py#L55-L101)

**Current behavior:**
```python
async def generate():
    """Generate SSE events from chat stream."""
    try:
        async for event in chat_service.stream_chat(...):
            # ... process events
            yield {...}
        
        # Record usage at end
        await ChatRateLimiter.record_chat_usage(user_id, estimated_tokens=500)
        
    except Exception as e:
        logger.error(f"Stream error: {e}", exc_info=True)
        yield {"event": "error", ...}

return EventSourceResponse(generate())
```

**Analysis:**
- `sse-starlette` library handles client disconnection via `asyncio.CancelledError`
- Generator cleanup happens automatically when client disconnects
- `async for` loop is interrupted, resources released

**Potential Issue:** Rate limit recording may not happen if client disconnects mid-stream.

**Recommended Fix:**
```python
async def generate():
    try:
        async for event in chat_service.stream_chat(...):
            yield {...}
    except asyncio.CancelledError:
        logger.info(f"Client {user_id} disconnected mid-stream")
        raise  # Re-raise to properly clean up
    finally:
        # Always record usage attempt
        try:
            await ChatRateLimiter.record_chat_usage(user_id, estimated_tokens=250)
        except Exception:
            pass
```

---

### 7.5 Secret Exposure

> **Severity:** 🟢 LOW (Current state is reasonable)

**Location:** [config.py](file:///Users/adityashandilya/Downloads/purpose/backend/app/config.py), logging throughout

**Analysis:**

✅ **Good practices observed:**
- Secrets loaded from environment, not hardcoded
- No default values for sensitive keys (will fail if missing)
- `.env.example` has placeholder values

⚠️ **Minor concerns:**
```python
# main.py:29 - Logs environment mode (safe)
logger.info(f"Starting AI Persona Chat API in {settings.app_env} mode")

# security.py:86 - Generic error logged (safe)
logger.error(f"Error validating initData: {e}")

# llm_service.py:53 - Logs failure reason (could expose model info)
logger.warning(f"Groq failed, falling back to Gemini: {e}")
```

**Recommendation:**
1. Add `repr=False` to sensitive Pydantic fields:
```python
groq_api_key: str = Field(..., repr=False)
telegram_bot_token: str = Field(..., repr=False)
```

2. Review exception messages don't include request bodies with secrets

---

### 7.6 LLM Error Handling

> **Severity:** 🟡 MEDIUM

**Location:** [llm_service.py:48-60](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/llm_service.py#L48-L60)

**Current behavior:**
```python
async def stream_chat(self, messages, system_prompt, tools):
    try:
        # Try Groq first
        async for event in self._stream_groq(messages, system_prompt, tools):
            yield event
    except Exception as e:
        logger.warning(f"Groq failed, falling back to Gemini: {e}")
        
        try:
            async for event in self._stream_gemini(messages, system_prompt, tools):
                yield event
        except Exception as gemini_error:
            logger.error(f"Gemini also failed: {gemini_error}")
            yield {"type": "error", "error": str(gemini_error)}
```

**Covered scenarios:**
| Scenario | Handled? | Behavior |
|----------|----------|----------|
| Groq timeout | ✅ | Falls back to Gemini |
| Groq rate limit | ✅ | Falls back to Gemini |
| Groq malformed response | ✅ | Falls back to Gemini |
| Gemini timeout | ✅ | Returns error event |
| Content filter trigger | ❓ UNCLEAR | Depends on provider response |
| Both providers down | ✅ | Error event to client |

**Missing handling:**

1. **Content filter / moderation blocks:**
```python
# Groq/OpenAI may return finish_reason="content_filter"
if chunk.choices[0].finish_reason == "content_filter":
    yield {"type": "error", "error": "Response blocked by content filter"}
    return
```

2. **Model overload / quota errors:**
```python
except groq.RateLimitError as e:
    # Could wait and retry instead of immediate fallback
    logger.warning(f"Groq rate limited: {e}")
```

---

### 7.7 Risk Summary & Prioritization

| RISK | SEVERITY | EFFORT | RECOMMENDED ACTION |
|------|----------|--------|-------------------|
| Token overflow | 🟡 MEDIUM | Medium | Add token counting with tiktoken |
| Redis-DB inconsistency | 🟡 MEDIUM | Low | Invalidate cache on update failure |
| Rate limit race | 🟢 LOW | Low | Acceptable; optional Lua script |
| SSE cleanup | 🟢 LOW | Low | Add finally block for cleanup |
| Secret exposure | 🟢 LOW | Low | Add `repr=False` to sensitive fields |
| LLM error handling | 🟡 MEDIUM | Medium | Add content filter detection |

---

## 8. Deployment Configuration

### 8.1 docker-compose.yml

```yaml
# docker-compose.yml
version: "3.8"

services:
  # ================================
  # FastAPI Backend
  # ================================
  api:
    build:
      context: ./backend
      dockerfile: Dockerfile
    container_name: persona-chat-api
    ports:
      - "8000:8000"
    environment:
      # Server
      - APP_ENV=${APP_ENV:-production}
      - DEBUG=${DEBUG:-false}
      - HOST=0.0.0.0
      - PORT=8000
      # Telegram
      - TELEGRAM_BOT_TOKEN=${TELEGRAM_BOT_TOKEN}
      # Supabase
      - SUPABASE_URL=${SUPABASE_URL}
      - SUPABASE_KEY=${SUPABASE_KEY}
      - SUPABASE_SERVICE_ROLE_KEY=${SUPABASE_SERVICE_ROLE_KEY}
      # Redis (internal network)
      - REDIS_URL=redis://redis:6379
      - REDIS_PASSWORD=${REDIS_PASSWORD:-}
      # LLM
      - GROQ_API_KEY=${GROQ_API_KEY}
      - GROQ_MODEL=${GROQ_MODEL:-llama-3.3-70b-versatile}
      - GEMINI_API_KEY=${GEMINI_API_KEY}
      - GEMINI_MODEL=${GEMINI_MODEL:-gemini-2.0-flash-lite}
      # n8n
      - N8N_WEBHOOK_BASE_URL=${N8N_WEBHOOK_BASE_URL}
      # Rate Limiting
      - RATE_LIMIT_REQUESTS_PER_MINUTE=${RATE_LIMIT_REQUESTS_PER_MINUTE:-30}
      - RATE_LIMIT_TOKENS_PER_MINUTE=${RATE_LIMIT_TOKENS_PER_MINUTE:-10000}
      # Context
      - MAX_CONTEXT_MESSAGES=${MAX_CONTEXT_MESSAGES:-20}
      - CONTEXT_TTL_SECONDS=${CONTEXT_TTL_SECONDS:-3600}
      # CORS
      - ALLOWED_ORIGINS=${ALLOWED_ORIGINS}
    depends_on:
      redis:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/api/health/live"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 10s
    restart: unless-stopped
    networks:
      - persona-network

  # ================================
  # Redis Cache
  # ================================
  redis:
    image: redis:7-alpine
    container_name: persona-redis
    command: >
      redis-server
      --appendonly yes
      --maxmemory 256mb
      --maxmemory-policy allkeys-lru
      ${REDIS_PASSWORD:+--requirepass $REDIS_PASSWORD}
    volumes:
      - redis-data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
    restart: unless-stopped
    networks:
      - persona-network

networks:
  persona-network:
    driver: bridge

volumes:
  redis-data:
    driver: local
```

### 8.2 Dockerfile

```dockerfile
# backend/Dockerfile
# Multi-stage build for optimized production image

# ================================
# Stage 1: Builder
# ================================
FROM python:3.11-slim as builder

WORKDIR /app

# Install build dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip wheel --no-cache-dir --no-deps --wheel-dir /app/wheels -r requirements.txt

# ================================
# Stage 2: Runtime
# ================================
FROM python:3.11-slim as runtime

WORKDIR /app

# Create non-root user
RUN groupadd -r appgroup && useradd -r -g appgroup appuser

# Install runtime dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy wheels from builder
COPY --from=builder /app/wheels /wheels
RUN pip install --no-cache /wheels/*

# Copy application code
COPY app/ /app/app/

# Set ownership
RUN chown -R appuser:appgroup /app

# Switch to non-root user
USER appuser

# Expose port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:8000/api/health/live || exit 1

# Run the application
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]
```

### 8.3 Environment Template

```bash
# .env.production
# Copy to .env and fill in real values for production deployment

# ============================================
# Server Configuration
# ============================================
APP_ENV=production
DEBUG=false
HOST=0.0.0.0
PORT=8000

# ============================================
# Telegram Bot Token
# Get from @BotFather on Telegram
# ============================================
TELEGRAM_BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrsTUVwxyz

# ============================================
# Supabase Configuration
# Get from Project Settings > API in Supabase Dashboard
# ============================================
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_KEY=eyJhbGciOiJIUzI1NiIs...  # anon key (public)
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIs...  # service_role key (secret!)

# ============================================
# Redis Configuration
# Leave password empty for local dev without auth
# ============================================
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=your_redis_password_here

# ============================================
# LLM Configuration
# Primary: Groq (fast inference)
# Fallback: Gemini (reliable backup)
# ============================================
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
GROQ_MODEL=llama-3.3-70b-versatile

GEMINI_API_KEY=AIzaSyxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
GEMINI_MODEL=gemini-2.0-flash-lite

# ============================================
# n8n Webhook Configuration
# Base URL for tool execution webhooks
# ============================================
N8N_WEBHOOK_BASE_URL=https://your-n8n-instance.com/webhook

# ============================================
# Rate Limiting
# Requests and tokens per minute per user
# ============================================
RATE_LIMIT_REQUESTS_PER_MINUTE=30
RATE_LIMIT_TOKENS_PER_MINUTE=10000

# ============================================
# Context Window Settings
# ============================================
MAX_CONTEXT_MESSAGES=20
CONTEXT_TTL_SECONDS=3600

# ============================================
# CORS Settings
# Comma-separated list of allowed origins
# ============================================
ALLOWED_ORIGINS=https://your-telegram-miniapp.com,https://web.telegram.org
```

### 8.4 Startup Commands

```bash
# ============================================
# Development (with hot reload)
# ============================================
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# ============================================
# Production - Single Machine (uvicorn workers)
# ============================================
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4

# ============================================
# Production - With Gunicorn (recommended)
# ============================================
gunicorn app.main:app \
    -w 4 \
    -k uvicorn.workers.UvicornWorker \
    -b 0.0.0.0:8000 \
    --access-logfile - \
    --error-logfile - \
    --capture-output

# ============================================
# Docker Compose - Development
# ============================================
docker-compose up --build

# ============================================
# Docker Compose - Production (detached)
# ============================================
docker-compose -f docker-compose.yml up -d --build

# ============================================
# View Logs
# ============================================
docker-compose logs -f api
docker-compose logs -f redis
```

### 8.5 Health Check Implementation

The health check endpoints are already implemented in [health.py](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/routes/health.py):

```python
# Already exists in app/api/routes/health.py

@router.get("/health")
async def health_check():
    """Basic health check - service is running."""
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat(),
        "service": "ai-persona-chat-api"
    }

@router.get("/health/ready")
async def readiness_check():
    """Readiness check - all dependencies available."""
    checks = {"api": True, "redis": False, "database": False}
    
    # Check Redis
    try:
        await redis_manager.client.ping()
        checks["redis"] = True
    except Exception:
        pass
    
    # Check Supabase
    try:
        supabase_client.table("characters").select("id").limit(1).execute()
        checks["database"] = True
    except Exception:
        pass
    
    all_healthy = all(checks.values())
    
    return Response(
        content=str({...}),
        status_code=200 if all_healthy else 503,
        media_type="application/json"
    )

@router.get("/health/live")
async def liveness_check():
    """Liveness check - process is responsive."""
    return {"status": "alive"}
```

### 8.6 Deployment Checklist

#### PRE-DEPLOYMENT

```
Environment & Secrets
──────────────────────────────────────────
[ ] All environment variables set in .env
[ ] Secrets not committed to git (.env in .gitignore)
[ ] TELEGRAM_BOT_TOKEN is valid (test with BotFather)
[ ] GROQ_API_KEY has sufficient quota
[ ] GEMINI_API_KEY has sufficient quota
[ ] SUPABASE_SERVICE_ROLE_KEY is service role (not anon)

Infrastructure
──────────────────────────────────────────
[ ] Redis accessible from API container
[ ] Supabase project is active
[ ] Database migrations applied (characters, conversations, messages tables)
[ ] Seed data inserted (persona records)

Networking
──────────────────────────────────────────
[ ] Domain configured (for Telegram webhook)
[ ] SSL certificate valid (Telegram requires HTTPS)
[ ] CORS origins include Telegram Mini App URL
[ ] Firewall allows inbound on port 8000 (or reverse proxy port)

Docker
──────────────────────────────────────────
[ ] Dockerfile builds successfully: docker build -t persona-api ./backend
[ ] Docker Compose starts: docker-compose up
[ ] Containers are healthy: docker-compose ps
```

#### POST-DEPLOYMENT VERIFICATION

```bash
# 1. Basic health check
curl https://your-domain.com/api/health
# Expected: {"status": "healthy", ...}

# 2. Readiness check (all deps)
curl https://your-domain.com/api/health/ready
# Expected: {"status": "ready", "checks": {"api": true, "redis": true, "database": true}}

# 3. List personas
curl https://your-domain.com/api/personas
# Expected: {"personas": [...], "total": N}

# 4. Test streaming (requires valid auth)
curl -N -H "Authorization: tma <initData>" \
     -H "Content-Type: application/json" \
     -d '{"content": "Hello", "persona_id": "atlas"}' \
     https://your-domain.com/api/chat/stream/atlas
# Expected: SSE events

# 5. Check Redis connection
docker-compose exec redis redis-cli ping
# Expected: PONG

# 6. Check logs for errors
docker-compose logs --tail=100 api | grep -i error
# Expected: No critical errors
```

#### Monitoring Checklist

```
[ ] Container logs are accessible
[ ] No secrets visible in logs
[ ] Rate limiting is functional (test with rapid requests)
[ ] SSE connections close properly on client disconnect
[ ] Fallback to Gemini works if Groq fails
```

---

## Final Summary

### Critical Actions (Do Before Launch)

| # | ACTION | PRIORITY | EFFORT |
|---|--------|----------|--------|
| 1 | Create Dockerfile | **P0** | 30 min |
| 2 | Create docker-compose.yml | **P0** | 30 min |
| 3 | Add global exception handler | **P0** | 15 min |
| 4 | Test health endpoints | **P0** | 10 min |
| 5 | Verify all env vars configured | **P0** | 15 min |

### Nice-to-Have Improvements

| # | IMPROVEMENT | PRIORITY | EFFORT |
|---|-------------|----------|--------|
| 1 | Token counting for context trimming | **P1** | 2 hrs |
| 2 | Request logging middleware | **P1** | 1 hr |
| 3 | `GET /api/chat/conversations` endpoint | **P1** | 1 hr |
| 4 | Atomic rate limiting with Lua script | **P2** | 2 hrs |
| 5 | Content filter detection in LLM service | **P2** | 1 hr |

### Technical Debt to Address Later

| ITEM | DESCRIPTION | IMPACT |
|------|-------------|--------|
| No UserRepo | Users only identified by Telegram ID, no persistence | Low - data comes from Telegram |
| Gemini pseudo-streaming | Returns full response, not true token stream | UX - fallback feels slower |
| Hardcoded mock tools | Mock data in tool_service.py | Low - for dev only |
| Non-atomic cache updates | Redis/DB updates are separate operations | Medium - potential stale cache |
| No metrics/APM | No Prometheus/DataDog integration | Medium - monitoring limited |

---

> **Document Status:** Complete  
> **Next Steps:** Create Dockerfile and docker-compose.yml, then run deployment checklist
