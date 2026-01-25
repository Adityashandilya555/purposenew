# 08. Local Setup Guide for Teammates

This guide provides step-by-step instructions to set up the Persona Chat Platform locally. It includes a **Golden Prompt** for Antigravity AI to automate the entire setup process.

---

## 🚀 Quick Start (The "Golden Prompt")

If you are using **Antigravity** (or a similar Agentic AI), simply copy-paste this prompt after cloning the repo. The AI will handle the rest.

### ✨ The Antigravity Prompt
```markdown
I have just cloned the 'purpose' repository. Please set up the entire project for local development by following these steps:

1.  **Backend Setup**:
    - Navigate to the `backend/` directory.
    - Create a python virtual environment: `python3 -m venv venv`.
    - Activate it: `source venv/bin/activate`.
    - Install dependencies: `pip install -r requirements.txt`.
    - Create a `.env` file from `.env.example`.
    - Ask me for the following secrets to populate `.env`: `TELEGRAM_BOT_TOKEN`, `GROQ_API_KEY`, `SUPABASE_KEY`.

2.  **Frontend Setup**:
    - Navigate to the `src/` directory (root).
    - Install dependencies: `npm install`.
    - Create `.env.local` with the VITE_ variables I provide.

3.  **Docker Services**:
    - Run `docker-compose up -d redis` in the backend folder to start the required Redis cache.

4.  **Verification**:
    - Start the backend server: `uvicorn app.main:app --reload`.
    - Start the frontend: `npm run dev`.
    - Check if `http://localhost:8000/api/health` returns "healthy".
```

---

## 🛠 Manual Setup Guide

If you prefer setting up manually, follow these steps.

### Prerequisites
- Node.js 18+
- Python 3.11+
- Docker (for Redis)

### Step 1: Clone the Repository
```bash
git clone https://github.com/Adityashandilya555/purpose.git
cd purpose
```

### Step 2: Backend Setup (FastAPI)
1.  Navigate to backend:
    ```bash
    cd backend
    ```
2.  Set up Python environment:
    ```bash
    python3 -m venv venv
    source venv/bin/activate
    pip install -r requirements.txt
    ```
3.  Configure Environment:
    ```bash
    cp .env.example .env
    ```
    Populate `.env` with the following **Required Keys**:
    - `TELEGRAM_BOT_TOKEN`: Get from @BotFather.
    - `SUPABASE_URL` & `SUPABASE_KEY`: From Supabase Dashboard.
    - `GROQ_API_KEY`: From Groq Console (for LLM).
    - `REDIS_URL`: Keep as `redis://localhost:6379` for local.

4.  Start Redis:
    ```bash
    docker-compose up -d redis
    ```
5.  Start Backend:
    ```bash
    uvicorn app.main:app --reload
    ```
    Your API is now running at `http://localhost:8000`.

### Step 3: Frontend Setup (React)
1.  Open a new terminal in the project root (`purpose/`).
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Configure Environment:
    Create `.env.local`:
    ```env
    VITE_SUPABASE_URL=https://your-project.supabase.co
    VITE_SUPABASE_ANON_KEY=your-anon-key
    VITE_API_URL=http://localhost:8000/api
    ```
4.  Start Frontend:
    ```bash
    npm run dev
    ```
    Your app is now running at `http://localhost:5173`.

---

## 🔑 Required API Keys Checklist

To run the app, you need to acquire these keys:

| Key Name | Service | Purpose | Where to get |
|----------|---------|---------|--------------|
| `TELEGRAM_BOT_TOKEN` | Telegram | Auth Validation | @BotFather |
| `SUPABASE_URL / KEY` | Supabase | Database | Project Settings -> API |
| `GROQ_API_KEY` | Groq | AI Responses | console.groq.com |
| `GEMINI_API_KEY` | Google | Fallback AI | aistudio.google.com |

### 🔒 Security Note
Never commit your `.env` or `.env.local` files to GitHub. They are already added to `.gitignore`.
