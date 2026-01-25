# 07. Issues, Incomplete Features & Roadmap

This document outlines the current limitations, potential issues, and unimplemented features discovered during the codebase audit. It serves as a roadmap for future development.

## 🚧 Incomplete Features

### 1. n8n Integration (Partially Implemented)
- **Status**: The `ToolService` (`backend/app/services/tool_service.py`) has the structure for executing tools but relies heavily on "mock" modes.
- **Missing**:
    - Real-time webhook registration.
    - Robust error handling for n8n timeouts.
    - Authentication between backend and n8n (currently relies on open webhooks or simple headers).
- **File**: `backend/app/services/tool_service.py`

### 2. File Uploads (Placeholder-Only)
- **Status**: The UI shows an attachment icon, but there is no backend support for handling file uploads.
- **Missing**:
    - `POST /upload` endpoint.
    - S3/Supabase Storage integration.
    - Frontend logic to handle file selection and progress.
- **File**: `src/components/personas/ChatInput.tsx`

### 3. User Settings & Profile Editing
- **Status**: The "Profile" tab exists but focuses on read-only display or hardcoded values.
- **Missing**:
    - Edit profile form.
    - Avatar upload.
    - `PUT /profile` endpoint.

---

## 🐛 Potential Issues & Technical Debt

### 1. Hardcoded Mock Data in Frontend
- **Issue**: Several components still rely on `mockThreads` or hardcoded lists instead of fetching from the API.
- **Impact**: Users see static data that doesn't reflect the database state.
- **Location**: `src/App.tsx`, `src/components/tabs/PersonaTab.tsx` (uses internal mock vs API in some places).

### 2. Chat History Synchronization
- **Issue**: The `useChat` hook manually manages a local `messages` state which might get out of sync with the server if a stream fails or network drops.
- **Risk**: User sees a message that wasn't actually saved to the DB.
- **Fix**: Implement a "sync" or "refresh" mechanism on mount to reconcile local state with server state.

### 3. Telegram Auth Token Expiry
- **Issue**: The `initData` from Telegram expires after 24 hours.
- **Risk**: If a user keeps the app open for >24h, requests will start failing with `401 Unauthorized` without a clear UI prompt to refresh/reload.
- **Fix**: Add an interceptor in `src/services/api.ts` to detect 401s and prompt the user to reload the Mini App.

### 4. Rate Limiting Scalability
- **Issue**: Rate limiting is backed by Redis but implemented in a simple middleware (`ChatRateLimiter`).
- **Risk**: High concurrency might lead to race conditions or incorrect tracking.
- **Recommendation**: Move to a dedicated rate-limiting library (e.g., `fastapi-limiter`) for production.

### 5. Synchronous Database Client (Performance Bottleneck)
- **Issue**: The current `supabase-py` client is synchronous and blocks the event loop during database calls (`persona_repo`, `message_repo`).
- **Impact**: Limits concurrency to ~8-10 requests per second per worker, regardless of LLM streaming speed.
- **Fix**: Switch to the asynchronous Supabase client (`supabase-py[async]`) or wrap calls in `asyncio.to_thread()`.

---

## 🗺 Future Roadmap

### Phase 1: Stability (Immediate)
- [ ] Implement robust error boundaries in React to prevent white-screen crashes.
- [ ] Replace all hardcoded "ToDo" mocks with actual API calls or empty states.
- [ ] Add `401` Interceptor for expired Telegram sessions.

### Phase 2: Feature Completion
- [ ] **Tools**: Finish n8n webhook integration and remove `use_mock_tools=True` from `chat.py`.
- [ ] **Profile**: Allow users to update their bio and avatar.
- [ ] **Memory**: Visualize "Character Memories" so users can see what the AI remembers about them.

### Phase 3: Scaling
- [ ] **Vector Database**: Move from simple PG search to `pgvector` for long-term memory retrieval.
- [ ] **Payments**: Integrate Telegram Stars for premium persona features.
- [ ] **Monitoring**: Add Sentry for frontend/backend error tracking.
