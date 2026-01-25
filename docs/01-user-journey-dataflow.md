# Persona Chat Platform - Technical Documentation
## Prompt 1: User Journey, Data Flow & Redis Architecture

**Version:** 2.0  
**Generated:** 2026-01-22  
**Application:** Persona Chat Platform - Telegram Mini App with AI Personalities

---

## Table of Contents

1. [Complete User Journey](#1-complete-user-journey)
2. [Single Message Data Flow Timeline](#2-single-message-data-flow-timeline)
3. [Redis Caching Strategy](#3-redis-caching-strategy)
4. [Summary & Next Steps](#summary--next-steps)

---

## 1. Complete User Journey

### Overview: Mini App → AI Response

This section documents every step from opening the Telegram Mini App to receiving a streaming AI response.

### Code Flow Reference

```
main.py:create_app() → router includes → 
  chat.py:stream_chat() → 
    telegram_auth.py:get_telegram_user() → 
    rate_limiter.py:ChatRateLimiter.check_chat_limit() → 
    chat_service.py:ChatService.stream_chat() → 
      persona_repo.py:get_by_id_or_raise() →
      conversation_repo.py:get_or_create() →
      message_repo.py:create() →
      context_service.py:add_message() →
      context_service.py:get_context() →
      llm_service.py:stream_chat() → 
      message_repo.py:create() →
      context_service.py:add_message()
```

---

### Step 1: User Opens Telegram Mini App

| Aspect | Detail |
|--------|--------|
| **UI State** | Telegram client opens Mini App WebView, shows loading indicator |
| **Trigger** | User clicks `/start` command or Menu Button in Telegram |
| **Request/Response** | Telegram loads the React app from the deployed URL |
| **Redis Commands** | None |
| **Database Ops** | None |
| **Error Handling** | If Mini App URL unreachable, Telegram shows connection error |

---

### Step 2: React App Initializes & Retrieves InitData

| Aspect | Detail |
|--------|--------|
| **UI State** | React app shows initial loading state / splash screen |
| **Request/Response** | `window.Telegram.WebApp.initData` is accessed from the Telegram SDK |
| **InitData Structure** | URL-encoded string containing: `user`, `auth_date`, `hash`, `chat_instance`, `chat_type`, `start_param` |
| **Redis Commands** | None |
| **Database Ops** | None |
| **Error Handling** | If not running inside Telegram, `initData` will be empty |

**InitData Example (decoded):**
```
user=%7B%22id%22%3A123456789%2C%22first_name%22%3A%22John%22%2C%22last_name%22%3A%22Doe%22%2C%22username%22%3A%22johndoe%22%7D&
auth_date=1706000000&
hash=a1b2c3d4e5f6...
```

---

### Step 3: Frontend Calls POST /api/chat/stream/{persona_id}

| Aspect | Detail |
|--------|--------|
| **UI State** | User types message, UI shows send button / typing state |
| **Endpoint** | `POST /api/chat/stream/{persona_id}` |
| **Headers** | `Authorization: tma <initData>` <br> `Content-Type: application/json` |
| **Request Body** | `{"content": "Find hotels in Goa", "persona_id": "atlas"}` |
| **Redis Commands** | None (at this step) |
| **Database Ops** | None (at this step) |
| **Error Handling** | Network timeout shows error toast on frontend |

**Request Example:**
```http
POST /api/chat/stream/atlas HTTP/1.1
Host: api.example.com
Authorization: tma user=%7B%22id%22...&auth_date=...&hash=...
Content-Type: application/json

{
  "content": "Find hotels in Goa",
  "persona_id": "atlas"
}
```

**Code Reference:** [chat.py:28-101](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/routes/chat.py#L28-L101)

---

### Step 4: Backend Auth Middleware Validates InitData (HMAC-SHA256)

| Aspect | Detail |
|--------|--------|
| **UI State** | Loading spinner continues |
| **Request/Response** | Middleware intercepts request before route handler |
| **Validation Steps** | 1. Extract `initData` from `Authorization: tma <data>` header or query param<br>2. Parse query string into key-value pairs<br>3. Remove `hash` field, sort remaining alphabetically<br>4. Create `data_check_string` in format `key=value\n`<br>5. Compute `secret_key = HMAC-SHA256("WebAppData", bot_token)`<br>6. Compute `hash = HMAC-SHA256(secret_key, data_check_string)`<br>7. Compare computed hash with received hash (constant-time) |
| **Redis Commands** | None |
| **Database Ops** | None |
| **Success Result** | `request.state.telegram_user` populated with user data |
| **Error Handling** | Returns `HTTP 401` with `"Invalid Telegram authentication"` |

**Code Reference:** [security.py:16-87](file:///Users/adityashandilya/Downloads/purpose/backend/app/core/security.py#L16-L87)

**HMAC Validation Flow:**
```python
# From security.py:validate_telegram_init_data()

# Step 1: Compute secret key
secret_key = hmac.new(
    b"WebAppData",
    settings.telegram_bot_token.encode(),
    hashlib.sha256
).digest()

# Step 2: Compute hash of data_check_string
computed_hash = hmac.new(
    secret_key,
    data_check_string.encode(),
    hashlib.sha256
).hexdigest()

# Step 3: Constant-time comparison
if not hmac.compare_digest(computed_hash, received_hash):
    return None  # Invalid
```

**Auth Freshness Check:**
```python
# From security.py:102-118
def is_auth_fresh(validated_data: Dict, max_age_seconds: int = 86400) -> bool:
    auth_date = validated_data.get('auth_date', 0)
    current_time = int(time.time())
    return (current_time - auth_date) <= max_age_seconds  # 24 hours
```

---

### Step 5: Backend Rate Limiter Checks Redis Limits

| Aspect | Detail |
|--------|--------|
| **UI State** | Loading spinner continues |
| **Rate Limit Keys** | `chat_requests:{user_id}` - Request count (Sorted Set)<br>`chat_tokens:{user_id}` - Token usage (Sorted Set) |
| **Redis Commands** | `ZREMRANGEBYSCORE` - Remove entries older than 60s window<br>`ZCARD` - Count entries in current window |
| **Check Logic** | Request count < 30/min AND Token count < 10,000/min |
| **Database Ops** | None |
| **Success Result** | Continues to ChatService |
| **Error Handling** | Returns `HTTP 429` with `"Too many requests. Please wait a moment."` |

**Code Reference:** [rate_limiter.py:128-171](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/middleware/rate_limiter.py#L128-L171)

**Rate Limit Check Implementation:**
```python
# From rate_limiter.py:ChatRateLimiter.check_chat_limit()

request_key = f"chat_requests:{user_id}"
token_key = f"chat_tokens:{user_id}"

current_time = int(time.time())
window_start = current_time - 60

# Clean old entries and count current
await redis.zremrangebyscore(request_key, 0, window_start)
request_count = await redis.zcard(request_key)

if request_count >= settings.rate_limit_requests_per_minute:  # 30
    return False, "Too many requests. Please wait a moment."

# Similar check for tokens
await redis.zremrangebyscore(token_key, 0, window_start)
token_count = await redis.zcard(token_key)

if token_count * 100 >= settings.rate_limit_tokens_per_minute:  # 10000
    return False, "Token limit reached. Please wait a moment."

return True, ""
```

---

### Step 6: ChatService Orchestrates Context Retrieval + LLM Call

| Aspect | Detail |
|--------|--------|
| **UI State** | Loading spinner → transitions to typing indicator |
| **Orchestration Steps** | 1. Get persona details from DB<br>2. Get/create conversation<br>3. Save user message to DB<br>4. Add message to context cache<br>5. Retrieve full context<br>6. Get tools for persona type<br>7. Stream LLM response<br>8. Save assistant response to DB<br>9. Update context cache |
| **Redis Commands** | `GET context:{conversation_id}` - Retrieve cached context<br>`SET context:{conversation_id}` - Update context |
| **Database Ops** | `SELECT * FROM characters WHERE id = ?`<br>`SELECT/INSERT INTO conversations`<br>`INSERT INTO messages` (user message)<br>`SELECT * FROM messages` (if cache miss)<br>`INSERT INTO messages` (assistant response) |
| **Error Handling** | Yields `StreamEvent(type="error", error="...")` |

**Code Reference:** [chat_service.py:33-185](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/chat_service.py#L33-L185)

**ChatService Orchestration Flow:**
```python
# From chat_service.py:ChatService.stream_chat()

# 1. Get persona
persona = await persona_repo.get_by_id_or_raise(persona_id)
system_prompt = persona.get("system_prompt", "You are a helpful assistant.")

# 2. Get or create conversation
conversation = await conversation_repo.get_or_create(user_id, persona_id)
conversation_id = conversation["id"]

# 3. Save user message
user_msg = await message_repo.create(
    conversation_id=conversation_id,
    role="user",
    content=user_message
)

# 4. Add to context cache
await context_service.add_message(conversation_id, "user", user_message)

# 5. Get conversation context
context = await context_service.get_context(conversation_id)

# 6. Get tools for persona
tools = get_tools_for_persona(character_type)

# 7. Stream LLM response
async for event in llm_service.stream_chat(
    messages=context,
    system_prompt=system_prompt,
    tools=tools if tools else None
):
    yield StreamEvent(...)
```

---

### Step 7: Backend Streams Response via SSE (Server-Sent Events)

| Aspect | Detail |
|--------|--------|
| **UI State** | Tokens appear progressively in chat bubble |
| **Response Type** | `text/event-stream` via `EventSourceResponse` |
| **Event Types** | `token` - New text chunk<br>`tool_call` - Tool invocation<br>`tool_result` - Tool execution result<br>`complete` - Final message with metadata<br>`error` - Error occurred |
| **Redis Commands** | Post-stream: `ZADD chat_requests:{user_id}` and `ZADD chat_tokens:{user_id}` |
| **Database Ops** | `INSERT INTO messages` (assistant response at stream completion) |
| **Error Handling** | Yields error event, closes stream |

**Code Reference:** [chat.py:55-99](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/routes/chat.py#L55-L99)

**SSE Generator Implementation:**
```python
# From chat.py:stream_chat() → generate()

async def generate():
    try:
        async for event in chat_service.stream_chat(...):
            event_data = {
                "type": event.type,
            }
            
            if event.content:
                event_data["content"] = event.content
            if event.tool_name:
                event_data["tool_name"] = event.tool_name
            if event.tool_input:
                event_data["tool_input"] = event.tool_input
            if event.message:
                event_data["message"] = {
                    "id": event.message.id,
                    "conversation_id": event.message.conversation_id,
                    "role": event.message.role,
                    "content": event.message.content,
                    "created_at": event.message.created_at.isoformat()
                }
            if event.error:
                event_data["error"] = event.error
            
            yield {
                "event": event.type,
                "data": json.dumps(event_data)
            }
        
        # Record usage after successful stream
        await ChatRateLimiter.record_chat_usage(user_id, estimated_tokens=500)
        
    except Exception as e:
        yield {
            "event": "error",
            "data": json.dumps({"type": "error", "error": str(e)})
        }

return EventSourceResponse(generate())
```

---

### Step 8: Frontend Renders Tokens Progressively

| Aspect | Detail |
|--------|--------|
| **UI State** | Chat bubble grows as tokens arrive; typing indicator disappears |
| **EventSource Handling** | Frontend uses `EventSource` or `fetch` with SSE parsing |
| **Token Rendering** | Each `token` event appends content to the displayed message |
| **Completion** | `complete` event signals end, stores final message in local state |
| **Redis Commands** | None (frontend) |
| **Database Ops** | None (frontend) |
| **Error Handling** | `error` event shows error toast, enables retry |

---

## 2. Single Message Data Flow Timeline

### Scenario: "Find hotels in Goa" → Persona ID "atlas"

```
TIMESTAMP  │ COMPONENT                │ ACTION                                    │ DATA/PAYLOAD
───────────┼──────────────────────────┼───────────────────────────────────────────┼─────────────────────────────────────────
T+0ms      │ React Frontend           │ User clicks send                          │ {content: "Find hotels in Goa"}
T+2ms      │ React Frontend           │ POST /api/chat/stream/atlas               │ Headers: Authorization: tma ...
T+5ms      │ FastAPI Router           │ Receive request                           │ Route: chat.py:stream_chat()
T+8ms      │ TelegramAuthMiddleware   │ Extract initData from header              │ Authorization: tma user=%7B%22id...
T+12ms     │ security.py              │ Parse query string, extract hash          │ data = {user: {...}, auth_date: ...}
T+15ms     │ security.py              │ Compute HMAC-SHA256                       │ secret_key from bot_token
T+18ms     │ security.py              │ Compare hashes (constant-time)            │ ✓ Valid
T+20ms     │ security.py              │ Check auth freshness                      │ auth_date within 24h ✓
T+22ms     │ telegram_auth.py         │ Set request.state.telegram_user           │ {id: 123456789, first_name: "John"...}
T+25ms     │ ChatRateLimiter          │ ZREMRANGEBYSCORE chat_requests:123...     │ Remove entries older than 60s
T+28ms     │ ChatRateLimiter          │ ZCARD chat_requests:123456789             │ Count: 5 (under limit of 30)
T+30ms     │ ChatRateLimiter          │ ZREMRANGEBYSCORE chat_tokens:123...       │ Clean token tracking
T+32ms     │ ChatRateLimiter          │ ZCARD chat_tokens:123456789               │ Count: 20 (~2000 tokens, under 10000)
T+35ms     │ chat.py                  │ Rate limit passed, call ChatService       │ user_id=123456789, persona_id="atlas"
T+40ms     │ ChatService              │ persona_repo.get_by_id_or_raise()         │ SELECT * FROM characters WHERE id=...
T+55ms     │ Supabase                 │ Return persona data                       │ {name: "Atlas", system_prompt: "..."}
T+60ms     │ ChatService              │ conversation_repo.get_or_create()         │ user_id=123456789, character_id=atlas
T+75ms     │ Supabase                 │ SELECT/INSERT conversation                │ {id: "conv_abc123", user_id: 123...}
T+80ms     │ ChatService              │ message_repo.create() - user message      │ {role: "user", content: "Find hotels..."}
T+95ms     │ Supabase                 │ INSERT INTO messages                      │ Returns: {id: "msg_001", created_at...}
T+100ms    │ ContextService           │ add_message() to cache                    │ GET context:conv_abc123
T+103ms    │ Redis                    │ GET context:conv_abc123                   │ Cache HIT: [...previous messages]
T+105ms    │ ContextService           │ Append new message to context             │ context.append({role: "user", ...})
T+108ms    │ Redis                    │ SET context:conv_abc123 (TTL: 3600s)      │ JSON array of messages
T+110ms    │ ContextService           │ get_context() for LLM                     │ GET context:conv_abc123
T+112ms    │ Redis                    │ GET context:conv_abc123                   │ Cache HIT: [10 messages]
T+115ms    │ ChatService              │ get_tools_for_persona("travel")           │ Returns: [search_flights, search_hotels...]
T+118ms    │ LLMService               │ Build messages array                      │ [{role: "system", content: "..."}, ...]
T+120ms    │ LLMService               │ _stream_groq() - create request           │ model: llama-3.3-70b-versatile
T+125ms    │ Groq API                 │ POST chat.completions (streaming)         │ messages: [...], tools: [...], stream: true
T+300ms    │ Groq API                 │ First chunk received                      │ delta.content: "I'd be"
T+302ms    │ LLMService               │ Yield token event                         │ {type: "token", content: "I'd be"}
T+304ms    │ chat.py                  │ SSE yield                                 │ event: token, data: {...}
T+306ms    │ React Frontend           │ EventSource receives                      │ Append "I'd be" to UI
T+350ms    │ Groq API                 │ Chunk received                            │ delta.content: " happy to"
T+352ms    │ LLMService               │ Yield token event                         │ {type: "token", content: " happy to"}
...        │ ...                      │ ... (streaming continues) ...             │ ...
T+800ms    │ Groq API                 │ Tool call detected                        │ tool_calls: [{name: "search_hotels"...}]
T+802ms    │ LLMService               │ Yield tool_call event                     │ {type: "tool_call", name: "search_hotels"}
T+805ms    │ chat.py                  │ SSE yield tool_call                       │ event: tool_call, data: {...}
T+810ms    │ ToolService              │ execute_tool_mock()                       │ Returns mock hotel results
T+815ms    │ ChatService              │ Format tool result                        │ "Found 3 hotels in Goa..."
T+818ms    │ chat.py                  │ SSE yield tool_result                     │ event: tool_result, data: {...}
T+820ms    │ LLMService               │ Continue with tool result context         │ Follow-up LLM call (no tools)
T+1200ms   │ Groq API                 │ Final chunk received                      │ finish_reason: "stop"
T+1202ms   │ LLMService               │ Yield complete event                      │ {type: "complete", content: "..."}
T+1205ms   │ ChatService              │ message_repo.create() - assistant         │ {role: "persona", content: "...", tool_name: ...}
T+1220ms   │ Supabase                 │ INSERT INTO messages                      │ Returns: {id: "msg_002", ...}
T+1225ms   │ ContextService           │ add_message() - assistant response        │ SET context:conv_abc123
T+1228ms   │ Redis                    │ SET context:conv_abc123 (TTL: 3600s)      │ Updated context with new message
T+1230ms   │ ChatService              │ increment_message_count() x2              │ UPDATE conversations SET message_count=...
T+1235ms   │ chat.py                  │ Yield complete StreamEvent                │ {type: "complete", message: {...}}
T+1240ms   │ ChatRateLimiter          │ record_chat_usage()                       │ estimated_tokens=500
T+1242ms   │ Redis                    │ ZADD chat_requests:123456789              │ Score: current_time
T+1245ms   │ Redis                    │ EXPIRE chat_requests:123456789 70         │ TTL: 70 seconds
T+1248ms   │ Redis                    │ ZADD chat_tokens:123456789 (x5)           │ 5 entries for ~500 tokens
T+1252ms   │ Redis                    │ EXPIRE chat_tokens:123456789 70           │ TTL: 70 seconds
T+1255ms   │ FastAPI                  │ Close SSE connection                      │ Stream ends
T+1258ms   │ React Frontend           │ EventSource onclose                       │ Message complete, update UI state
```

---

### Data Structures

#### 1. Context Extraction Format (from `context_service.py`)

```python
# What ContextService.get_context() returns:
# From context_service.py:26-75

[
    {"role": "user", "content": "What's a good time to visit Goa?"},
    {"role": "assistant", "content": "The best time to visit Goa is from November to February..."},
    {"role": "user", "content": "Find hotels in Goa"},
    # ... up to max_context_messages (default: 20)
]
```

**Cache Key Pattern:** `context:{conversation_id}`

**Cache Miss Handling:**
```python
# From context_service.py:51-74
# If cache miss, fetch from database:
messages = await message_repo.get_recent_messages(
    conversation_id, 
    limit=max_msgs  # 20
)

# Convert to LLM format:
for msg in messages:
    role = "user" if msg["role"] == "user" else "assistant"
    content = msg["content"]
    if msg.get("tool_name"):
        content = f"[Used tool: {msg['tool_name']}]\n{content}"
    context.append({"role": role, "content": content})
```

---

#### 2. LLM Payload Format (what's sent to Groq)

```python
# From llm_service.py:62-85

# Messages array construction:
formatted_messages = [
    {"role": "system", "content": system_prompt}
] + messages  # context from ContextService

# Full request to Groq:
{
    "model": "llama-3.3-70b-versatile",  # from settings.groq_model
    "messages": [
        {
            "role": "system",
            "content": "You are Atlas, a friendly and knowledgeable travel companion AI..."
        },
        {"role": "user", "content": "What's a good time to visit Goa?"},
        {"role": "assistant", "content": "The best time to visit Goa is..."},
        {"role": "user", "content": "Find hotels in Goa"}
    ],
    "tools": [
        {
            "type": "function",
            "function": {
                "name": "search_hotels",
                "description": "Search for hotels at a destination",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "destination": {"type": "string"},
                        "check_in": {"type": "string"},
                        "check_out": {"type": "string"}
                    },
                    "required": ["destination"]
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

#### 3. SSE Event Formats (what frontend receives)

```json
// Token event - new text chunk
event: token
data: {"type": "token", "content": "I'd be happy to help you find"}

// Tool call event - function invocation
event: tool_call
data: {
    "type": "tool_call",
    "tool_name": "search_hotels",
    "tool_input": {"destination": "Goa", "check_in": null, "check_out": null}
}

// Tool result event - execution result
event: tool_result
data: {
    "type": "tool_result",
    "tool_name": "search_hotels",
    "content": "Found 3 hotels in Goa:\n1. Taj Exotica - ₹15,000/night\n..."
}

// Complete event - final message
event: complete
data: {
    "type": "complete",
    "content": "I found some great hotels in Goa for you! Here are my top recommendations...",
    "message": {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "conversation_id": "conv_abc123",
        "role": "persona",
        "content": "I found some great hotels...",
        "created_at": "2026-01-22T16:48:00.000Z"
    }
}

// Error event
event: error
data: {"type": "error", "error": "LLM request failed: timeout"}
```

---

## 3. Redis Caching Strategy

### Complete Key Documentation

The following tables document ALL Redis key patterns found in the codebase.

---

### Key Pattern Overview

| KEY PATTERN | VALUE TYPE | TTL | PURPOSE |
|-------------|-----------|-----|---------|
| `ratelimit:{user_id}` | Sorted Set | 70s | General API rate limiting (middleware) |
| `chat_requests:{user_id}` | Sorted Set | 70s | Chat endpoint request count |
| `chat_tokens:{user_id}` | Sorted Set | 70s | Chat endpoint token usage |
| `context:{conversation_id}` | JSON String | 3600s | Cached conversation messages for LLM |
| `summary:{conversation_id}` | String | 7200s | Conversation summary (longer TTL) |

---

### Detailed Key Documentation

#### 1. `ratelimit:{user_id}` - General Rate Limiting

| Aspect | Detail |
|--------|--------|
| **Key Pattern** | `ratelimit:{user_id}` (e.g., `ratelimit:123456789`) |
| **Value Type** | Sorted Set |
| **Score** | Unix timestamp of request |
| **Member** | `{timestamp}:{unique_id}` (e.g., `1706000000:140234567890`) |
| **TTL** | 70 seconds (60s window + 10s buffer) |
| **Creation Trigger** | [rate_limiter.py:105](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/middleware/rate_limiter.py#L105) `RateLimiterMiddleware._check_rate_limit()` |
| **Read Trigger** | [rate_limiter.py:99-102](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/middleware/rate_limiter.py#L99-L102) - `ZREMRANGEBYSCORE`, `ZCARD` |
| **Update Trigger** | Every request through middleware |
| **Cache Miss Handling** | N/A - creates new sorted set on first request |
| **Invalidation** | Automatic via TTL expiration |

**Redis Commands Used:**
```python
# From rate_limiter.py:92-110
pipe = redis.pipeline()

# Remove old entries outside 60s window
pipe.zremrangebyscore(key, 0, window_start)

# Count current entries
pipe.zcard(key)

# Add current request
pipe.zadd(key, {f"{current_time}:{id(current_time)}": current_time})

# Set expiration
pipe.expire(key, window_seconds + 10)  # 70s

results = await pipe.execute()
```

---

#### 2. `chat_requests:{user_id}` - Chat Endpoint Request Rate

| Aspect | Detail |
|--------|--------|
| **Key Pattern** | `chat_requests:{user_id}` (e.g., `chat_requests:123456789`) |
| **Value Type** | Sorted Set |
| **Score** | Unix timestamp of chat request |
| **Member** | `{timestamp}:{unique_id}` |
| **TTL** | 70 seconds |
| **Limit** | 30 requests per minute (from `settings.rate_limit_requests_per_minute`) |
| **Creation Trigger** | [rate_limiter.py:184](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/middleware/rate_limiter.py#L184) `ChatRateLimiter.record_chat_usage()` |
| **Read Trigger** | [rate_limiter.py:154-155](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/middleware/rate_limiter.py#L154-L155) `ChatRateLimiter.check_chat_limit()` |
| **Update Trigger** | After successful chat stream completion |
| **Cache Miss Handling** | Key doesn't exist = 0 requests = allowed |
| **Invalidation** | Automatic via TTL |

**Check Logic:**
```python
# From rate_limiter.py:153-158
await redis.zremrangebyscore(request_key, 0, window_start)
request_count = await redis.zcard(request_key)

if request_count >= settings.rate_limit_requests_per_minute:  # 30
    return False, "Too many requests. Please wait a moment."
```

---

#### 3. `chat_tokens:{user_id}` - Chat Endpoint Token Usage

| Aspect | Detail |
|--------|--------|
| **Key Pattern** | `chat_tokens:{user_id}` (e.g., `chat_tokens:123456789`) |
| **Value Type** | Sorted Set |
| **Score** | Unix timestamp |
| **Member** | `{timestamp}:{index}` - One entry per ~100 tokens |
| **TTL** | 70 seconds |
| **Limit** | 10,000 tokens per minute (from `settings.rate_limit_tokens_per_minute`) |
| **Creation Trigger** | [rate_limiter.py:189-190](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/middleware/rate_limiter.py#L189-L190) `ChatRateLimiter.record_chat_usage()` |
| **Read Trigger** | [rate_limiter.py:161-162](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/middleware/rate_limiter.py#L161-L162) `ChatRateLimiter.check_chat_limit()` |
| **Update Trigger** | After successful chat stream, adds `estimated_tokens // 100` entries |
| **Cache Miss Handling** | Key doesn't exist = 0 tokens = allowed |
| **Invalidation** | Automatic via TTL |

**Token Recording Logic:**
```python
# From rate_limiter.py:187-191
# Record tokens (in chunks of 100)
token_entries = estimated_tokens // 100  # e.g., 500 tokens = 5 entries
for i in range(token_entries):
    await redis.zadd(token_key, {f"{current_time}:{i}": current_time})
await redis.expire(token_key, 70)
```

> ⚠️ **POTENTIAL ISSUE**: Token estimation is hardcoded to `500` in [chat.py:92](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/routes/chat.py#L92). This should ideally be calculated from actual token usage.

---

#### 4. `context:{conversation_id}` - Conversation Context Cache

| Aspect | Detail |
|--------|--------|
| **Key Pattern** | `context:{conversation_id}` (e.g., `context:550e8400-...`) |
| **Value Type** | JSON String (array of message objects) |
| **TTL** | 3600 seconds (1 hour, from `settings.context_ttl_seconds`) |
| **Max Size** | 20 messages (from `settings.max_context_messages`) |
| **Creation Trigger** | [context_service.py:106-123](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/context_service.py#L106-L123) `_update_cache()` after DB fetch |
| **Read Trigger** | [context_service.py:42-46](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/context_service.py#L42-L46) `get_context()` |
| **Update Trigger** | [context_service.py:77-104](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/context_service.py#L77-L104) `add_message()` after each message |
| **Cache Miss Handling** | Fetches from Supabase `messages` table via `message_repo.get_recent_messages()` |
| **Invalidation** | [context_service.py:125-134](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/context_service.py#L125-L134) `invalidate_cache()` on chat history clear |

**Value Structure:**
```json
[
    {"role": "user", "content": "Hello!"},
    {"role": "assistant", "content": "Hi there! How can I help?"},
    {"role": "user", "content": "Find hotels in Goa"},
    {"role": "assistant", "content": "[Used tool: search_hotels]\nI found some great options..."}
]
```

**Cache Read Logic:**
```python
# From context_service.py:40-75
cache_key = self._get_cache_key(conversation_id)  # "context:{id}"

# Try cache first
cached = await redis_manager.get(cache_key)
if cached:
    context = json.loads(cached)
    return context[-max_msgs:]  # Return last N messages

# Cache miss - fetch from DB
messages = await message_repo.get_recent_messages(conversation_id, limit=max_msgs)

# Convert to LLM format and cache
context = [...]
await self._update_cache(conversation_id, context)
return context
```

---

#### 5. `summary:{conversation_id}` - Conversation Summary Cache

| Aspect | Detail |
|--------|--------|
| **Key Pattern** | `summary:{conversation_id}` (e.g., `summary:550e8400-...`) |
| **Value Type** | String (plain text summary) |
| **TTL** | 7200 seconds (2 hours, `context_ttl_seconds * 2`) |
| **Creation Trigger** | [context_service.py:146-157](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/context_service.py#L146-L157) `set_summary()` |
| **Read Trigger** | [context_service.py:136-144](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/context_service.py#L136-L144) `get_summary()` |
| **Update Trigger** | External call to `set_summary()` |
| **Cache Miss Handling** | Returns `None` |
| **Invalidation** | Automatic via TTL |

> ⚠️ **NOT FULLY IMPLEMENTED**: The `get_summary()` and `set_summary()` methods exist but are not called anywhere in the current codebase. This appears to be prepared for future conversation summarization features.

---

### Redis Commands Summary

| Command | Usage Location | Purpose |
|---------|---------------|---------|
| `ZADD` | rate_limiter.py:105, 184, 190 | Add timestamped entries to sorted sets |
| `ZREMRANGEBYSCORE` | rate_limiter.py:99, 154, 161 | Remove entries outside time window |
| `ZCARD` | rate_limiter.py:102, 155, 162 | Count entries in sorted set |
| `EXPIRE` | rate_limiter.py:108, 185, 191 | Set TTL on rate limit keys |
| `GET` | context_service.py:42, 88, 141 | Retrieve cached context/summary |
| `SET` | context_service.py:115, 151 | Store cached context/summary with TTL |
| `DELETE` | context_service.py:130 | Invalidate context cache |
| `PIPELINE` | rate_limiter.py:96-110 | Batch rate limit operations atomically |
| `PING` | redis_client.py:36 | Connection health check on startup |

---

### Potential Issues & Recommendations

#### 1. ⚠️ Token Estimation is Static

**Location:** [chat.py:92](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/routes/chat.py#L92)

**Issue:** Token usage is hardcoded to `500` regardless of actual usage.

```python
await ChatRateLimiter.record_chat_usage(user_id, estimated_tokens=500)
```

**Recommendation:** Calculate actual tokens from LLM response or use `tiktoken` for estimation.

---

#### 2. ⚠️ Summary Cache Not Used

**Location:** [context_service.py:136-157](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/context_service.py#L136-L157)

**Issue:** `get_summary()` and `set_summary()` are implemented but never called.

**Recommendation:** Implement conversation summarization for long conversations to reduce context size.

---

#### 3. ⚠️ No Distributed Lock for Context Updates

**Location:** [context_service.py:77-104](file:///Users/adityashandilya/Downloads/purpose/backend/app/services/context_service.py#L77-L104)

**Issue:** Concurrent requests could cause race conditions when updating context cache (read-modify-write pattern).

```python
# Potential race condition:
cached = await redis_manager.get(cache_key)  # Read
context = json.loads(cached) if cached else []
context.append(...)  # Modify locally
await self._update_cache(...)  # Write - may overwrite concurrent update
```

**Recommendation:** Use Redis transactions (`WATCH`/`MULTI`/`EXEC`) or Lua scripts for atomic updates.

---

#### 4. ✅ Rate Limiter Uses Pipeline (Good Practice)

**Location:** [rate_limiter.py:96-110](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/middleware/rate_limiter.py#L96-L110)

The general rate limiter correctly uses Redis pipeline for atomic operations:

```python
pipe = redis.pipeline()
pipe.zremrangebyscore(key, 0, window_start)
pipe.zcard(key)
pipe.zadd(key, {...})
pipe.expire(key, ...)
results = await pipe.execute()
```

---

#### 5. ✅ Fail-Open Strategy (Good Practice)

**Location:** [rate_limiter.py:122-125](file:///Users/adityashandilya/Downloads/purpose/backend/app/api/middleware/rate_limiter.py#L122-L125)

Rate limiters correctly fail open if Redis is unavailable:

```python
except Exception as e:
    logger.error(f"Rate limit check failed: {e}")
    return True, max_requests, current_time + window_seconds  # Allow request
```

---

## Summary & Next Steps

### Key Findings

1. **Authentication Flow** is properly implemented using HMAC-SHA256 validation of Telegram's initData, with freshness checking (24-hour window).

2. **Rate Limiting** uses Redis sorted sets with sliding window algorithm:
   - 30 requests/minute per user
   - 10,000 tokens/minute per user
   - Both chat-specific and general API rate limiting

3. **Context Caching** stores conversation history in Redis with 1-hour TTL, falling back to Supabase on cache miss.

4. **Streaming** is implemented via SSE (Server-Sent Events) with proper event types for tokens, tool calls, and errors.

5. **LLM Integration** uses Groq as primary with Gemini Flash as fallback.

### Issues to Address

| Priority | Issue | Impact |
|----------|-------|--------|
| Medium | Token estimation is hardcoded (500) | Inaccurate rate limiting |
| Low | Summary cache not utilized | Missed optimization opportunity |
| Medium | No distributed lock for context updates | Potential race conditions |

### Recommended Next Steps

1. **Implement actual token counting** in `ChatRateLimiter.record_chat_usage()`
2. **Add conversation summarization** for long chats using the existing cache infrastructure
3. **Consider Redis Lua scripts** for atomic context updates
4. **Add monitoring** for cache hit rates and rate limit triggers

---

*Generated from codebase analysis. All code references point to actual implementation files.*
