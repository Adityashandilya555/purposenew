# 02. Backend API Documentation

The backend is built with **FastAPI** and runs on port `8000`. All API routes are prefixed with `/api`.

## 📡 Base URL
- **Local**: `http://localhost:8000/api`
- **Tunnel (Dev)**: `https://<your-tunnel-url>/api`

## 🔑 Authentication
Most endpoints require Telegram authentication (except Health and Public Persona creation).
- **Header**: `Authorization: tma <initData>`
- **Query Parameter**: `?initData=<initData>` (Alternative)

---

## 🏥 Health Check

### `GET /health`
Checks if the API is running.
- **Auth**: None
- **Response**:
  ```json
  { "status": "healthy" }
  ```

---

## 🎭 Personas
Managed in `backend/app/api/routes/personas.py`.

### `GET /personas`
List all active personas.
- **Auth**: Non-Authenticated (public).
- **Response**: `PersonaListResponse` (List of personas)

### `GET /personas/{persona_id}`
Get details of a specific persona.
- **Auth**: Authenticated (Optional implementation details may vary).
- **Response**: `PersonaResponse`

---

## 💬 Chat System
Managed in `backend/app/api/routes/chat.py`. This uses **SSE (Server-Sent Events)** for streaming responses.


```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant B as Backend
    participant AI as LLM (Groq/Gemini)
    
    U->>F: Sends "Hello"
    F->>F: Optimistic UI Update
    F->>B: POST /chat/stream/navi
    activate B
    B->>B: Load History & Context
    B->>AI: Stream Completion
    activate AI
    
    loop SSE Stream
        AI-->>B: Token
        B-->>F: Event: "token"
        F-->>U: Typewriter Effect
    end
    
    AI-->>B: Complete
    deactivate AI
    B->>B: Save Message to DB
    B-->>F: Event: "complete"
    deactivate B
```

### `POST /chat/stream/{persona_id}`
Stream a chat conversation with a persona.
- **Auth**: **Required**
- **Body**:
  ```json
  {
    "content": "Hello, how are you?"
  }
  ```
- **Response (Stream)**: Returns a stream of events:
  - `token`: Partial text chunks.
  - `tool_call`: When the AI uses a tool.
  - `complete`: Final message object.
  - `error`: If something fails.

### `GET /chat/history/{persona_id}`
Fetch past conversation history.
- **Auth**: **Required**
- **Query Params**: `limit` (default 50), `offset` (default 0)
- **Response**: `ChatHistoryResponse` (Conversation metadata + list of messages).

### `DELETE /chat/history/{persona_id}`
Clear conversation history with a persona.
- **Auth**: **Required**
- **Response**: `{ "status": "success" }`

---

## 🧪 Test Endpoints (Dev Only)
These endpoints bypass authentication for testing purposes. Do **NOT** expose these in production.

- `POST /chat/test/stream/{persona_id}`
- `GET /chat/test/history/{persona_id}`
- `DELETE /chat/test/history/{persona_id}`
