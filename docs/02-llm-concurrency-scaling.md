# Persona Chat Platform - LLM Architecture, Concurrency & API Scaling

> **Technical Documentation - Prompt 2 of 3**  
> Generated from codebase analysis of the AI Persona Chat Platform

---

## Table of Contents

- [4. LLM Prompt Construction & Fallback](#4-llm-prompt-construction--fallback)
- [5. Concurrency & Scaling Analysis](#5-concurrency--scaling-analysis)
- [9. Groq API Optimization](#9-groq-api-optimization)
- [Summary & Priority Actions](#summary--priority-actions)

---

## 4. LLM Prompt Construction & Fallback

### 4.1 System Prompt Retrieval

#### Storage Location
System prompts are stored in the **Supabase `characters` table** with a `system_prompt` column.

**From `persona_repo.py` (lines 62-80):**
```python
@staticmethod
async def get_system_prompt(persona_id: str) -> str:
    """Get the system prompt for a persona."""
    response = supabase_client.table(PersonaRepository.TABLE_NAME)\
        .select("system_prompt")\
        .eq("id", persona_id)\
        .single()\
        .execute()
    
    return response.data.get("system_prompt", "")
```

#### Fetch Flow in ChatService
**From `chat_service.py` (lines 51-54):**
```python
# 1. Get persona details
persona = await persona_repo.get_by_id_or_raise(persona_id)
system_prompt = persona.get("system_prompt", "You are a helpful assistant.")
character_type = persona.get("character_type", "general")
```

#### ⚠️ System Prompt Caching Status
**NOT FOUND IN CODEBASE** - System prompts are fetched from Supabase on every request. There is no Redis caching for persona data.

**Recommendation:** Add Redis caching for persona system prompts:
```python
async def get_cached_system_prompt(persona_id: str) -> str:
    cache_key = f"persona:prompt:{persona_id}"
    cached = await redis_manager.get(cache_key)
    if cached:
        return cached
    
    prompt = await persona_repo.get_system_prompt(persona_id)
    await redis_manager.set(cache_key, prompt, ex=3600)  # 1 hour TTL
    return prompt
```

---

### 4.2 Context Assembly

#### Message Format for LLM
**From `context_service.py` (lines 26-75):**
```python
async def get_context(
    self,
    conversation_id: str,
    max_messages: Optional[int] = None
) -> List[Dict[str, str]]:
    """
    Returns list of messages in LLM format:
    [{"role": "user", "content": "..."}, {"role": "assistant", "content": "..."}]
    """
```

#### Context Message Limit
**From `config.py` (lines 54-55):**
```python
max_context_messages: int = 20
context_ttl_seconds: int = 3600
```

| Setting | Value | Description |
|---------|-------|-------------|
| `max_context_messages` | 20 | Maximum messages included in LLM context |
| `context_ttl_seconds` | 3600 | Redis cache TTL (1 hour) |

#### Role Conversion
**From `context_service.py` (lines 58-70):**
```python
for msg in messages:
    role = "user" if msg["role"] == "user" else "assistant"
    
    # Include tool calls in content if present
    content = msg["content"]
    if msg.get("tool_name"):
        content = f"[Used tool: {msg['tool_name']}]\n{content}"
    
    context.append({
        "role": role,
        "content": content
    })
```

#### ⚠️ Token Counting Status
**NOT FOUND IN CODEBASE** - Only message count limiting is implemented (max 20 messages). No token counting or token-based truncation exists.

---

### 4.3 Tool Injection

#### Tool Schema Definition
**From `schemas/tools.py` (lines 18-55):**
```python
class ToolSchema(BaseModel):
    """Schema for tool definition (for LLM function calling)."""
    name: str
    description: str
    parameters: List[ToolParameter] = Field(default_factory=list)
    
    def to_openai_function(self) -> dict:
        """Convert to OpenAI function calling format."""
        return {
            "type": "function",
            "function": {
                "name": self.name,
                "description": self.description,
                "parameters": {
                    "type": "object",
                    "properties": properties,
                    "required": required
                }
            }
        }
```

#### Tool Registry by Persona Type
**From `schemas/tools.py` (lines 166-177):**
```python
TOOL_REGISTRY = {
    "travel": ATLAS_TOOLS,      # search_flights, search_hotels, get_travel_recommendations
    "food": FOODY_TOOLS,        # search_restaurants, get_recipe
    "movies": CINEMAX_TOOLS,    # search_movies, get_movie_details, get_recommendations
    "general": [],              # General personas don't have tools
}

def get_tools_for_persona(character_type: str) -> List[ToolSchema]:
    """Get tool schemas for a persona type."""
    return TOOL_REGISTRY.get(character_type, [])
```

| Persona Type | Tools Available |
|--------------|-----------------|
| `travel` | `search_flights`, `search_hotels`, `get_travel_recommendations` |
| `food` | `search_restaurants`, `get_recipe` |
| `movies` | `search_movies`, `get_movie_details`, `get_recommendations` |
| `general` | None |

---

### 4.4 Final Payload Construction

#### Groq API Payload
**From `llm_service.py` (lines 62-85):**
```python
async def _stream_groq(
    self,
    messages: List[Dict[str, str]],
    system_prompt: str,
    tools: Optional[List[ToolSchema]] = None
) -> AsyncGenerator[Dict[str, Any], None]:
    """Stream from Groq API."""
    formatted_messages = [
        {"role": "system", "content": system_prompt}
    ] + messages
    
    tool_defs = None
    if tools:
        tool_defs = [tool.to_openai_function() for tool in tools]
    
    stream = await self.groq_client.chat.completions.create(
        model=self.settings.groq_model,          # "llama-3.3-70b-versatile"
        messages=formatted_messages,
        tools=tool_defs,
        stream=True,
        max_tokens=2048,
        temperature=0.7
    )
```

#### Complete Payload Structure
```json
{
    "model": "llama-3.3-70b-versatile",
    "messages": [
        {"role": "system", "content": "[Persona system prompt from Supabase]"},
        {"role": "user", "content": "Previous user message 1"},
        {"role": "assistant", "content": "Previous assistant response 1"},
        {"role": "user", "content": "[Current user message]"}
    ],
    "tools": [
        {
            "type": "function",
            "function": {
                "name": "search_flights",
                "description": "Search for available flights between two cities",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "origin": {"type": "string", "description": "..."},
                        "destination": {"type": "string", "description": "..."}
                    },
                    "required": ["origin", "destination", "date"]
                }
            }
        }
    ],
    "stream": true,
    "max_tokens": 2048,
    "temperature": 0.7
}
```

---

### 4.5 Fallback Logic (Groq → Gemini)

#### Fallback Implementation
**From `llm_service.py` (lines 48-60):**
```python
async def stream_chat(
    self,
    messages: List[Dict[str, str]],
    system_prompt: str,
    tools: Optional[List[ToolSchema]] = None
) -> AsyncGenerator[Dict[str, Any], None]:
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

#### Fallback Analysis

| Question | Answer |
|----------|--------|
| **What exceptions trigger fallback?** | Any `Exception` from Groq (includes rate limits, timeouts, API errors) |
| **Retry attempts before fallback?** | ⚠️ **None** - Immediate fallback on first failure |
| **Is fallback transparent to user?** | ✅ Yes - User sees seamless response continuation |
| **Message format differences for Gemini?** | System prompt prepended to last message: `[System: {prompt}]\n\n{message}` |

#### Gemini Message Format Conversion
**From `llm_service.py` (lines 141-176):**
```python
async def _stream_gemini(self, messages, system_prompt, tools):
    # Convert to Gemini format
    gemini_history = []
    for msg in messages:
        role = "user" if msg["role"] == "user" else "model"
        gemini_history.append({
            "role": role,
            "parts": [msg["content"]]
        })
    
    chat = self.gemini_model.start_chat(
        history=gemini_history[:-1] if gemini_history else []
    )
    
    # System prompt prepended to last message
    last_message = gemini_history[-1]["parts"][0] if gemini_history else ""
    prompt_with_system = f"[System: {system_prompt}]\n\n{last_message}"
    
    response = await chat.send_message_async(prompt_with_system)
```

#### 🚨 Fallback Limitations

1. **No Tool Support in Gemini Fallback** - Tools are passed but not used
2. **No True Streaming** - Gemini returns full response at once
3. **No Retry Logic** - Consider adding `tenacity` retries for transient errors

---

## 5. Concurrency & Scaling Analysis

### 5.1 AsyncIO Flow Analysis

#### Request Flow Trace
```
POST /api/chat/stream/{persona_id}
│
├─→ await get_telegram_user()           # I/O: Header parsing (sync, no await)
├─→ await ChatRateLimiter.check_chat_limit()  # I/O: Redis ZRANGEBYSCORE
│
└─→ chat_service.stream_chat()
    ├─→ await persona_repo.get_by_id_or_raise()    # I/O: Supabase SELECT
    ├─→ await conversation_repo.get_or_create()    # I/O: Supabase SELECT/INSERT
    ├─→ await message_repo.create()                # I/O: Supabase INSERT
    ├─→ await context_service.add_message()        # I/O: Redis GET + SET
    ├─→ await context_service.get_context()        # I/O: Redis GET (cache hit) OR Supabase SELECT
    │
    └─→ async for event in llm_service.stream_chat():  # I/O: Groq API streaming
        ├─→ yield {"type": "token", ...}           # SSE yield to client
        │
        └─→ [If tool_call]:
            ├─→ await tool_service.execute_tool_mock()  # Sync mock (no I/O)
            └─→ async for in llm_service.stream_chat()  # I/O: Follow-up LLM call
    │
    ├─→ await message_repo.create()                # I/O: Supabase INSERT
    ├─→ await context_service.add_message()        # I/O: Redis SET
    └─→ await conversation_repo.increment_message_count()  # I/O: Supabase UPDATE (×2)
```

#### Await Points Analysis

| Await Point | Component | Est. Latency | Blocks Loop? | Concurrent? |
|-------------|-----------|--------------|--------------|-------------|
| `check_chat_limit()` | Redis | 1-5ms | ❌ No (async) | ✅ Yes |
| `persona_repo.get_by_id_or_raise()` | Supabase | 10-50ms | ⚠️ **Yes** (sync client) | ❌ No |
| `conversation_repo.get_or_create()` | Supabase | 20-80ms | ⚠️ **Yes** (sync client) | ❌ No |
| `message_repo.create()` | Supabase | 10-30ms | ⚠️ **Yes** (sync client) | ❌ No |
| `context_service.get_context()` | Redis | 1-5ms | ❌ No (async) | ✅ Yes |
| `llm_service.stream_chat()` | Groq API | 500-3000ms | ❌ No (async) | ✅ Yes |
| `context_service.add_message()` | Redis | 1-5ms | ❌ No (async) | ✅ Yes |

#### 🚨 Critical Finding: Supabase Client is Synchronous

**From `db/supabase.py`:**
```python
from supabase import create_client, Client
supabase_client: Client = create_client(settings.supabase_url, settings.supabase_service_role_key)
```

The standard `supabase-py` client is **synchronous** and blocks the event loop during database calls!

**Impact:**
- During the ~50-100ms of Supabase operations per request, no other requests can be processed
- This is the primary concurrency bottleneck

**Recommendation:** Use async Supabase client or wrap sync calls in `asyncio.to_thread()`:
```python
# Option 1: Use the async client
from supabase._async.client import AsyncClient, create_client

# Option 2: Wrap sync calls
result = await asyncio.to_thread(supabase_client.table(...).execute)
```

---

### 5.2 Theoretical Throughput Calculation

#### Given Parameters
| Metric | Value | Source |
|--------|-------|--------|
| Groq response time | 800ms avg | Assumption |
| Redis ops per request | 4 ops × 5ms = 20ms | `context_service` analysis |
| Supabase ops per request | 4 ops × 30ms = 120ms | `chat_service` analysis |
| Rate limit check | 5ms | Redis sliding window |

#### Scenario A: Current Implementation (Blocking Supabase)

```
Total blocking time per request: ~125ms (Supabase + Redis)
Total async time per request: ~800ms (Groq streaming)

With single worker, during 1 second:
- 1000ms / 125ms = ~8 sequential requests possible (blocking portion)

BUT: Groq streaming is async, so during 800ms of streaming:
- Other requests can start their Redis/Supabase phase

Effective concurrency (overlap model):
- Max concurrent Groq streams: ~10 (limited by connection pool)
- Throughput: ~10 RPS with full Groq utilization
```

**Bottleneck:** Supabase synchronous calls limit to ~8 RPS per worker

#### Scenario B: With Async Supabase (Recommended)

```
All I/O becomes non-blocking:
- Redis: 20ms total, async
- Supabase: 120ms total, async  
- Groq: 800ms, async

With proper async, single worker can handle:
- ~50-100 concurrent requests (limited by memory/file descriptors)
- Throughput: ~50+ RPS per worker
```

---

### 5.3 EventSourceResponse Under Load

#### SSE Implementation
**From `api/routes/chat.py` (lines 55-101):**
```python
async def generate():
    """Generate SSE events from chat stream."""
    async for event in chat_service.stream_chat(...):
        yield {
            "event": event.type,
            "data": json.dumps(event_data)
        }

return EventSourceResponse(generate())
```

#### Behavior Under Load

| Scenario | Behavior | Analysis |
|----------|----------|----------|
| **50 concurrent streams** | ✅ Handled | Each is an async generator, minimal memory per stream |
| **Client disconnects** | ⚠️ **Partial** | Generator continues until next `yield` checks `Request.is_disconnected()` |
| **Slow clients (backpressure)** | ⚠️ **Risk** | SSE buffers in memory; slow clients can cause memory growth |

#### 🚨 Missing Disconnect Detection

**NOT FOUND IN CODEBASE** - No explicit `request.is_disconnected()` check in the streaming loop.

**Recommendation:** Add disconnect detection:
```python
async def generate():
    try:
        async for event in chat_service.stream_chat(...):
            if await request.is_disconnected():
                logger.info("Client disconnected, stopping stream")
                break
            yield {"event": event.type, "data": json.dumps(event_data)}
    except asyncio.CancelledError:
        logger.info("Stream cancelled")
```

---

### 5.4 Configuration Recommendations

#### Uvicorn Configuration
```yaml
# uvicorn.yaml or command line

# Development (single worker for debugging)
workers: 1
timeout_keep_alive: 120  # Long for SSE streams

# Production
workers: 4                # 2-4 × CPU cores for I/O bound
timeout_keep_alive: 120   # Must exceed max stream duration
limit_concurrency: 100    # Per-worker connection limit
```

#### Gunicorn + Uvicorn (Production)
```python
# gunicorn.conf.py
import multiprocessing

workers = multiprocessing.cpu_count() * 2 + 1
worker_class = "uvicorn.workers.UvicornWorker"
timeout = 120              # For long SSE streams
keepalive = 120
max_requests = 1000        # Recycle workers to prevent memory leaks
max_requests_jitter = 50   # Prevent thundering herd
```

#### Redis Connection Pool
**From `redis_client.py` (line 30):**
```python
self._pool = ConnectionPool.from_url(
    settings.redis_url,
    max_connections=10,  # Current setting
    decode_responses=True
)
```

| Setting | Current | Recommended | Reason |
|---------|---------|-------------|--------|
| `max_connections` | 10 | **50** | Support 50 concurrent streams per worker |

**Recommendation:**
```python
max_connections = 50  # 10-15 connections per expected concurrent stream
```

#### Supabase Connection Pool
⚠️ **NOT CONFIGURED IN CODEBASE** - The sync Supabase client doesn't expose connection pooling.

**Recommendation:** Use `postgrest-py` with aiohttp session:
```python
# Enhanced async setup
import aiohttp

async def get_supabase_session():
    connector = aiohttp.TCPConnector(
        limit=50,           # Total connections
        limit_per_host=50,  # Connections to Supabase
        ttl_dns_cache=300   # DNS cache TTL
    )
    return aiohttp.ClientSession(connector=connector)
```

---

## 9. Groq API Optimization

### 9.1 Breaking Point Analysis

#### Current Groq Limits (Config)
**From `config.py` (lines 49-51):**
```python
rate_limit_requests_per_minute: int = 30
rate_limit_tokens_per_minute: int = 10000
```

> **Note:** The prompt mentions 6,000 TPM for free tier, but config shows 10,000. Verify actual Groq dashboard limits.

#### Breaking Point Calculation

```
Scenario: 50 users, each sends 1 message every 10 seconds

Requests per minute:
  50 users × 6 messages/min = 300 RPM
  ❌ Exceeds 30 RPM by 10×

Tokens per minute (estimated):
  Each request: ~150 input + ~350 output = 500 tokens avg
  300 requests × 500 tokens = 150,000 TPM
  ❌ Exceeds 6,000 TPM by 25×
```

#### Current Rate Limit Error Handling

**From `api/routes/chat.py` (lines 50-53):**
```python
is_allowed, reason = await ChatRateLimiter.check_chat_limit(user_id)
if not is_allowed:
    raise HTTPException(status_code=429, detail=reason)
```

**From `rate_limiter.py` (lines 157-165):**
```python
if request_count >= settings.rate_limit_requests_per_minute:
    return False, "Too many requests. Please wait a moment."

if token_count * 100 >= settings.rate_limit_tokens_per_minute:
    return False, "Token limit reached. Please wait a moment."
```

#### What Happens at Groq 429?

1. `LLMService._stream_groq()` raises exception from Groq SDK
2. Caught by `stream_chat()`, falls back to Gemini
3. If Gemini also fails → user sees error

**⚠️ Issue:** Per-user rate limiting doesn't prevent global Groq 429 errors. Multiple users can still exceed the **account-level** Groq limit.

---

### 9.2 Semantic Caching Design

#### Integration Point
Insert **before** `llm_service.stream_chat()` in `chat_service.py`:

```python
# app/services/smart_cache_service.py

import hashlib
import json
from typing import Optional, AsyncGenerator

class SemanticCache:
    """
    Cache responses for semantically similar queries.
    Uses simple hash-based matching for MVP, can upgrade to embeddings.
    """
    
    CACHE_PREFIX = "semantic_cache"
    CACHE_TTL = 3600  # 1 hour
    
    # Normalized patterns for common queries
    SIMILARITY_GROUPS = {
        "greeting": {"hello", "hi", "hey", "hola", "greetings", "good morning", "good evening"},
        "farewell": {"bye", "goodbye", "see you", "later", "take care", "cya"},
        "identity": {"who are you", "what are you", "what's your name", "tell me about yourself"},
        "capabilities": {"what can you do", "help", "how can you help", "what do you know"},
    }
    
    def __init__(self, redis_manager):
        self.redis = redis_manager
    
    def _normalize_message(self, message: str) -> str:
        """Normalize message for comparison."""
        return message.lower().strip().rstrip("?!.")
    
    def _get_similarity_group(self, message: str) -> Optional[str]:
        """Check if message matches a similarity group."""
        normalized = self._normalize_message(message)
        words = set(normalized.split())
        
        for group, patterns in self.SIMILARITY_GROUPS.items():
            if words & patterns:  # Intersection
                return group
        return None
    
    def _get_cache_key(self, persona_id: str, message: str) -> str:
        """Generate cache key."""
        # Check similarity groups first
        group = self._get_similarity_group(message)
        if group:
            return f"{self.CACHE_PREFIX}:{persona_id}:group:{group}"
        
        # Fall back to exact hash
        normalized = self._normalize_message(message)
        msg_hash = hashlib.md5(normalized.encode()).hexdigest()[:12]
        return f"{self.CACHE_PREFIX}:{persona_id}:hash:{msg_hash}"
    
    async def get_cached_response(
        self,
        persona_id: str,
        user_message: str
    ) -> Optional[str]:
        """Get cached response if available."""
        cache_key = self._get_cache_key(persona_id, user_message)
        
        try:
            cached = await self.redis.get(cache_key)
            if cached:
                logger.info(f"Semantic cache hit for {persona_id}")
                return cached
        except Exception as e:
            logger.warning(f"Cache read failed: {e}")
        
        return None
    
    async def cache_response(
        self,
        persona_id: str,
        user_message: str,
        response: str
    ) -> None:
        """Cache a response."""
        cache_key = self._get_cache_key(persona_id, user_message)
        
        try:
            await self.redis.set(cache_key, response, ex=self.CACHE_TTL)
            logger.debug(f"Cached response for {cache_key}")
        except Exception as e:
            logger.warning(f"Cache write failed: {e}")
```

---

### 9.3 Rule-Based Interception

#### Persona-Specific Static Responses

```python
# app/services/rule_engine.py

import re
from typing import Optional, Dict

class RuleBasedResponder:
    """
    Handle predictable queries without burning LLM tokens.
    Returns persona-specific static responses.
    """
    
    PATTERNS = [
        (r"^(hi|hello|hey|hola)[\s!]*$", "greeting"),
        (r"^(bye|goodbye|see you|later)[\s!]*$", "farewell"),
        (r"(who are you|what are you|your name)", "identity"),
        (r"(help|what can you do)", "capabilities"),
        (r"^(thanks|thank you|thx)[\s!]*$", "thanks"),
    ]
    
    # Persona-specific responses
    STATIC_RESPONSES: Dict[str, Dict[str, str]] = {
        "travel": {
            "greeting": "Hey there, fellow traveler! ✈️ Ready to explore the world? Where are you dreaming of going?",
            "farewell": "Safe travels! 🌍 Come back whenever you need trip planning help!",
            "identity": "I'm Atlas, your AI travel companion! I can help you search flights, find hotels, and discover amazing destinations.",
            "capabilities": "I can help you with:\n• 🔍 Flight searches\n• 🏨 Hotel recommendations\n• 📍 Travel tips & hidden gems\n\nJust tell me where you want to go!",
            "thanks": "You're welcome! Happy travels! 🎒",
        },
        "food": {
            "greeting": "Hey foodie! 🍽️ What culinary adventure are we embarking on today?",
            "farewell": "Bon appétit! Come back when you're hungry for more food inspiration! 🧑‍🍳",
            "identity": "I'm Foody, your AI culinary guide! I know restaurants, recipes, and all things delicious.",
            "capabilities": "I can help you with:\n• 🍴 Restaurant recommendations\n• 📖 Recipe ideas\n• 🌶️ Cuisine exploration\n\nWhat are you craving?",
            "thanks": "My pleasure! Enjoy your meal! 😋",
        },
        "movies": {
            "greeting": "Hey there, cinephile! 🎬 Ready for some movie magic?",
            "farewell": "Until next time! May your watchlist never be empty! 🍿",
            "identity": "I'm Cinemax, your AI movie buff! I live and breathe films, from classics to the latest releases.",
            "capabilities": "I can help you with:\n• 🎥 Movie recommendations\n• 📊 Film details & ratings\n• 🎭 Finding your next watch\n\nWhat genre are you in the mood for?",
            "thanks": "Enjoy the show! 🎞️",
        },
        "general": {
            "greeting": "Hello! 👋 How can I help you today?",
            "farewell": "Goodbye! Feel free to chat anytime!",
            "identity": "I'm your AI assistant, here to help with whatever you need!",
            "capabilities": "I'm here to chat and help with your questions. What's on your mind?",
            "thanks": "You're welcome! 😊",
        },
    }
    
    def __init__(self):
        self._compiled_patterns = [
            (re.compile(pattern, re.IGNORECASE), category)
            for pattern, category in self.PATTERNS
        ]
    
    def get_static_response(
        self,
        character_type: str,
        message: str
    ) -> Optional[str]:
        """
        Check if message matches a pattern and return static response.
        Returns None if no match (should use LLM).
        """
        message = message.strip()
        
        for pattern, category in self._compiled_patterns:
            if pattern.search(message):
                persona_responses = self.STATIC_RESPONSES.get(
                    character_type, 
                    self.STATIC_RESPONSES["general"]
                )
                return persona_responses.get(category)
        
        return None


# Singleton
rule_engine = RuleBasedResponder()
```

---

### 9.4 Context Summarization

#### Current Context Approach
```
[msg1, msg2, msg3, ..., msg18, msg19, msg20, new_msg]
→ 20 messages × ~100 tokens = 2000 input tokens
```

#### Optimized Approach with Summarization
```
[summary_of_msg1_to_15, msg16, msg17, msg18, msg19, msg20, new_msg]
→ 1 summary (200 tokens) + 5 messages (500 tokens) = 700 input tokens
→ 65% reduction!
```

#### Implementation with Existing ContextService

```python
# app/services/context_service.py - Enhanced

class ContextService:
    SUMMARIZE_THRESHOLD = 15  # Summarize when > 15 messages
    KEEP_RECENT = 5           # Keep last 5 messages unsummarized
    
    async def get_context_with_summary(
        self,
        conversation_id: str
    ) -> List[Dict[str, str]]:
        """Get context with automatic summarization for long conversations."""
        
        # Get full context from cache/DB
        all_messages = await self.get_context(conversation_id)
        
        if len(all_messages) <= self.SUMMARIZE_THRESHOLD:
            return all_messages
        
        # Check for existing summary
        summary = await self.get_summary(conversation_id)
        
        if summary:
            # Return summary + recent messages
            return [
                {"role": "system", "content": f"Previous conversation summary: {summary}"},
                *all_messages[-self.KEEP_RECENT:]
            ]
        
        # Generate new summary for older messages
        messages_to_summarize = all_messages[:-self.KEEP_RECENT]
        summary = await self._generate_summary(messages_to_summarize)
        
        # Cache the summary
        await self.set_summary(conversation_id, summary)
        
        return [
            {"role": "system", "content": f"Previous conversation summary: {summary}"},
            *all_messages[-self.KEEP_RECENT:]
        ]
    
    async def _generate_summary(
        self,
        messages: List[Dict[str, str]]
    ) -> str:
        """Generate a summary of messages using LLM (with low token budget)."""
        from app.services.llm_service import llm_service
        
        # Create a compressed representation
        message_text = "\n".join([
            f"{m['role']}: {m['content'][:100]}..."  # Truncate long messages
            for m in messages
        ])
        
        summary = await llm_service.complete_single(
            prompt=f"Summarize this conversation briefly (2-3 sentences):\n{message_text}",
            system_prompt="You are a concise summarizer. Extract key topics and context."
        )
        
        return summary
```

---

### 9.5 SmartCacheLayer Implementation

#### Complete, Integration-Ready Implementation

```python
# app/services/smart_cache_service.py

import logging
from typing import Optional, AsyncGenerator

from app.core.redis_client import redis_manager
from app.repositories.persona_repo import PersonaRepository

logger = logging.getLogger(__name__)


class SmartCacheService:
    """
    Intelligent caching layer that combines:
    1. Rule-based static responses (zero LLM cost)
    2. Semantic caching (reduced duplicate LLM calls)
    3. Metrics tracking for optimization
    """
    
    METRICS_KEY = "smart_cache:metrics"
    
    def __init__(self):
        from app.services.rule_engine import rule_engine
        from app.services.semantic_cache import SemanticCache
        
        self.rule_engine = rule_engine
        self.semantic_cache = SemanticCache(redis_manager)
    
    async def try_get_cached_response(
        self,
        persona_id: str,
        character_type: str,
        user_message: str,
        conversation_id: str
    ) -> Optional[AsyncGenerator[str, None]]:
        """
        Attempt to get a cached/static response.
        
        Returns:
            AsyncGenerator yielding the response if cached/static,
            None if LLM call is needed.
        """
        # 1. Try rule-based first (fastest, zero cost)
        static_response = self.rule_engine.get_static_response(
            character_type=character_type,
            message=user_message
        )
        
        if static_response:
            logger.info(f"Rule-based hit for '{user_message[:30]}...'")
            await self._record_metric("rule_hit")
            return self._wrap_as_generator(static_response)
        
        # 2. Try semantic cache
        cached_response = await self.semantic_cache.get_cached_response(
            persona_id=persona_id,
            user_message=user_message
        )
        
        if cached_response:
            logger.info(f"Semantic cache hit for '{user_message[:30]}...'")
            await self._record_metric("cache_hit")
            return self._wrap_as_generator(cached_response)
        
        # 3. No cache hit - need LLM
        await self._record_metric("cache_miss")
        return None
    
    async def cache_llm_response(
        self,
        persona_id: str,
        user_message: str,
        response: str
    ) -> None:
        """Cache an LLM response for future use."""
        # Only cache reasonably-sized responses (not tool-heavy ones)
        if len(response) < 2000 and "[Used tool:" not in response:
            await self.semantic_cache.cache_response(
                persona_id=persona_id,
                user_message=user_message,
                response=response
            )
    
    async def _wrap_as_generator(self, response: str) -> AsyncGenerator[str, None]:
        """Wrap a static response as an async generator for streaming compatibility."""
        # Simulate streaming by yielding chunks
        chunk_size = 20  # Characters per chunk
        for i in range(0, len(response), chunk_size):
            yield response[i:i + chunk_size]
    
    async def _record_metric(self, metric_type: str) -> None:
        """Record cache metrics for monitoring."""
        try:
            await redis_manager.client.hincrby(
                self.METRICS_KEY,
                metric_type,
                1
            )
        except Exception as e:
            logger.debug(f"Failed to record metric: {e}")
    
    async def get_metrics(self) -> dict:
        """Get cache performance metrics."""
        try:
            metrics = await redis_manager.hgetall(self.METRICS_KEY)
            return {
                "rule_hits": int(metrics.get("rule_hit", 0)),
                "cache_hits": int(metrics.get("cache_hit", 0)),
                "cache_misses": int(metrics.get("cache_miss", 0)),
            }
        except Exception:
            return {}


# Singleton instance
smart_cache_service = SmartCacheService()
```

#### Integration with ChatService

**Modify `chat_service.py` (add to `stream_chat` method before LLM call):**

```python
# In ChatService.stream_chat(), after step 4 (context_service.add_message):

from app.services.smart_cache_service import smart_cache_service

# 4.5 Try smart cache before LLM
cached = await smart_cache_service.try_get_cached_response(
    persona_id=persona_id,
    character_type=character_type,
    user_message=user_message,
    conversation_id=conversation_id
)

if cached:
    # Stream from cache instead of LLM
    full_response = ""
    async for chunk in cached:
        full_response += chunk
        yield StreamEvent(type="token", content=chunk)
    
    # Save to DB (same as LLM flow)
    await message_repo.create(
        conversation_id=conversation_id,
        role="persona",
        content=full_response
    )
    await context_service.add_message(conversation_id, "persona", full_response)
    
    yield StreamEvent(type="complete", content=full_response, ...)
    return  # Skip LLM call

# 5. Proceed with LLM if no cache hit...
```

---

## Summary & Priority Actions

### 🚨 Critical Issues

| Issue | Impact | Priority |
|-------|--------|----------|
| **Supabase client is synchronous** | Blocks event loop, limits to ~8 RPS | 🔴 P0 |
| **No retry before Groq fallback** | Immediate failover on transient errors | 🟠 P1 |
| **No client disconnect detection** | Wasted resources on abandoned streams | 🟠 P1 |
| **No system prompt caching** | Extra Supabase query per request | 🟡 P2 |

### ⚠️ Scaling Limitations

| Limitation | Current State | Recommendation |
|------------|---------------|----------------|
| Groq RPM limit | 30 RPM global | Implement queue + SmartCacheLayer |
| Supabase sync | Blocking I/O | Migrate to async client |
| Token counting | None | Add TikToken for accurate limits |
| Connection pools | Under-configured | Redis: 50, Supabase: pooled |

### ✅ Priority Implementation Order

1. **Immediate (P0):**
   - Add `asyncio.to_thread()` wrapper for Supabase calls
   - Implement client disconnect detection in SSE loop

2. **Short-term (P1):**
   - Deploy `SmartCacheService` with rule-based + semantic caching
   - Add `tenacity` retry (2 attempts) before Gemini fallback
   - Cache persona system prompts in Redis

3. **Medium-term (P2):**
   - Implement context summarization for long conversations
   - Add global rate limiting (across all users) for Groq API
   - Migrate to fully async Supabase client

### 📊 Expected Improvements

| Optimization | Token Savings | Latency Improvement |
|--------------|---------------|---------------------|
| Rule-based responses | 100% (on hits) | ~800ms faster |
| Semantic caching | 100% (on hits) | ~800ms faster |
| Context summarization | ~65% | Marginal |
| Async Supabase | - | 5-10× concurrent capacity |

---

> **Document generated:** 2026-01-22  
> **Codebase version:** As analyzed from `/Users/adityashandilya/Downloads/purpose/backend/`
