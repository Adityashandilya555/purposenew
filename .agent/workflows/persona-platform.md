---
description: # Persona Platform - Cursor Workflow Rules
---



## Architecture Overview
This is a Telegram Mini App with AI personas. Follow the hybrid architecture:
- **Fast Path** (90%): FastAPI → Redis (context) → Groq API → Stream Response
- **Tool Path** (10%): FastAPI → Groq → n8n webhook (tools only) → External APIs → Response

## Tech Stack (DO NOT CHANGE)
| Layer | Technology |
|-------|------------|
| Frontend | React + TypeScript + Vite + Telegram Mini App SDK |
| Backend | FastAPI + Python 3.11+ |
| Database | Supabase (PostgreSQL) |
| Cache | Redis (context, rate limits, sessions) |
| AI Primary | Groq API (llama-3.3-70b-versatile) |
| AI Fallback | Google Gemini (gemini-1.5-flash) |
| Tools | n8n webhooks (NOT for AI inference) |
| External | SerpAPI, Google Places, TMDB |

## Critical Architecture Rules

### 1. AI Inference
- ✅ Call Groq API DIRECTLY from FastAPI for chat responses
- ✅ Use Gemini as fallback when Groq fails
- ✅ Stream responses using SSE (Server-Sent Events)
- ❌ DO NOT route AI inference through n8n (adds latency)

### 2. n8n Usage (Tools Only)
n8n is ONLY for executing external tool calls:
- `/webhook/atlas-search` → Google Places search
- `/webhook/atlas-details` → Google Places details
- `/webhook/foody-search` → Restaurant search
- `/webhook/foody-details` → Restaurant details  
- `/webhook/cinemax-search` → TMDB movie search
- `/webhook/cinemax-details` → TMDB movie details
- `/webhook/web-search` → SerpAPI

### 3. Redis Caching
- Context cache key: `context:{conversation_id}`
- Rate limit key: `ratelimit:{user_id}`
- Session key: `session:{telegram_user_id}`
- Context TTL: 3600 seconds
- Context window: Last 10 messages

### 4. Telegram Auth
- Validate initData using HMAC-SHA256
- Header: `X-Telegram-Init-Data`
- Check auth_date is < 5 minutes old
- Extract user from validated data

### 5. Character Types
| Character | Type | Tools |
|-----------|------|-------|
| Atlas | travel | search_places, get_place_details, web_search |
| Foody | food | search_restaurants, get_restaurant_details, web_search |
| Cinemax | movies | search_movies, get_movie_details, web_search |

### 6. Database Tables
- `users` - Telegram user data
- `characters` - AI persona definitions  
- `conversations` - User-persona pairs (unique)
- `messages` - Chat history

### 7. Frontend Patterns
- Use Telegram CSS variables: `--tg-theme-*`
- Safe areas: `--tg-safe-padding-*`
- Haptic feedback: `window.Telegram?.WebApp?.HapticFeedback?.impactOccurred()`
- User avatar: `window.Telegram?.WebApp?.initDataUnsafe?.user?.photo_url`

### 8. API Endpoints
```
GET  /personas              - List active personas
GET  /chat/history/{id}     - Get conversation history
POST /chat/stream           - Stream chat (SSE)
GET  /health                - Health check
```

### 9. Streaming Response Format
```javascript
data: {"type": "token", "content": "Hello"}
data: {"type": "tool_call", "tool_name": "search_places"}
data: {"type": "tool_result", "result": {...}}
data: {"type": "complete", "message": {...}}
data: {"type": "error", "error": "message"}
```

### 10. Error Handling
- Always fallback Groq → Gemini
- Tool timeout: 30 seconds
- Rate limit: 20 requests/60 seconds per user
- Return user-friendly errors, log detailed errors

## File Structure Reference

### Frontend
```
src/components/personas/  - PersonaGrid, PersonaCard, PersonaChat
src/hooks/               - useChat, usePersonas, useTelegram
src/services/api.ts      - API calls with Telegram auth
src/styles/              - Telegram-themed CSS
```

### Backend  
```
app/api/routes/          - FastAPI endpoints
app/api/middleware/      - Auth, rate limiting
app/services/            - LLM, context, tools, chat
app/repositories/        - Database operations
app/schemas/             - Pydantic models
```

## When Generating Code
1. Always include proper TypeScript types
2. Handle missing Telegram WebApp gracefully
3. Use async/await for all I/O operations
4. Add error boundaries in React components
5. Include loading and error states
6. Follow the established patterns in existing code

## Reference Full Prompt
For complete implementation details, see: `persona-architecture-v2-prompt.md`