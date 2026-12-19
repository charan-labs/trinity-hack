# TRINITY HACK 2026 — Production & Deployment Guide

This guide documents the live production architecture and step-by-step deployment procedures for **Render (Backend API)**, **Firebase Hosting (Frontend SPA)**, and **Turso (LibSQL Database)**.

---

## Live Production URLs

| Component | Platform | URL |
|---|---|---|
| **Frontend Web App** | Firebase Hosting (`trinity-hack`) | https://trinity-hack.web.app |
| **Firebase Console** | Firebase | https://console.firebase.google.com/project/trinity-hack/overview |
| **Backend API (Primary)** | Render (`trinity-hack-backend`) | https://trinity-hack-backend.onrender.com |
| **Backend API (Secondary)** | Render (`trinity-hack`) | https://trinity-hack.onrender.com |
| **API Health Check (Primary)** | Render | https://trinity-hack-backend.onrender.com/api/health |
| **API Health Check (Secondary)** | Render | https://trinity-hack.onrender.com/api/health |

---

## 1. Backend Deployment (Render)

The backend is a stateless Node.js + TypeScript HTTP server located in [`backend/`](./backend) (`backend/src/index.ts`), connecting to Turso over HTTPS (`TURSO_URL` + `TURSO_TOKEN`). Both Render instances (`trinity-hack-backend` and `trinity-hack`) run the exact same codebase against the shared Turso database and `SESSION_SECRET`.

### 1.1 Render Service Configuration

Configured via [`render.yaml`](./render.yaml) (or manually in the Render Dashboard as a **Web Service**):

| Setting | Value |
|---|---|
| **Runtime** | `Node` |
| **Root Directory** | `backend` |
| **Branch** | `main` |
| **Build Command** | `npm install && npm run build` |
| **Start Command** | `node dist/cluster.js` |
| **Health Check Path** | `/api/health` |
| **Autoscaling (`render.yaml`)** | `minInstances: 1`, `maxInstances: 10` (`70%` CPU / `75%` Memory targets) |

> **Important:** Do **not** use `npm start` / `yarn start` on Render. The local `backend/package.json` `start` script passes `--env-file=.env`, which fails in production because `.env` is excluded from Git. Always use `node dist/cluster.js` (or `node dist/index.js` for single-worker) on Render.

### 1.2 Backend Environment Variables (Render Dashboard)

Set these in **Render -> Service -> Environment**:

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Yes | Set to `production` |
| `RENDER_INSTANCE_ID` | Recommended | Instance label (`trinity-hack-backend` or `trinity-hack`, exposed via `X-Instance-Id` & `/api/health`) |
| `CLUSTER_WORKERS` | Recommended | Worker processes per Render instance (default `2` in `render.yaml`) |
| `TURSO_URL` | Yes | Your Turso LibSQL primary HTTPS/libsql URL (must be identical on both instances) |
| `TURSO_READ_URL` | Optional | Turso read-replica URL for `dbExecuteRead` public read queries |
| `TURSO_TOKEN` | Yes | Your Turso database auth token (must be identical on both instances) |
| `REDIS_URL` | Recommended | Managed Redis (`redis://` or `rediss://`) for distributed L2 cache & rate limiting; gracefully falls back to L1 memory if unset |
| `SESSION_SECRET` | Yes | Long random cryptographic secret (32+ chars) for HMAC-SHA256 session tokens (must be identical on both instances) |
| `MAX_ACTIVE_REQUESTS` | Optional | Load-shedding threshold per worker before returning `503 Retry-After: 2` (default `25000`) |
| `DB_MAX_CONCURRENT` | Optional | Max concurrent Turso HTTP operations per worker (default `64`) |
| `DEV_NAME` | Fresh DB only | Initial protected `DEVELOPER` display name (optional once seeded in Turso) |
| `DEV_EMAIL` | Fresh DB only | Initial protected `DEVELOPER` email (optional once seeded in Turso) |
| `DEV_INITIAL_PASSWORD` | Fresh DB only | Initial protected `DEVELOPER` password (optional once seeded in Turso) |

#### Optional Rate-Limiting & Backoff Overrides

All rate limits in [`backend/src/security.ts`](./backend/src/security.ts) are configurable via environment variables:

| Variable | Default | Description |
|---|---|---|
| `RATE_LIMIT_AUTH_WINDOW_MS` | `900000` (15 min) | Window for auth routes (`/api/auth/login`, `/api/auth/team-login`, `/api/public/register`) |
| `RATE_LIMIT_AUTH_IP_MAX` | `20` | Max auth requests per IP per window |
| `AUTH_BACKOFF_FREE_ATTEMPTS` | `3` | Failed attempts allowed before exponential backoff |
| `AUTH_BACKOFF_BASE_MS` | `2000` (2 sec) | Initial exponential backoff delay |
| `AUTH_BACKOFF_MAX_MS` | `300000` (5 min) | Maximum backoff delay per account/IP |
| `RATE_LIMIT_PUBLIC_WINDOW_MS` | `60000` (1 min) | Window for `/api/public/*` and `/api/health` |
| `RATE_LIMIT_PUBLIC_MAX` | `120` | Max public requests per IP per window |
| `RATE_LIMIT_AUTHED_WINDOW_MS` | `60000` (1 min) | Window for authenticated `/api/*` routes |
| `RATE_LIMIT_AUTHED_MAX` | `240` | Max authenticated requests per IP per window |

### 1.3 Updating & Redeploying Backend

