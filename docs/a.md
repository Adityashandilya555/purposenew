# Frontend Routes Requiring Backend Connection

This document outlines all frontend API routes that need to be connected to the FastAPI backend.

---

## Current API Service Configuration

**Base URL**: `VITE_API_URL` environment variable (default: `http://localhost:8000/api`)

**Authentication**: Telegram Mini App `initData` passed via `Authorization: tma <initData>` header

---

## 1. Persona Routes

| Frontend Function | HTTP Method | Endpoint | Backend Route | Auth Required |
|-------------------|-------------|----------|---------------|---------------|
| `fetchPersonas()` | GET | `/personas` | `/api/personas` | No |
| `fetchPersona(id)` | GET | `/personas/{id}` | `/api/personas/{persona_id}` | No |

### Status: ✅ Implemented in Backend

---

## 2. Chat Routes

| Frontend Function | HTTP Method | Endpoint | Backend Route | Auth Required |
|-------------------|-------------|----------|---------------|---------------|
| `fetchChatHistory(personaId)` | GET | `/chat/history/{personaId}` | `/api/chat/history/{persona_id}` | Yes |
| `clearChatHistory(personaId)` | DELETE | `/chat/history/{personaId}` | `/api/chat/history/{persona_id}` | Yes |
| `streamChat(personaId, content)` | POST | `/chat/stream/{personaId}` | `/api/chat/stream/{persona_id}` | Yes |
| `streamChatTest(personaId, content)` | POST | `/chat/test/stream/{personaId}` | `/api/chat/test/stream/{persona_id}` | No (Dev only) |

### Status: ✅ Implemented in Backend

---

## 3. Health Routes

| Frontend Function | HTTP Method | Endpoint | Backend Route | Auth Required |
|-------------------|-------------|----------|---------------|---------------|
| `checkHealth()` | GET | `/health` | `/api/health` | No |

### Additional Backend Endpoints (not yet called by frontend):
- `GET /api/health/ready` - Readiness check (Redis + DB)
- `GET /api/health/live` - Liveness check

### Status: ✅ Implemented in Backend

---

## 4. Supabase Direct Calls (Not via Backend)

The following frontend operations go directly to Supabase instead of the backend:

| Operation | Table | File |
|-----------|-------|------|
| Fetch user profile | `profiles` | `App.tsx` |
| Auth (Sign In/Sign Up/Sign Out) | Supabase Auth | `AuthContext.tsx`, `UserContext.tsx` |
| Future: User mentions | `user_mentions` | `future_tools_for_mates_tab.ts` |
| Future: Connections | `connections` | `future_tools_for_mates_tab.ts` |

---

## Summary

### Connected Routes (Frontend ↔ Backend)

1. **Personas**: List & Get personas
2. **Chat**: History, Clear history, Stream messages
3. **Health**: Basic health check

### Pending Integration

None - All current API calls are already mapped to backend routes.

### Notes

- All authenticated routes require Telegram `initData` for HMAC validation
- Rate limiting is applied to chat streaming endpoints
- Test endpoints (`/chat/test/stream/*`) are for development only and should be disabled in production
