# 06. Production Deployment Guide (GCP / DigitalOcean)

This guide explains how to deploy the Persona Chat Platform to a production environment (VPS like Google Compute Engine or DigitalOcean Droplet) using Docker.

## 🌍 Infrastructure Requirements

1.  **Cloud Server (VPS)**
    - **Specs**: Min 2 vCPU, 4GB RAM (for streaming + n8n + DB overhead).
    - **OS**: Ubuntu 22.04 LTS (recommended).
    - **Ports**: Open 80 (HTTP) and 443 (HTTPS).

2.  **Domain Name (Required)**
    - **Why?**: Telegram Mini Apps **MUST** be served over HTTPS. You cannot use an IP address.
    - **Purchase**: GoDaddy, Namecheap, or Cloudflare.
    - **DNS Records**:
        - `A` record `@` -> Your VPS IP
        - `A` record `api` -> Your VPS IP (for Backend)
        - `A` record `n8n` -> Your VPS IP (for Workflow Automation)

---

## 🚀 Deployment Steps

### 1. Server Setup
SSH into your server and install Docker:
```bash
# Update and install Docker
sudo apt update && sudo apt upgrade -y
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
```

### 2. Project Setup
Clone your repository to the server:
```bash
git clone https://github.com/your-username/purpose.git
cd purpose
```

### 3. Environment Variables
Create the production `.env` file in `backend/`:
```bash
cp backend/.env.example backend/.env
nano backend/.env
```
**Critical Production Changes**:
- `APP_ENV=production`
- `DEBUG=false`
- `ALLOWED_ORIGINS=https://your-domain.com`
- `TELEGRAM_BOT_TOKEN`: Your real bot token.
- `WEBHOOK_URL`: `https://api.your-domain.com`

### 4. Running with Docker Compose
We use the existing `docker-compose.yml`, but for production, we need a **Reverse Proxy** (Caddy or Nginx) to handle SSL automatically.

#### Option A: Cloudflare Tunnel (Easiest)
If you don't want to manage SSL certificates manually:
1.  Install `cloudflared` on the VPS.
2.  Login: `cloudflared tunnel login`.
3.  Create tunnel: `cloudflared tunnel create purpose-prod`.
4.  Route traffic:
    - `https://your-domain.com` -> `http://localhost:5173` (Frontend build serve)
    - `https://api.your-domain.com` -> `http://localhost:8000`
    - `https://n8n.your-domain.com` -> `http://localhost:5678`

#### Option B: Nginx + Certbot
Manually configure Nginx to proxy requests to port 8000 (Backend) and 5678 (n8n).

---

## ⚡️ n8n Integration (Workflow Automation)

### 1. Hosting n8n
To host n8n alongside your app, add it to your `docker-compose.yml`:

```yaml
  n8n:
    image: docker.n8n.io/n8nio/n8n
    ports:
      - "5678:5678"
    environment:
      - N8N_HOST=n8n.your-domain.com
      - N8N_PORT=5678
      - N8N_PROTOCOL=https
      - WEBHOOK_URL=https://n8n.your-domain.com/
    volumes:
      - n8n_data:/home/node/.n8n
```

### 2. How it Works
1.  **AI Tool Call**: When the LLM decides to use a tool (e.g., "search_flight").
2.  **Backend Trigger**: The FastAPI backend sends a request to `https://n8n.your-domain.com/webhook/search_flight`.
3.  **n8n Execution**: n8n runs the visual workflow.
4.  **Response**: n8n returns the result to FastAPI, which gives it back to the LLM to summarize.

---

## 📊 Summary of Needed Domains

| Subdomain | Usage | Notes |
|-----------|-------|-------|
| `your-domain.com` | Frontend | Serve built React assets (`dist/`) |
| `api.your-domain.com` | Backend | FastAPI endpoints (`/api/...`) |
| `n8n.your-domain.com` | Automation | n8n Dashboard & Webhooks |
