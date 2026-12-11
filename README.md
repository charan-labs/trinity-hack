# TRINITY HACK 2026 — Official Hackathon Portal

Official registration, problem statement, team management, and RBAC administration portal for **TRINITY HACK 2026** (Trinity College of Engineering & Technology, Autonomous).

- **Live Frontend:** https://trinity-hack.web.app
- **Live Backend API:** https://trinity-hack-backend.onrender.com
- **Production & Deployment Guide:** [`PRODUCTION.md`](./PRODUCTION.md)

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons, SheetJS (`xlsx`)
- **Backend:** Node.js HTTP server (TypeScript), custom HMAC-SHA256 session tokens, `scrypt` password hashing
- **Database:** Turso (LibSQL over HTTP pipeline API)
- **Hosting:** Firebase Hosting (Frontend) + Render (Backend)

---

## Repository Structure

```text
trinity-hack/
├── backend/
│   ├── src/
│   │   ├── index.ts        # HTTP API server, RBAC, routes, upload/download handlers
│   │   ├── db.ts           # Turso client, schema creation, column migrations, audit logs
│   │   ├── auth.ts         # scrypt password hashing & HMAC-SHA256 session tokens
│   │   ├── seed.ts         # Protected DEVELOPER account verification/seeding
│   │   └── security.ts     # Rate limiting, exponential backoff, strict validation, upload magic-byte checks
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── components/     # Landing sections, Registration, Login, Student & Admin Dashboards
│   │   ├── data/           # Default hackathon content & fallbacks
│   │   ├── lib/api.ts      # Typed API client with VITE_API_BASE_URL support
│   │   └── types/          # TypeScript interfaces
│   ├── .env.example
│   ├── package.json
│   └── vite.config.ts
├── firebase.json           # Firebase Hosting config (serves frontend/dist with SPA rewrite)
├── .firebaserc             # Default Firebase project (trinity-hack)
├── render.yaml             # Render Blueprint for backend web service
└── PRODUCTION.md           # Detailed Render & Firebase deployment guide
```

---

## Role-Based Access Control (RBAC)

Permissions are enforced on both the backend API and the Dashboard UI:

| Module | `DEVELOPER` | `CO-ORDINATOR` | `SPOC` | `OPERATOR` |
|---|---|---|---|---|
| Registered Teams | Full | Full | View | View |
| Problem Statements | Full | Full | View | View |
| Courses & Depts | Full | Full | View | — |
| PPT & Guidelines | Full | Full | View | — |
| Institute SPOCs | Full | Full | View | — |
| Implementation Team | Full | Full | View | — |
| Hackathon Pulse & Updates | Full | Full | View | — |
| Co-ordinators | Full | Full | View | — |
| RBAC (Role Assignment) | Full | — | — | — |
| Security Audit Log | Full | — | — | — |

Team Leaders sign in separately via `/api/auth/team-login` to access the **Student Dashboard** (roster management and PDF/PPTX project submission).

---

## Key Features

- **Team Leader Registration**: Supports **Offline** and **Online** participation modes, Student / Other registration tracks, Aadhaar/ID-matched full name, `+91` mobile verification, and Confirm Portal Password validation.
- **Problem Statements (Import & Export)**: Bulk import up to **300** problem statements from `.xls` / `.xlsx` workbooks with client & server validation and downloadable sample template, `.xlsx` export, bulk publish, A–Z / Z–A ID sorting, and configurable pagination (`10` / `20` / `50` / `100` per page).
- **Live Landing Page Management**: Co-ordinators and Developers can update **Hackathon Pulse & Updates** (eyebrow, status badge, announcements, and live countdown), **Institute SPOCs**, **Implementation Team**, **Official Idea PPT**, and **Guidelines PDF** directly from the Dashboard.
- **Security Hardening**: Configurable per-IP and per-account rate limiting with exponential backoff, strict input validation, magic-byte file upload verification, and immutable security audit logs.

---

## Local Development

### Prerequisites

- Node.js 20+ (with `npm` or `pnpm`)
- A Turso database URL and auth token

### 1. Configure Backend Environment

Create `backend/.env`:

```env
PORT=4000
TURSO_DATABASE_URL=libsql://your-db.turso.io
TURSO_AUTH_TOKEN=your-turso-token
SESSION_SECRET=replace-with-long-random-secret

# Required only on a brand-new empty database to seed the first DEVELOPER account:
DEV_NAME=CHARAN
DEV_EMAIL=your-email@gmail.com
DEV_INITIAL_PASSWORD=YourStrongPassword
```

### 2. Install & Run

```powershell
# Install dependencies
npm --prefix backend install
npm --prefix frontend install

# Start backend (compiles TypeScript and loads backend/.env)
npm --prefix backend start

# In a second terminal, start Vite dev server (proxies /api -> http://localhost:4000)
npm --prefix frontend run dev
```

### 3. Build for Production

```powershell
npm --prefix backend run build
npm --prefix frontend run build
```

For full production deployment instructions on **Render** and **Firebase Hosting**, see [`PRODUCTION.md`](./PRODUCTION.md).
