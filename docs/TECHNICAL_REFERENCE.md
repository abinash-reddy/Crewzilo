# Crewzilo technical reference

Versions, folders, routes, settings and commands in detail. For a plain introduction, read the [README](../README.md).

## Technology Stack

### Frontend (`src/`)
- **Framework:** React `^19.3.1`, TypeScript `~7.0.2`, Vite `^8.4.3`
- **Routing:** React Router DOM `^7.18.7` (with route-level `React.lazy` code splitting)
- **Styling & Design System:** Tailwind CSS `^4.3.5` (`@tailwindcss/vite`), `clsx`, `tailwind-merge`, `class-variance-authority`
  - **Palette (tokens in `src/index.css`):** Porcelain (`#F3F4F7`), Surface (`#FFFFFF`), Border (`#DDE0E7`), Iron primary and ink (`#0F1115`), Gold for money and the brand spark (`#F2B233`), Signal for running things (`#3DDBB8`), Live Teal (`#0F766E`), Warn Amber (`#B45309`), Danger Red (`#B91C1C`). Dark "stage" surfaces re-point the primary tokens to gold.
  - **Typography:** `Unbounded Variable` (display), `Hanken Grotesk Variable` (body), `Geist Mono Variable` (code, IDs, money)
- **State & Data Fetching:** TanStack Query `^5.108.9` (server state), Zustand `^5.1.0` (UI/auth state; access token stored strictly in memory)
- **Workflow Canvas:** React Flow (`@xyflow/react ^13.1.0`)
- **Charts & Animation:** Recharts `^3.11.3`, Motion for React (`motion ^15.0.2`), Lucide React (`^1.91.0`)
- **Validation:** Zod `^4.6.7`
- **Linting & E2E:** `oxlint ^1.97.0`, Playwright `^1.66.0`

### Backend API & Worker (`backend/`)
- **Runtime & Framework:** Node.js, Express `^4.21.2`, TypeScript `^5.8.2`, `tsx ^4.19.3`
- **Database & Cache:** PostgreSQL (`pg ^8.14.1`) with **21 ordered additive SQL migrations** (`0001`–`0021`), Redis (`ioredis ^5.6.0`)
- **Auth & Security:** `argon2 ^0.45.3` (password hashing), `jsonwebtoken ^9.0.3` (short-lived access tokens + rotating refresh cookies), `cookie-parser ^1.4.7`, `cors ^2.8.5`, `helmet ^8.1.0`, `express-rate-limit ^7.5.0`, AES-256-GCM encryption for stored BYOK/OAuth/MCP secrets, HMAC-SHA256 webhook verification, Ed25519 receipt signing (`node:crypto`)
- **Validation & Logging:** `zod ^3.24.2`, `pino ^9.6.0`, `pino-http ^10.4.0`, `dotenv ^16.4.7`

### AI Execution Engine (`ai-engine/`)
- **Framework:** Python 3.11+, FastAPI `0.115.12`, Uvicorn `0.34.0`
- **Schemas & Config:** Pydantic `2.10.6`, `pydantic-settings 2.8.1`, `python-dotenv 1.0.1`
- **HTTP & Queue:** `httpx 0.28.1`, `redis 5.2.1`
- **AI Providers:** Gemini (default free tier), Groq (OpenAI-compatible), OpenRouter (`:free` models), OpenAI (BYOK only), Anthropic (BYOK only), NVIDIA
- **Built-in Safe Tools:** `calculator` (safe math parser, no `eval`), `json_transform`, `http_request` (SSRF-safe with pre/post-DNS private IP blocking, domain allowlist, 10s timeout, 1 MB cap), `file_reader` (5 MB limit, TXT/CSV/VTT/MD/PDF/DOCX), `web_search` (free-tier Tavily/Serper via env)

### Payments, Ledger & Blockchain
- **Ledger:** Integer-only double-entry accounting (**INR in paise**, **ADA in lovelace** — never floats). Every transaction enforces `SUM(amount_minor) = 0`.
- **Razorpay (Test Mode):** Server-side order creation, HMAC-SHA256 verification, and idempotent `payment.captured` webhook crediting.
- **Cardano (`preprod`):** `ChainProvider` abstraction using **Koios** (primary) and **Demeter** (fallback). **No Blockfrost.**
- **C402 Protocol (`x402 v2`):** HTTP `402 Payment Required` challenge (`scheme: "exact"`, `network: "cardano:preprod"`), single-use nonce & `tx_hash` replay protection, **Ed25519-signed usage receipts**, public JWKS at `GET /.well-known/agentforge-receipts.json`, and `POST /api/v1/receipts/verify`.
- **Escrow Scaffold:** Aiken smart contract validator at `contracts/validators/escrow.ak` (`EscrowDatum`, `Release`, `Refund`) for preprod (see `docs/decisions/escrow.md`). Mainnet requires an independent audit.

