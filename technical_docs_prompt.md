<?xml version="1.0" encoding="UTF-8"?>
<!-- 
PERSONA CHAT PLATFORM - TECHNICAL DOCUMENTATION PROMPT
Context: FastAPI Backend, Supabase, Redis, Groq/Gemini, Telegram Mini App
-->

<prompt>

<context>
<application>Persona Chat Platform - Telegram Mini App with AI Personalities</application>
<tech_stack>
- Backend: FastAPI (Python)
- Database: Supabase (PostgreSQL)
- LLM: Groq (Primary: Llama-3.1-8b) with Gemini Flash Fallback
- Caching: Redis (Rate limiting, Conversation Context)
- Frontend: React (Telegram Mini App)
- Auth: Telegram WebApp InitData (HMAC Validation)
</tech_stack>
<current_state>Existing codebase with FastAPI routes, Redis middleware, and basic chat services. Needs detailed technical documentation.</current_state>
</context>

<task>
Create a complete technical document that answers these specific questions. Use diagrams, code examples, and exact data formats based on the provided codebase.
</task>

<questions>

<question id="1">
<title>Complete User Journey (Mini App)</title>
<ask>
Walk through EVERY step from opening the Mini App to receiving a streaming AI response:

1. User opens Telegram Mini App via /start or Menu
2. React App initializes & retrieves `initData`
3. Frontend calls `POST /api/chat/stream/{persona_id}`
4. Backend Middleware validates `initData` (HMAC)
5. Backend checks Rate Limits (Redis)
6. backend streams response via SSE (Server-Sent Events)

For each step show:
- What the user sees (UI state)
- What headers/payload the backend receives (Authorization: tma ...)
- What Redis commands are executed (Rate limit checks)
- What Database operations occur (Message persistence)
- What Response format is sent (SSE events: token, tool_call, complete)
</ask>
</question>

<question id="2">
<title>Data Flow for Single Message</title>
<ask>
For the message "Find hotels in Goa" sent to Persona ID "atlas", create a detailed timeline:

```
TIMESTAMP  | COMPONENT        | ACTION                      | DATA
───────────┼──────────────────┼─────────────────────────────┼──────────────
0ms        | React App        | POST /chat/stream/atlas     | {content: "..."}
5ms        | FastAPI (Auth)   | Validate initData           | {user_id: 123}
7ms        | Redis (Limit)    | GET ratelimit:123           | 45
8ms        | ChatService      | Retrieve Context            | [Context List]
10ms       | Redis (Context)  | GET context:conv_123        | [...]
15ms       | LLMService       | POST Groq /chat/completions | {system+user}
200ms      | Groq API         | Stream Chunk (Token)        | "Ooh"
205ms      | FastAPI          | Yield SSE Event             | {type: token}
...        | ...              | ...                         | ...
500ms      | Supabase         | INSERT messages             | {role: "persona"}
510ms      | Redis (Context)  | SET context:conv_123        | [Updated List]
```

Show the EXACT data structures for Context extraction and LLM payload.
</ask>
</question>

<question id="3">
<title>Redis Caching Strategy</title>
<ask>
Document every cache key pattern used in `app/core/redis_client.py`, `app/api/middleware/rate_limiter.py`, and `app/services/context_service.py`:

```
┌──────────────────────────────────────────────────────────────────────────┐
│ KEY PATTERN              │ VALUE TYPE    │ TTL     │ PURPOSE             │
├──────────────────────────────────────────────────────────────────────────┤
│ ratelimit:{user_id}      │ Sorted Set    │ 70s     │ Request sliding win │
│ chat_tokens:{user_id}    │ Sorted Set    │ 70s     │ Token usage limit   │
│ context:{conv_id}        │ JSON List     │ ???     │ LLM Context History │
│ summary:{conv_id}        │ String        │ ???     │ Conversation Sum    │
└──────────────────────────────────────────────────────────────────────────┘
```

For each key, explain:
- Creation trigger (e.g., `ChatService.stream_chat`)
- Read trigger
- Expiration policy
- Handling of Cache Miss (Fallback to Supabase?)
</ask>
</question>

<question id="4">
<title>LLM Prompt Construction & Fallback</title>
<ask>
Show the COMPLETE prompt construction logic in `LLMService`.

1. **System Prompt Retrieval**: How it's fetched from `persona_repo`.
2. **Context Assembly**: How `ContextService` formats recent messages.
3. **Tool Injection**: How `ToolSchema` is converted to OpenAI function format.
4. **Fallback Logic**:
   - Show the exact `try/except` block where Groq failure triggers Gemini.
   - Show how the message format changes for Gemini (`_stream_gemini` vs `_stream_groq`).

```python
# Pseudo-code expectation
try:
    await groq_client.chat.completions.create(...)
except Exception:
    logger.warning("Falling back to Gemini")
    await gemini_model.generate_content(...)
```
</ask>
</question>

