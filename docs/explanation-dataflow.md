# AI Persona Chat - Data Flow & Architecture

## Overview

This document explains how data flows through the AI Persona Chat Platform when a user interacts with an AI persona in the Telegram Mini App.

---

## Architecture Diagram

```
┌──────────────────────────────────────────────────────────────────────┐
│                    TELEGRAM MINI APP (React)                          │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐              │
│  │ PersonaGrid │ → │ PersonaChat │ → │  ChatInput  │               │
│  └─────────────┘    └─────────────┘    └─────────────┘              │
└──────────────────────────────────────────────────────────────────────┘
                              │ POST /api/chat/stream
                              │ Authorization: tma <initData>
                              ▼
┌──────────────────────────────────────────────────────────────────────┐
│                      FASTAPI BACKEND                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐               │
│  │ Telegram Auth│→ │ Rate Limiter │→ │ Chat Service │               │
│  └──────────────┘  └──────────────┘  └──────────────┘               │
│          │                                    │                       │
│          ▼                                    ▼                       │
│  ┌──────────────┐                    ┌──────────────┐               │
│  │   Redis      │←──────────────────→│  LLM Service │               │
│  │  (Context)   │                    │ (Groq/Gemini)│               │
│  └──────────────┘                    └──────────────┘               │
│                                              │                        │
│                                              ▼                        │
│                                      ┌──────────────┐               │
│                                      │ Tool Service │               │
│                                      │  (n8n hooks) │               │
│                                      └──────────────┘               │
└──────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌──────────────────────────────────────────────────────────────────────┐
│                        SUPABASE (PostgreSQL)                          │
│  ┌────────────┐  ┌───────────────┐  ┌────────────┐                  │
│  │ characters │  │ conversations │  │  messages  │                   │
│  └────────────┘  └───────────────┘  └────────────┘                  │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Chat Flow (Step by Step)

### 1. User Sends Message

```
User types: "Find me flights to Goa"
         ↓
ChatInput component captures text
         ↓
POST /api/chat/stream/{persona_id}
Body: { "content": "Find me flights to Goa" }
Header: Authorization: tma <initData>
```

### 2. Authentication (HMAC Validation)

The backend validates the Telegram initData to ensure the request is legitimate.

### 3. Context Loading

```
Redis Cache Check
       ↓
    HIT? → Return cached messages
       ↓
   MISS? → Query Supabase → Cache in Redis
```

### 4. LLM Call

```
Groq API (Primary)
       ↓
   Failed? → Gemini API (Fallback)
       ↓
   Stream tokens back to client
```

### 5. Tool Execution (if needed)

```
LLM requests: search_flights(origin, destination, date)
       ↓
Tool Service calls n8n webhook
       ↓
n8n returns flight data
       ↓
LLM generates response using tool data
```

### 6. Response Streaming (SSE)

```
Backend streams events:
  → token: "I"
  → token: " found"
  → token: " 2"
  → token: " flights"
  → complete: Full message saved to DB
```

---

## HMAC Authentication

### What is initData?

When Telegram opens your Mini App, it provides encrypted user data:

```
user=%7B%22id%22%3A123456%7D&auth_date=1705930000&hash=abc123...
```

### Why HMAC?

HMAC (Hash-based Message Authentication Code) prevents:
- Fake requests pretending to be a user
- Tampering with user data (changing user ID)
- Replay attacks (auth_date check)

### Validation Flow

```
┌─────────────────────────────────────────────────────────────┐
│  TELEGRAM SERVER                                             │
│  1. Takes user data: {id: 123456, name: "Aditya"}           │
│  2. Creates hash using YOUR bot token (secret)              │
│  3. hash = HMAC-SHA256(bot_token, user_data)                │
│  4. Sends: user_data + hash to your Mini App                │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│  YOUR BACKEND                                                │
│  1. Receives: user_data + hash                              │
│  2. Computes: my_hash = HMAC-SHA256(bot_token, user_data)   │
│  3. Compares: my_hash == received_hash?                     │
│     ✅ Match → Trust the user ID                            │
│     ❌ No match → Reject request                            │
└─────────────────────────────────────────────────────────────┘
```

### Code Reference

See `backend/app/core/security.py`:

```python
def validate_telegram_init_data(init_data: str):
    # Compute secret key
    secret_key = hmac.new(b"WebAppData", bot_token.encode(), hashlib.sha256).digest()
    
    # Compute hash
    computed_hash = hmac.new(secret_key, data_check_string.encode(), hashlib.sha256).hexdigest()
    
    # Compare
    return hmac.compare_digest(computed_hash, received_hash)
```

---

## Database Schema

| Table | Purpose | Key Fields |
|-------|---------|------------|
| `characters` | AI Personas | id, name, system_prompt, enabled_tools |
| `conversations` | User-Persona chats | user_id, character_id, message_count |
| `messages` | Chat messages | conversation_id, role, content, tool_* |

---

## Caching Strategy

| Data | Cache Location | TTL |
|------|---------------|-----|
| Conversation context | Redis | 1 hour |
| Conversation summary | Redis | 2 hours |
| Rate limit counters | Redis | 1 minute |

---

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/health` | No | Health check |
| GET | `/api/personas` | No | List personas |
| POST | `/api/chat/stream/{id}` | Yes | Stream chat |
| GET | `/api/chat/history/{id}` | Yes | Get history |
| DELETE | `/api/chat/history/{id}` | Yes | Clear history |

---

## Error Handling

| Status | Meaning |
|--------|---------|
| 401 | Invalid/missing Telegram auth |
| 429 | Rate limit exceeded |
| 502 | LLM service error |
| 500 | Internal server error |