### Infrastructure & CI/CD
- **Containers:** `docker-compose.yml` (dev: PostgreSQL 16 + Redis 7 + services), `docker-compose.prod.yml` (Caddy 2 TLS reverse proxy + API + worker + AI engine + Redis)
- **Deployment:** Vercel and Render, see [docs/DEPLOYMENT.md](DEPLOYMENT.md)
- **CI:** `.github/workflows/ci.yml` (GitHub Actions for Web, Backend, and AI Engine)
- **Load Testing:** `tests/load/k6-smoke.js`

---

## Repository Structure

```text
Crewzilo/
├── src/                        # React + Vite + TypeScript frontend
│   ├── components/landing/     # Landing page (Hero, WorkGallery, AgentPreview, Pricing, etc.)
│   ├── components/marketplace/ # Agent posters, filters and search
│   ├── components/developer/   # Shared AppShell, Sidebar (RBAC-aware), Navigation
│   ├── components/ui/          # Design system primitives (ds.tsx, MarkdownOutput.tsx, etc.)
│   ├── features/               # Domain features (agents, executions, workflows, wallet, payments, admin, auth, etc.)
│   ├── lib/                    # agentColors.ts, categoryColors.ts, theme.tsx, utils.ts
│   └── pages/                  # Route pages (Landing, Marketplace, Home, Admin, Legal, PublisherProfile)
├── backend/                    # Node.js + Express + TypeScript API & execution worker
│   ├── src/config/             # env.ts (Zod), database.ts, redis.ts, logger.ts, databaseSafety.ts
│   ├── src/db/                 # migrate.ts, seed.ts, seed-agents.ts, cleanup-test-fixtures.ts, setup-test-db.ts
│   ├── src/modules/            # auth, users, teams, workspaces, agents, ai, executions, workflows,
│   │                           # api-keys, integrations, ledger, wallet, payments, cardano, c402,
│   │                           # payouts, notifications, admin, public, platform (analytics/earnings/
│   │                           # transactions/billing/security/deployments/monitoring)
│   └── tests/                  # Integration & unit tests (isolated agentforge_test DB)
├── ai-engine/                  # Isolated Python FastAPI AI execution engine
│   ├── app/providers/          # Gemini, Groq, OpenRouter, OpenAI, Anthropic, NVIDIA adapters
│   ├── app/tools/              # calculator, json_transform, http_request, file_reader, web_search
│   └── tests/                  # pytest suite
├── contracts/validators/       # Aiken escrow validator scaffold (escrow.ak)
├── infrastructure/
│   ├── database/migrations/    # 21 ordered additive SQL migrations (0001–0021)
│   └── docker/Caddyfile        # Production reverse proxy config
├── scripts/                    # dev-all.mjs, start-hosted.mjs, check.mjs, smoke-providers.mjs, generate-receipt-keys.mjs
├── tests/                      # frontend unit tests, Playwright E2E, k6 smoke test
└── docs/                       # Specs, AUDIT.md, UPGRADE_V2_REPORT.md, DEPLOY.md, C402.md, phase reports
```

---

## Key Routes

### Frontend Routes
- **Public:** `/` · `/marketplace` · `/agents/:id` (with live guest try panel!) · `/publishers/:handle` · `/pricing` · `/docs/*` · `/about` · `/legal/*`
- **Auth:** `/auth/signin` · `/auth/signup` · `/auth/forgot-password` · `/auth/reset-password` · `/auth/verify-email`
- **Signed-in App:** `/app` · `/app/run` · `/app/run/:agentId` · `/app/runs` · `/app/wallet` (`?tab=balance|transactions|subscriptions|cardano|receipts`) · `/app/payments` (C402 Protocol Portal) · `/app/notifications` · `/app/teams` · `/app/settings`
- **Developer (hidden from `Viewer`):** `/dev` · `/dev/agents` · `/dev/agents/new` · `/dev/agents/:id` · `/dev/workflows` · `/dev/analytics` · `/dev/earnings` · `/dev/customers` · `/dev/integrations`
- **Admin (`Owner`/`Admin`):** `/admin` (Users, Moderation, Payments/Grant Credits/Reconcile, Disputes, Payouts, Providers, Audit log, Health)

