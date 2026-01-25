# 00. Master Codebase Hierarchy & Index

This document serves as the **Master Index** for the Persona Chat Platform. It maps every critical file in the codebase to its specific purpose.

---

## 📂 Backend (`/backend`)
Built with **FastAPI**, **Supabase**, and **Redis**.

### 1. Application Core (`app/core`)
- **`config.py`**: Loads environment variables (API keys, DB URLs) using Pydantic `BaseSettings`.
- **`security.py`**: Handles Telegram HMAC validation & auth utils.
- **`redis_client.py`**: Async Redis client wrapper for caching & rate limiting.
- **`exceptions.py`**: Custom exception handlers.

### 2. Database Layer (`app/db`, `app/repositories`)
- **`db/supabase.py`**: Async Supabase client instance.
- **`repositories/persona_repo.py`**: CRUD for `characters` table (fetch active personas).
- **`repositories/message_repo.py`**: CRUD for `messages` & `conversations` (save/load chat history).
- **`repositories/tool_repo.py`**: CRUD for `tools` configuration.
- **`repositories/conversation_repo.py`**: Manages conversation metadata (message counts, last active).

### 3. API Interfaces (`app/api`)
- **`routes/chat.py`**: **CORE**. Handles streaming chat (`/stream`), history fetching, and clearing.
- **`routes/personas.py`**: Endpoints to list and retrieve persona details.
- **`routes/health.py`**: Simple health check endpoint.
- **`middleware/telegram_auth.py`**: Middleware that intercepts requests to validate `Authorization: tma <data>`.
- **`middleware/rate_limiter.py`**: Limits user request rate using Redis.

### 4. Services & Business Logic (`app/services`)
- **`chat_service.py`**: Orchestrator. Connects LLM, DB, and Tools. Manages the chat loop.
- **`llm_service.py`**: Clients for **Groq** and **Gemini**. Handles prompt construction and API calls.
- **`tool_service.py`**: Executes tools. Supports "Mock Mode" (templates) and "Real Mode" (n8n webhooks).
- **`context_service.py`**: Manages context window and long-term memory injection.

### 5. Data Models (`app/schemas`)
- **`chat.py`**: Pydantic models for `ChatRequest`, `MessageResponse`, `StreamEvent`.
- **`persona.py`**: Models for `Persona` attributes.
- **`tools.py`**: Models for Tool definitions and execution results.

### 6. Root Files
- **`main.py`**: FastAPI entry point. Configures CORS, Middleware, and Routes.
- **`Dockerfile`**: Python environment setup for Docker.
- **`docker-compose.yml`**: Service orchestration (API + Redis).

---

## 🎨 Frontend (`/src`)
Single Page Application (SPA) built with **React**, **Vite**, and **TailwindCSS**.

### 1. Core Structure
- **`App.tsx`**: Main entry. Handles "View Mode" routing (Profile vs. Persona/Chat).
- **`main.tsx`**: React DOM root and global Context Providers.

### 2. State & Context (`src/contexts`, `src/providers`)
- **`AuthContext.tsx`**: Manages Telegram User session data.
- **`UserContext.tsx`**: Handles user profile state.
- **`TelegramProvider.tsx`**: Initializes the Telegram Mini App SDK.

### 3. API & Services (`src/services`)
- **`api.ts`**: **CORE**. Central `fetch` wrapper. Automatically injects Telegram Auth headers.
- **`lib/supabase.ts`**: Supabase client for direct frontend access (if needed).

### 4. Components - Chat & Personas
- **`components/personas/PersonaGrid.tsx`**: Grid view of all available AI characters.
- **`components/personas/PersonaChat.tsx`**: The main chat container.
- **`components/personas/ChatInput.tsx`**: Text area with attachment buttons.
- **`components/personas/ChatMessage.tsx`**: Renders individual bubbles (User vs. AI).
- **`components/personas/TypingIndicator.tsx`**: Animated dots offering visual feedback.
- **`hooks/useChat.ts`**: **CRITICAL HOOK**. Manages streaming state, message history, and SSE connection.

### 5. Components - Navigation & Layout
- **`components/layout/SocialCardLayout.tsx`**: The main app shell with bottom tab bar.
- **`components/navigation/BottomTabBar.tsx`**: The sticky bottom navigation menu.
- **`components/tabs/PersonaTab.tsx`**: Switcher between Grid View and Chat View.
- **`components/tabs/ProfileTab.tsx`**: User profile view.

### 6. Styling (`src/styles`)
- **`persona-chat.css`**: Chat-specific styles (bubbles, animations).
- **`telegram-globals.css`**: Overrides to match Telegram native look.
- **`globals.css`**: Tailwind directives and base styles.

---

## 📄 Documentation (`/docs`)
- **`00-master-hierarchy.md`**: This file.
- **`01-architecture-overview.md`**: High-level system design.
- **`02-backend-api.md`**: API Reference.
- **`03-frontend-client.md`**: Frontend Architecture.
- **`04-authentication-security.md`**: Auth Flows.
- **`05-database-schema.md`**: DB Topography.
- **`06-deployment-guide.md`**: Server Setup.
- **`07-issues-roadmap.md`**: Known issues & Future plans.