<question id="5">
<title>Concurrency & Scaling (AsyncIO)</title>
<ask>
Analyze how the FastAPI `async def` endpoints handle 50 concurrent users compared to the previous n8n setup.

- Explain `EventSourceResponse` behavior under load.
- Analyze the impact of `await` calls to Redis/Groq on the event loop.
- Calculate theoretical throughput:
  - If Groq takes 500ms (awaited), does it block other requests? (Hint: No, because AsyncIO).
  - Define the bottleneck (likely DB connections or CPU for parsing).

Provide a configuration recommendation for:
- `uvicorn` workers count
- `gunicorn` configuration
</ask>
</question>

<question id="6">
<title>Implementation Status Checklist</title>
<ask>
Based on the file analysis, update the status:

```
COMPONENT STATUS
════════════════════════════════════════════════════════════════

API ROUTES
────────────────────────────────────────────────────────────────
[ ] POST /chat/stream/{persona_id} (Implemented?)
[ ] GET /chat/history/{persona_id} (Implemented?)
[ ] Auth Middleware (HMAC Validation)

SERVICES
────────────────────────────────────────────────────────────────
[ ] ChatService (Orchestration)
[ ] ContextService (Redis+DB Sync)
[ ] LLMService (Groq+Gemini)
[ ] ToolService (Mock vs Real)

DATABASE
────────────────────────────────────────────────────────────────
[ ] Supabase Connection (`db/supabase.py`)
[ ] Message Repository (`repositories/message_repo.py`)
[ ] Persona Repository (`repositories/persona_repo.py`)

INFRASTRUCTURE
────────────────────────────────────────────────────────────────
[ ] Dockerfile
[ ] Docker Compose (Redis + API)
[ ] Environment Variables (.env)
```
</ask>
</question>

<question id="7">
<title>Potential Issues & Improvements</title>
<ask>
Identify risks in the current Python/FastAPI implementation:

1. **Context Window Management**:
   - `context_service.py` trims by message count (`max_context_messages`).
   - RISK: What if messages are very long? (Token limit overflow).

2. **Redis Consistency**:
   - `add_message` updates Redis.
   - What happens if `message_repo.create` (DB) fails but Redis was updated? (Or vice versa).

3. **Rate Limiting**:
   - `ChatRateLimiter` uses `zadd` + `zremrangebyscore`. Use of Pipelines?
   - Is there a race condition between `check_chat_limit` and `record_chat_usage`?

4. **SSE Connection Validity**:
   - Handling client disconnects during stream (Resource cleanup).
</ask>
</question>

<question id="8">
<title>Deployment Setup</title>
<ask>
Provide the EXACT `docker-compose.yml` and `.env` template for this specific FastAPI + Redis stack.

1. **Docker Compose**:
   - FastAPI Service (Build from `backend/Dockerfile`)
   - Redis Service (Alpine)
   - Network configuration

2. **Environment Variables**:
   - `TELEGRAM_BOT_TOKEN`
   - `GROQ_API_KEY`
   - `GEMINI_API_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_KEY`
   - `REDIS_URL`

3. **Startup Command**:
   - `uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4`
</ask>
</question>

<question id="9">
<title>Groq API Limits & Request Optimization</title>
<ask>
Address how the application handles scaling against strict Groq API Rate Limits (TPM/RPM) and strategies to reduce unnecessary API calls.

1. **Limit Analysis**:
   - Calculate the breaking point: With 50 concurrent users sending 1 message every 10 seconds, when do we hit Groq's `llama-3.1-8b` limits (e.g., 6000 TPM or 30 RPM)?
   - What happens to the user experience when limits are hit? (Fallback to Gemini? Error message?)

2. **Optimization Strategies (Avoiding "Every Message" Calls)**:
   - **Semantic Caching**: Design a mechanism to cache responses for identical or semantically similar queries (e.g., "Hello" -> "Hi there!", "Who are you?" -> "I am Atlas...").
     - Where does this fit in `ChatService`? (Before `llm_service` call).
     - How to use Redis for this?
   - **Rule-Based Interception**:
     - How to handle basic commands or greetings using Regex/Static logic instead of burning LLM tokens.
   - **Context Window Truncation**:
     - Strategies to limit input tokens (e.g., summarizing context) to save TPM.

3. **Implementation Proposal**:
   - Provide a code snippet for a `SmartCacheLayer` in `ChatService` that checks Redis for a cached response *before* streaming from the LLM.
</ask>
</question>

</questions>

<output_format>
- Use markdown with proper headers.
- Quote actual code from the analyzed files (`backend/app/services/...`) where relevant.
- Be specific about the Python AsyncIO implementation details.
</output_format>

</prompt>
