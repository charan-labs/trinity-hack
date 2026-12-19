# TRINITY HACK 2026 — Official Hackathon Portal

Official registration, problem statement, attendance, shortlisting, encrypted UTM analytics, and RBAC administration portal for **TRINITY HACK 2026** (Trinity College of Engineering & Technology, Autonomous, Peddapalli).

- **Live Frontend:** https://trinity-hack.web.app
- **Live Backend APIs (Load-Balanced):**
  - Primary: https://trinity-hack-backend.onrender.com
  - Secondary: https://trinity-hack.onrender.com
- **Production & Deployment Guide:** [`PRODUCTION.md`](./PRODUCTION.md)

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6 (with `React.lazy` code-splitting & vendor chunking), Tailwind CSS v4, Lucide Icons, SheetJS (`xlsx`, dynamically imported)
- **Backend:** Node.js HTTP server (TypeScript), `gzip` response compression, HMAC-SHA256 session tokens, `scrypt` password hashing, AES-256-GCM per-user dashboard URL & UTM token encryption
- **Database:** Turso (LibSQL over HTTP pipeline API)
- **Hosting:** Firebase Hosting (Frontend) + Render (Backend)

---

## Repository Structure

```text
trinity-hack/
├── backend/
│   ├── src/
│   │   ├── index.ts        # HTTP API server, RBAC, gzip, routes, upload/download handlers
│   │   ├── db.ts           # Turso client, schema creation, column migrations, audit logs
│   │   ├── auth.ts         # scrypt hashing, HMAC-SHA256 sessions, AES-256-GCM URL & UTM tokens
│   │   ├── seed.ts         # Protected DEVELOPER account verification/seeding
│   │   └── security.ts     # Rate limiting, exponential backoff, strict validation, upload checks
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── public/
│   │   ├── robots.txt      # Crawler rules & sitemap reference
│   │   └── sitemap.xml     # XML sitemap with image metadata
│   ├── src/
│   │   ├── components/     # Lazy-loaded pages, Registration, Login, Student & Admin Dashboards
│   │   ├── data/           # Default hackathon content & fallbacks
│   │   ├── lib/api.ts      # Typed API client with multi-instance load balancing & failover
│   │   └── types/          # TypeScript interfaces
│   ├── .env.example
│   ├── .env.production     # Production multi-instance VITE_API_BASE_URLS configuration
│   ├── index.html          # SEO metadata, Schema.org Event JSON-LD, preconnect hints
│   ├── package.json
│   └── vite.config.ts      # Manual vendor chunks (react-vendor, icons, xlsx) & dev proxy
├── firebase.json           # Firebase Hosting config, cache headers, SPA rewrite
├── .firebaserc             # Default Firebase project (trinity-hack)
├── render.yaml             # Render Blueprint for dual backend web services
└── PRODUCTION.md           # Detailed Render & Firebase deployment guide
```

---

## Role-Based Access Control (RBAC)

Permissions are enforced on both the backend API and the Dashboard UI:

| Module | `DEVELOPER` | `CO-ORDINATOR` | `SPOC` | `OPERATOR` |
|---|---|---|---|---|
| Registered Teams | Full Access | Operational Manage | View Only | Edit + Mark Attendance (in Team Details) |
| Attendance (Overview & Export) | Full Access | Operational Manage | View Only | — |
| Team Shortlisting | Full Access | Operational Manage | View Only | — |
| Problem Statements | Full Access | Operational Manage | View Only | View Only |
| Courses & Departments | Full Access | Operational Manage | View Only | — |
| PPT & Guidelines | Full Access | Operational Manage | View Only | — |
| Institute SPOCs | Full Access | Operational Manage | View Only | — |
| Implementation Team | Full Access | Operational Manage | View Only | — |
| Hackathon Pulse | Full Access | Operational Manage | View Only | — |
| Inquiries | Full Access | Operational Manage | View Only | Edit Access (Resolve/Reopen) |
| UTM Tracking | Full Access | Operational Manage | View Only (Analytics) | — |
| Co-ordinators & RBAC | Full Access | Operational Manage | View Only | — |
| Security Audit Log | Full Access | — | — | — |

Team Leaders sign in separately via `/api/auth/team-login` to access the **Student Dashboard** (roster management, OTP-style PS ID selection, and PDF/PPTX project submission).

---

## Key Features

