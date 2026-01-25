# AI Persona Chat - FastAPI Backend

A production-ready FastAPI backend for the AI Persona Chat Platform.

## Features

- **Streaming Chat**: SSE-based streaming responses with tool support
- **Multi-LLM**: Groq (primary) with Gemini fallback
- **Authentication**: Telegram Mini App initData validation
- **Rate Limiting**: Redis-based sliding window rate limiter
- **Context Management**: Redis-cached conversation context
- **Tool Execution**: n8n webhook integration for external tools

## Quick Start

### 1. Setup Environment

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env with your actual values
```

Required environment variables:
- `TELEGRAM_BOT_TOKEN`: Your Telegram bot token
- `SUPABASE_URL`: Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service role key
- `GROQ_API_KEY`: Groq API key
- `GEMINI_API_KEY`: Google Gemini API key
- `REDIS_URL`: Redis connection URL

### 3. Run Database Migrations

Apply the migration in Supabase SQL editor:
```
supabase/migrations/001_persona_chat_schema.sql
```

### 4. Start the Server

```bash
# Development
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Production
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

## API Endpoints

### Health
- `GET /api/health` - Basic health check
- `GET /api/health/ready` - Readiness check (all dependencies)
- `GET /api/health/live` - Liveness probe

### Personas
- `GET /api/personas` - List all active personas
- `GET /api/personas/{id}` - Get persona details

### Chat
- `POST /api/chat/stream/{persona_id}` - Stream chat (SSE)
- `GET /api/chat/history/{persona_id}` - Get chat history
- `DELETE /api/chat/history/{persona_id}` - Clear chat history

### Test (Development Only)
- `POST /api/chat/test/stream/{persona_id}` - Test streaming without auth

## Project Structure

```
backend/
├── app/
│   ├── main.py              # Application entry point
│   ├── config.py            # Settings management
│   ├── dependencies.py      # Dependency injection
│   ├── api/
│   │   ├── routes/          # API endpoints
│   │   │   ├── health.py
│   │   │   ├── personas.py
│   │   │   └── chat.py
│   │   └── middleware/      # Request middleware
│   │       ├── telegram_auth.py
│   │       └── rate_limiter.py
│   ├── core/
│   │   ├── redis_client.py  # Redis connection
│   │   ├── exceptions.py    # Custom exceptions
│   │   └── security.py      # Telegram auth validation
│   ├── db/
│   │   └── supabase.py      # Database client
│   ├── repositories/        # Data access layer
│   │   ├── persona_repo.py
│   │   ├── conversation_repo.py
│   │   └── message_repo.py
│   ├── services/           # Business logic
│   │   ├── llm_service.py
│   │   ├── context_service.py
│   │   ├── tool_service.py
│   │   └── chat_service.py
│   └── schemas/            # Pydantic models
│       ├── persona.py
│       ├── chat.py
│       └── tools.py
├── requirements.txt
└── .env.example
```

## Development

### API Documentation

When running in debug mode, access:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

### Testing Chat Stream

```bash
curl -X POST "http://localhost:8000/api/chat/test/stream/PERSONA_ID" \
  -H "Content-Type: application/json" \
  -d '{"content": "Hello!"}' \
  --no-buffer
```

## Deployment

For production deployment, ensure:
1. Set `APP_ENV=production`
2. Set `DEBUG=false`
3. Configure proper CORS origins
4. Use a process manager (systemd, PM2, etc.)
5. Set up SSL/TLS termination