### Backend REST API (`/api/v1/*`) — Zero Scaffold Routes
`GET /health` · `GET /config/public` · `GET /.well-known/agentforge-receipts.json`  
`/public` (`POST /agents/:slug/try`, `/stats`, `/pricing`) · `/auth` · `/users` · `/teams` · `/invitations` · `/workspaces` · `/agents` · `/marketplace` · `/executions` · `/ai` · `/workflows` · `/api-keys` · `/integrations` · `/wallet` · `/payments` (Razorpay) · `/cardano` · `/c402` · `/receipts` · `/payouts` · `/notifications` · `/analytics` · `/earnings` · `/transactions` · `/billing` · `/security` · `/deployments` · `/monitoring` · `/admin`

---

## Quick Start (Local Development)

### 1. Start Databases (Docker Desktop required)
```bash
docker compose up -d postgres redis
```

### 2. Migrate & Seed Backend
```bash
cd backend
npm install
npm run migrate          # Applies migrations 0001–0021
npm run seed:agents      # Idempotently seeds the 22 Crewzilo Labs agents
npm run cleanup:fixtures # Optional: removes stale test fixture agents from dev DB
```

### 3. Run All 4 Services
Everything in one terminal: `npm run restart` (or double-click `start.bat`). It stops this
project's old copies first, so new code, agents and keys are used.

Or run each in its own terminal from the repo root:
```bash
# Terminal 1 — AI Engine (:8000)
cd ai-engine && .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# Terminal 2 — Backend API (:4000)
npm --prefix backend run dev

# Terminal 3 — Execution Worker
npm --prefix backend run worker

# Terminal 4 — Frontend (:5173)
npm run dev
```

### 4. Useful Scripts
```bash
npm run check            # Runs web lint, typecheck, unit tests + API typecheck/tests + engine pytest
npm run build            # Type-checks and builds production frontend into dist/
npm run smoke:providers  # Tests configured free-tier AI provider keys in ai-engine/.env
npm run keys:generate    # Generates a fresh Ed25519 key pair for RECEIPT_SIGNING_KEY
```

---

## Environment Variables (Summary)

Never commit `.env` files or secrets. All backend keys live in `backend/.env` and AI keys live in `ai-engine/.env`:

- **Core:** `DATABASE_URL`, `REDIS_URL`, `JWT_ACCESS_SECRET`, `ENGINE_INTERNAL_TOKEN`, `AI_CREDENTIAL_ENCRYPTION_KEY`, `CORS_ORIGIN`
- **AI Providers (free tiers):** `GEMINI_API_KEY`, `GROQ_API_KEY` (optional), `OPENROUTER_API_KEY` (optional)
- **Tools (optional free tier):** `TAVILY_API_KEY` or `SERPER_API_KEY` (for `LeadScout` / `PostCraft` web search)
- **Payments & Billing:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `PLATFORM_FEE_BPS`, `TESTNET_ADA_INR_RATE`
- **Cardano Preprod & Receipts:** `CARDANO_NETWORK=preprod`, `KOIOS_BASE_URL`, `KOIOS_API_TOKEN`, `DEMETER_API_URL`, `DEMETER_API_KEY`, `PLATFORM_CARDANO_ADDRESS`, `CARDANO_MIN_CONFIRMATIONS`, `RECEIPT_SIGNING_KEY`
- **Email (optional):** `RESEND_API_KEY`, `EMAIL_FROM`

> With `CARDANO_ALLOW_SIMULATION=true` (or when `KOIOS_API_TOKEN` / `PLATFORM_CARDANO_ADDRESS` are not configured), `/api/v1/health` and the C402 Protocol Portal honestly report **`SIMULATION MODE`**.

---

## Production Deployment (Vercel + Render)

1. **Render Blueprint (`render.yaml`):** Connect GitHub repository `abinash-reddy/Crewzilo` (`main`) in Render → **New → Blueprint**. Enter `GEMINI_API_KEY` and `GROQ_API_KEY` when prompted. Render creates `crewzilo-db` (PostgreSQL), `crewzilo-redis` (Valkey), and `crewzilo-api` (Docker).
2. **Vercel (`vercel.json`):** Deploy with `vercel deploy --prod` or connect the GitHub repo. `vercel.json` builds with `VITE_API_BASE_URL=/api/v1` and proxies `/api/*` and `/.well-known/*` to `https://crewzilo-api.onrender.com`.
3. **If hostnames change:** Update the rewrite destinations in `vercel.json` and `CORS_ORIGIN` on Render.
4. **Full guide:** See [docs/DEPLOYMENT.md](DEPLOYMENT.md).