- **Per-User Salted Encrypted Dashboard URLs**: Each user and team receives a unique `dashboard_salt` in Turso; `#dashboard/<token>` URLs are encrypted with **AES-256-GCM** and verified via `/api/auth/verify-dashboard-url` so one user's URL cannot access another user's dashboard.
- **AES-256-GCM Encrypted UTM Tracking**: Generate tamper-proof `?utm_enc=<token>#<targetPage>` links for all public pages (`Home`, `About`, `Themes`, `Guidelines`, `Problem Statement`, `Roadmap`, `FAQs`, `Contact`, `Know Your SPOC`, `Team`, `Registration`, `Login`) and track verified campaign visits in **Campaign Attribution Analytics**.
- **Team Leader Registration & Student Dashboard**: Supports **Offline** and **Online** modes, Student / Other tracks, Aadhaar/ID-matched full name, 10-digit mobile validation, Confirm Portal Password, mandatory **Privacy Policy & Terms & Conditions** agreement checkbox, OTP-style PS ID entry, and registration status toggle (`OPEN` / `UPCOMING` / `CLOSED`).
- **Legal & Policies Portal (`12` Official Pages)**: Lazy-loaded policy center (`LegalPolicyPage.tsx`) linked from the footer and registration form covering **Terms & Conditions** (`#terms`), **Privacy Policy** (`#privacy`), **Cookie Policy** (`#cookies`), **Code of Conduct** (`#code-of-conduct`), **Participation Policy** (`#participation-policy`), **Submission Guidelines** (`#submission-guidelines`), **Judging & Evaluation Policy** (`#judging-policy`), **Intellectual Property Policy** (`#ip-policy`), **Prize & Rewards Policy** (`#prize-policy`), **Cancellation Policy** (`#cancellation-policy`), **Disclaimer** (`#disclaimer`), and **Accessibility Statement** (`#accessibility`).
- **Attendance & Team Shortlisting**: Configurable attendance window (`Open` / `Upcoming` / `Closed`), Team Present/Absent gating for individual member marking, single-sheet Excel attendance export, and round-based shortlisting for Present teams.
- **Problem Statements (Import & Export)**: Bulk import up to **300** problem statements from `.xls` / `.xlsx` workbooks with downloadable sample template, `.xlsx` export, bulk publish, A–Z / Z–A ID sorting, and pagination (`10` / `20` / `50` / `100`).
- **Dual-Instance Render Load Balancing & Failover**: Distributes API traffic across `https://trinity-hack-backend.onrender.com` and `https://trinity-hack.onrender.com` (`VITE_API_BASE_URLS`) using in-flight & latency-aware round-robin, startup `warmUpApiServers()` pre-warming, automatic failover on `502`/`503`/`504` or network errors, aligned Render keep-alive timeouts (`65s`), and graceful `SIGTERM`/`SIGINT` shutdown. Both instances share the same Turso database and `AUTH_SECRET` for stateless horizontal scaling.
- **Student Submission Wizard & Tabbed Team Details**: 4-step Project Submission wizard in `StudentDashboard.tsx` (`Problem Statement`, `Proposed Solution`, `IFT 12 Questions` with official word-range limits and copy/cut/paste protection, and `Project PDF`) paired with a 4-tab Admin `TeamDetailsPage.tsx` (`Team Details`, `Problem & Solution`, `IFT 12 Questions`, `Project PDF`).
- **Performance & SEO**: Route-level `React.lazy` code-splitting, on-demand `xlsx` loading, backend `gzip` compression, Firebase Hosting `Cache-Control` headers, `sitemap.xml`, `robots.txt`, Open Graph tags, and Schema.org `Event` structured data.

---

## Local Development

### Prerequisites

- Node.js 20+ (with `npm`)
- A Turso database URL and auth token

### 1. Configure Backend Environment

Create `backend/.env`:

```env
PORT=4000
TURSO_URL=libsql://your-db.turso.io
TURSO_TOKEN=your-turso-token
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

For multi-instance Render deployment, both `trinity-hack-backend` and `trinity-hack` in [`render.yaml`](./render.yaml) must share the exact same `TURSO_URL`, `TURSO_TOKEN`, `AUTH_SECRET`, `DASHBOARD_ENC_KEY`, and `UTM_ENC_KEY` environment variables. For full production deployment instructions on **Render** and **Firebase Hosting**, see [`PRODUCTION.md`](./PRODUCTION.md).
