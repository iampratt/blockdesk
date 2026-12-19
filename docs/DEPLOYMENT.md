# Deployment Guide (`docs/DEPLOYMENT.md`)

`blockdesk` splits cleanly into two independent services:
1. **Web Terminal (`web/`)** — Next.js 15 App Router frontend (deploys cleanly to Vercel via [vercel.json](../vercel.json)).
2. **Backend API & Core (`src/blockdesk/`)** — FastAPI + DuckDB/Parquet + SQLite WAL state + RiskEngine.

## Option A: Split Cloud Deployment (Vercel + Container Host)
1. **Deploy FastAPI backend** (Railway, Fly.io, Render, or a VPS with static IP for India/SEBI compliance):
   ```bash
   docker build -f Dockerfile.api -t blockdesk-api .
   docker run -p 8000:8000 \
     -e BLOCKDESK_API_TOKEN="replace-with-strong-random-token" \
     -e BLOCKDESK_CORS_ORIGINS="https://your-app.vercel.app" \
     -e BLOCKDESK_ALERT_WEBHOOK_URL="" \
     -v $(pwd)/state:/app/state \
     -v $(pwd)/data:/app/data \
     blockdesk-api
   ```
2. **Deploy Next.js frontend to Vercel**:
   - Set environment variable `NEXT_PUBLIC_API_URL=https://your-api-host.example.com`.
   - Vercel automatically uses `vercel.json` (`npm --prefix web install` → `npm --prefix web run build`).

## Option B: Local Docker Compose (Both Services)
```bash
BLOCKDESK_API_TOKEN=local-dev-token docker compose up --build
```
- Web UI: `http://localhost:3000`
- FastAPI: `http://localhost:8000` (health check: `/api/health`)

## Required Security Environment Variables
| Variable | Purpose |
| --- | --- |
| `BLOCKDESK_API_TOKEN` | Required on any non-localhost deployment. Protects mutating endpoints (`/api/orders`, `/api/kill`, `/api/risk/reset-breaker`, `POST /api/journal`, `PUT /api/state/sync`, `POST /api/alerts/notify`). |
| `BLOCKDESK_CORS_ORIGINS` | Comma-separated allowed browser origins (defaults to `http://localhost:3000,http://127.0.0.1:3000`). |
| `BLOCKDESK_MAX_API_ORDERS_PER_MIN` | API sliding-window rate limit for `POST /api/orders` (default `20`). |
| `BLOCKDESK_ALERT_WEBHOOK_URL` | Optional webhook URL (Slack/Discord/Telegram relay) for server-side price alert delivery. |
| `NEXT_PUBLIC_API_URL` | Base URL for the FastAPI backend when the Next.js app is hosted separately. |

> **Never** expose an unauthenticated FastAPI instance with live broker keys to the public internet. Live trading remains hard-gated OFF until Gate G is explicitly satisfied.
