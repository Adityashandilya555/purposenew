# 04. Authentication & Security

The platform uses **Telegram Native Authentication**, leveraging the cryptographic proofs provided by the Telegram Mini Apps SDK.

## 🔐 The Authentication Flow


```mermaid
sequenceDiagram
    participant TG as Telegram App
    participant C as Client (React)
    participant S as Server (FastAPI)
    
    TG->>C: Open App (inject initData)
    C->>C: Extract initData from URL
    
    loop Every API Request
        C->>S: Request + Header [Authorization: tma <initData>]
        activate S
        S->>S: Extract Hash & Auth Date
        S->>S: HMAC_SHA256(Secret, Data)
        
        alt Signature Matches & < 24h old
            S-->>C: 200 OK (Process Request)
        else Invalid or Stale
            S-->>C: 401 Unauthorized
        end
        deactivate S
    end
```

1.  **Client-Side Initialization**:
    - The Telegram App invokes the Mini App.
    - `src/services/api.ts` extracts `initData` using `@telegram-apps/sdk-react`.
    - This `initData` is a query-string format containing user info, auth date, and a hash.

2.  **Request Authorization**:
    - Every secure API request includes the `initData` in the header:
    ```http
    Authorization: tma query_id=...&user=...&auth_date=...&hash=...
    ```

3.  **Server-Side Validation** (`backend/app/api/middleware/telegram_auth.py`):
    - **Step 1**: Check if header exists.
    - **Step 2**: Parse the query string.
    - **Step 3 (HMAC Validation)**: Re-calculate the hash using `TELEGRAM_BOT_TOKEN` as the secret key.
    - **Step 4**: Compare calculated hash with the provided `hash`.
    - **Step 5**: Check `auth_date`. If it's older than 24 hours, reject the request (Replay Attack Prevention).

## 🛡 Security Middleware

The `TelegramAuthMiddleware` protects all routes except:
- `/health`
- `/docs` / `/redoc`

### Usage in Routes
Endpoints access the user via the dependency injection:

```python
from app.api.middleware.telegram_auth import get_telegram_user

@router.get("/profile")
async def profile(user: dict = Depends(get_telegram_user)):
    user_id = user["id"]
    # ...
```

## ⚠️ Important Configuration
To make this work in production, you **MUST** set the `TELEGRAM_BOT_TOKEN` environment variable in `backend/.env`.
```env
TELEGRAM_BOT_TOKEN=123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11
```
This token is never exposed to the frontend.