1. Commit and push changes to the `main` branch on GitHub (`saicharan-bhuthkuri/trinity-hack`).
2. Render automatically builds (`npm install && npm run build`) and restarts `node dist/index.js` on both `trinity-hack-backend` and `trinity-hack` (using graceful `SIGTERM` connection draining and `65s` keep-alive timeouts).
3. Verify health and telemetry on both instances:
   - `https://trinity-hack-backend.onrender.com/api/health` (`{"ok":true,"status":"UP","instance":"trinity-hack-backend"}`)
   - `https://trinity-hack.onrender.com/api/health` (`{"ok":true,"status":"UP","instance":"trinity-hack"}`)
   - Append `?details=1` to inspect `latencyMs` (`p50`/`p95`/`p99`), `eventLoopLagMs`, `memoryMb`, `cache`, `redis`, and `db` circuit-breaker/pool metrics.

### 1.4 Progressive Load Testing (`1k` → `100k` Virtual Users)

Run the built-in progressive load test against two local clustered backend instances (`4` total workers + local Turso simulator):

```powershell
npm --prefix backend run build
node load-tests/progressive-load-test.mjs
```

> **Note:** On Render's free tier, services spin down after inactivity; the first request after idle may take ~30–50 seconds to wake up.

---

## 2. Frontend Deployment (Firebase Hosting)

The frontend is a React 19 + TypeScript + Vite 6 + Tailwind CSS v4 SPA located in [`frontend/`](./frontend).

### 2.1 Firebase Configuration Files

- [`firebase.json`](./firebase.json): Serves `frontend/dist` and rewrites all routes (`**`) to `/index.html` for SPA routing.
- [`.firebaserc`](./.firebaserc): Sets the default Firebase project to `trinity-hack`.
- [`frontend/.env.production`](./frontend/.env.production) *(gitignored)*: Sets `VITE_API_BASE_URL=https://trinity-hack-backend.onrender.com` and `VITE_API_BASE_URLS=https://trinity-hack-backend.onrender.com,https://trinity-hack.onrender.com` so production builds distribute API traffic across both Render instances using health- and latency-aware round-robin with automatic failover (`502`/`503`/`504`/network errors) and startup `warmUpApiServers()` pre-warming.

### 2.2 Step-by-Step Build & Deploy Commands

Run from the repository root (`trinity hack/`):

```powershell
# 1. Ensure frontend/.env.production lists both Render backend URLs
# VITE_API_BASE_URL=https://trinity-hack-backend.onrender.com
# VITE_API_BASE_URLS=https://trinity-hack-backend.onrender.com,https://trinity-hack.onrender.com

# 2. Type-check and build the production bundle into frontend/dist
npm --prefix frontend run build

# 3. Deploy to Firebase Hosting
firebase deploy --only hosting --project trinity-hack
```

### 2.3 First-Time Firebase Setup Reference

If setting up from scratch on another machine:

```powershell
npm install -g firebase-tools
firebase login
firebase projects:list
firebase deploy --only hosting --project trinity-hack
```

---

## 3. UptimeRobot Monitoring (Keep Render Awake)

Render's free tier spins down after 15 minutes of inactivity. Use [UptimeRobot](https://uptimerobot.com) (free tier) to monitor both services and keep the backend warm.

[`backend/src/index.ts`](./backend/src/index.ts) handles both `GET` and `HEAD` requests on `/api/health` and `/` returning HTTP `200` with `{"ok":true,"status":"UP"}`.

### 3.1 Backend Monitors (Render Keep-Alive — Both Instances)

Create an UptimeRobot monitor for **both** Render instances so neither spins down:

| Field | Primary Instance | Secondary Instance |
|---|---|---|
| **Monitor Type** | `HTTP(s)` *(or `Keyword` `"status":"UP"`)* | `HTTP(s)` *(or `Keyword` `"status":"UP"`)* |
| **Friendly Name** | `Trinity Hack Backend (Primary)` | `Trinity Hack Backend (Secondary)` |
| **URL (or IP)** | `https://trinity-hack-backend.onrender.com/api/health` | `https://trinity-hack.onrender.com/api/health` |
| **Monitoring Interval** | `5 minutes` | `5 minutes` |

### 3.2 Frontend Monitor (Firebase Hosting)

| Field | Value |
|---|---|
| **Monitor Type** | `HTTP(s)` |
| **Friendly Name** | `Trinity Hack Frontend` |
| **URL (or IP)** | `https://trinity-hack.web.app` |
| **Monitoring Interval** | `5 minutes` |

---

## 4. Production Security Checklist

- **RBAC Enforcement**: Enforced on both backend endpoints ([`backend/src/index.ts`](./backend/src/index.ts)) and Dashboard UI ([`DashboardPage.tsx`](./frontend/src/components/DashboardPage.tsx)) across `DEVELOPER`, `CO-ORDINATOR`, `SPOC`, `OPERATOR`, and `TEAM_LEADER`.
- **Secrets Isolation**: `.env`, `backend/.env`, `.env.local`, `frontend/.env.production`, `.firebase/`, and `firebase-debug.log` are excluded by [`.gitignore`](./.gitignore). No secrets are shipped in `frontend/dist`.
- **Upload Safety**: `.pdf` (`%PDF-`) and `.pptx` (`PK\x03\x04` + OOXML markers) uploads are validated by content signature, MIME type, size limit, and path-traversal checks, stored in Turso outside any web root, and served with `X-Content-Type-Options: nosniff` and `Content-Security-Policy: sandbox`.
- **Safe Error Handling**: Internal stack traces and raw database errors are logged server-side only; clients receive generic `500` error messages.
