# 01. Architecture Overview (Persona Chat Platform)

This document provides a high-level overview of the Persona Chat Platform, a hybrid architecture Application designed for Telegram Mini Apps.

## 🏗 High-Level Architecture

The platform follows a **Client-Server** architecture with the following core components:

| Component | Technology | Purpose |
|-----------|------------|---------|
| **Frontend** | React (Vite) + TypeScript | Telegram Mini App interface (Single Page Application) |
| **Backend** | FastAPI (Python) | API services, orchestration, and business logic |
| **Database** | Supabase (PostgreSQL) | Persistent storage for users, personas, and messages |
| **Cache/Queue** | Redis | Caching, rate limiting, and message streaming buffer |
| **AI Inference** | Groq / Gemini | LLM inference for persona responses |
| **Orchestration** | n8n (Self-Hosted) | Workflow automation and tool execution (Future) |


```mermaid
graph TD
    User((User)) -->|Opens| Telegram[Telegram App]
    Telegram -->|Loads| Frontend[Frontend (React/Vite)]
    
    subgraph "Client Side"
        Frontend
        TelegramSDK[Telegram SDK]
        Frontend -.->|Init| TelegramSDK
    end
    
    Frontend -->|HTTPS (API)| Backend[Backend (FastAPI)]
    
    subgraph "Server Side (Docker)"
        Backend
        
        Backend -->|Reads/Writes| DB[(Supabase PG)]
        Backend -->|Cache/RateLimit| Redis[(Redis)]
        Backend -->|Inference| LLM[LLM (Groq/Gemini)]
        
        Backend -.->|Trigger| n8n[n8n (Workflows)]
        n8n -->|Callback| Backend
    end
```

### 🔄 System Flow
1. **User** opens the Mini App in Telegram.
2. **Frontend** initializes and retrieves `initData` from Telegram SDK.
3. **Frontend** sends requests to **Backend** with `Authorization: tma <initData>`.
4. **Backend** validates auth, checks **Redis** for rate limits.
5. **Backend** processes request (e.g., chat message):
   - Saves message to **Supabase**.
   - Retrieves conversation context.
   - Calls **Groq/Gemini** for AI response.
   - Streams response back to **Frontend** via SSE (Server-Sent Events).

---

## 🛠 Technology Stack Details

### 1. Frontend (`/src`)
- **Framework**: React 18 with Vite.
- **Language**: TypeScript.
- **Styling**: TailwindCSS + CSS Modules for platform-specific look.
- **Routing**: Custom State-based Routing (SPA) to maintain Telegram's "App" feel.
- **State Management**: React Context (`AuthContext`, `UserContext`).

### 2. Backend (`/backend`)
- **Framework**: FastAPI (Async Python).
- **Server**: Uvicorn.
- **API Style**: RESTful + Server-Sent Events (SSE) for streaming.
- **Auth**: Custom Middleware validating Telegram `initData` HMAC.
- **Validation**: Pydantic models.

### 3. Database & Storage
- **Primary DB**: Supabase (PostgreSQL 15+).
- **Caching**: Redis (7-alpine) used for:
  - Rate limiting (30 requests/min).
  - Volatile operational data.

### 4. Infrastructure (Docker)
The entire backend stack is containerized using `docker-compose`:
- `api`: The FastAPI application.
- `redis`: The cache service.
- `n8n`: (Planned) Workflow automation service.

---

## 📂 Directory Structure

```graphql
purpose/
├── src/                  # Frontend Source
│   ├── components/       # UI Components (Atomic design)
│   ├── services/         # API Clients & Service layers
│   ├── hooks/            # Custom React Hooks (useChat, useAuth)
│   └── lib/              # Utilities (Supabase client, Logger)
├── backend/              # Backend Source
│   ├── app/
│   │   ├── api/          # Routes & Middleware
│   │   ├── core/         # Config & Security
│   │   ├── services/     # Business Logic
│   │   └── schemas/      # Pydantic Models
│   ├── Dockerfile        # Backend Container Config
│   └── docker-compose.yml # Orchestration Config
└── docs/                 # Technical Documentation
```
