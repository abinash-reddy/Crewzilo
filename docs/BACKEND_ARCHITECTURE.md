# AgentForge Backend Architecture (Step 1: Setup)

## 1. Overview

AgentForge uses a multi-service monorepo architecture that keeps the existing 24-page React + TypeScript frontend intact at the repository root while introducing a TypeScript Node.js/Express API server (`backend/`), an isolated Python FastAPI AI execution service (`ai-engine/`), and containerized development infrastructure (`infrastructure/`, `docker-compose.yml`).

## 2. Service Communication Diagram

```mermaid
flowchart LR
  FE["Frontend (React + Vite :5173)"] -->|REST /api/v1| API["Node.js + Express API (:4000)"]
  API -->|SQL via pg Pool| PG["PostgreSQL 16 (:5432)"]
  API -->|Cache & Queues via ioredis| RD["Redis 7 (:6379)"]
  API -->|HTTP Internal Client| AI["Python FastAPI AI Engine (:8000)"]
  AI -->|Job State / PubSub| RD
  API -.->|Planned C402 / Preview Testnet| ADA["Cardano Integration Scaffold"]
```

## 3. Project Structure Explanation

- **Root (`src/`, `package.json`, `vite.config.ts`)**: Existing 24-page AgentForge React + TypeScript + Vite frontend, preserved without breaking changes.
- **`backend/`**: Node.js + Express + TypeScript (strict mode) REST API server following **Controller → Service → Repository** separation:
  - `src/config/`: Zod-validated environment (`env.ts`), structured Pino logger (`logger.ts`), PostgreSQL pool (`database.ts`), and Redis client (`redis.ts`).
  - `src/middleware/`: Security (`helmet`, `cors`), rate limiting (`rateLimiter.ts`), Zod request validation (`validate.ts`), centralized error handling (`errorHandler.ts`), and auth/RBAC middleware scaffolds (`auth.middleware.ts`).
  - `src/modules/`: Domain module scaffolds for all 20 `/api/v1/*` routes plus the Cardano integration service scaffold (`cardano/cardano.service.ts`).
  - `src/repositories/` & `src/services/`: Base repository/service classes and the HTTP client (`aiEngineClient.service.ts`) for the isolated AI engine.
  - `src/db/migrate.ts`: PostgreSQL migration runner reading SQL files from `infrastructure/database/migrations/`.
- **`ai-engine/`**: Isolated Python 3.11 + FastAPI service (`app/agents`, `app/workflows`, `app/execution`, `app/tools`, `app/services`, `app/api`, `app/main.py`) so LLM/agent execution never blocks the main Node.js API event loop.
- **`infrastructure/`**: Dockerfiles (`docker/`), SQL migrations (`database/migrations/`), and Redis configuration (`redis/redis.conf`).

## 4. API Module Overview (`/api/v1`)

| Route Prefix | Module | Purpose (Architecture Scaffold) |
| --- | --- | --- |
| `/api/v1/health` | Core | API, PostgreSQL, Redis, AI Engine, and Cardano scaffold status |
| `/api/v1/auth` | Auth | Authentication & session endpoints |
| `/api/v1/users` | Users | User profiles & account management |
| `/api/v1/teams` | Teams | Team members, invitations, roles |
| `/api/v1/workspaces` | Workspaces | Collaborative workspaces & shared resources |
| `/api/v1/agents` | AI Agents | **Implemented (Step 5):** agent CRUD, archive, duplicate, tools, publishing, versions, reviews, favourites. See [API_AGENTS_MARKETPLACE.md](API_AGENTS_MARKETPLACE.md) |
| `/api/v1/marketplace` | Marketplace | **Implemented (Step 5):** public listing, categories with counts, agent detail, reviews (optional auth) |
| ~~`/api/v1/agent-versions`~~ | Agent Versions | Superseded by `/api/v1/agents/:agentId/versions`; not mounted (404) |
| `/api/v1/executions` | Executions | **Implemented (Step 6):** start (queued), history, summary, capabilities, cancel, logs, steps, metrics, artifacts. See [API_EXECUTIONS.md](API_EXECUTIONS.md) and [EXECUTION_ENGINE.md](EXECUTION_ENGINE.md) |
| `/api/v1/workflows` | Workflows | Multi-agent workflow definitions |
| `/api/v1/analytics` | Analytics | Usage & performance metrics |
| `/api/v1/earnings` | Earnings | Developer revenue summaries |
| `/api/v1/wallet` | Wallets | Cardano wallet & payout requests |
| `/api/v1/transactions` | Transactions | Ledger & settlement history |
| `/api/v1/payments` | C402 Payments | Usage-based C402 payment records |
| `/api/v1/api-keys` | API Keys | Developer API key metadata |
| `/api/v1/integrations` | Integrations | External app integration status |
| `/api/v1/notifications` | Notifications | Alerts & activity feed |
| `/api/v1/security` | Security | Audit logs, policies, kill switch |
| `/api/v1/deployments` | Deployments | Environment & CI/CD releases |
| `/api/v1/monitoring` | Monitoring | Live execution logs & health |
| `/api/v1/billing` | Billing | Subscription plans & invoices |

## 5. Environment Variables

### Backend (`backend/.env.example`)
- `NODE_ENV`: `development` | `test` | `production`
- `PORT`: API server port (default `4000`)
- `CORS_ORIGIN`: Allowed frontend origin(s) (default `http://localhost:5173`)
- `LOG_LEVEL`: Pino log level (default `info`)
- `DATABASE_URL`: PostgreSQL connection string
- `REDIS_URL`: Redis connection string
- `AI_ENGINE_URL`: Internal URL for Python FastAPI service (`http://localhost:8000`)
- `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX`: Express rate limiter settings
- `JWT_ISSUER`: Token issuer identifier (placeholder)

### AI Engine (`ai-engine/.env.example`)
- `APP_ENV`: Runtime environment (default `development`)
- `PORT`: FastAPI port (default `8000`)
- `LOG_LEVEL`: Uvicorn log level
- `REDIS_URL`: Redis connection string
- `BACKEND_API_URL`: Callback URL for the Node.js API

## 6. Local Development Instructions

1. **Frontend** (root): `npm install && npm run dev` (http://localhost:5173)
2. **Backend** (`backend/`): `cp .env.example .env && npm install && npm run dev` (http://localhost:4000)
3. **AI Engine** (`ai-engine/`): `python -m venv .venv && pip install -r requirements.txt && uvicorn app.main:app --reload --port 8000` (http://localhost:8000)
4. **Full Stack via Docker**: `docker compose up --build`

## 7. Agent Management & Marketplace Module (Step 5)

`backend/src/modules/agents/` is a single module with clear layers:

| File | Responsibility |
| --- | --- |
| `agents.routes.ts` | `agentsRouter` (auth + active account) and `marketplaceRouter` (optional auth); `myFavoritesHandler` is mounted at `GET /users/me/favorites` |
| `agents.validator.ts` | Zod schemas for params, bodies and queries (idempotent, because controllers re-parse `req.query`) |
| `agents.controller.ts` | HTTP mapping; `handle()` forwards async errors to `next` (Express 4) |
| `agents.access.ts` | Per-agent permission computation: personal vs team agents, effective workspace role, `agents:*` permissions. Agents the caller cannot see → 404, missing right → 403 |
| `agents.service.ts` | Agent lifecycle and publishing (transaction + `SELECT … FOR UPDATE`) |
| `versions.service.ts` | Version numbering, immutability, publish, rollback-as-new-version |
| `engagement.service.ts` | Reviews (real aggregation), favourites, marketplace listing and detail |
| `agents.repository.ts` | All SQL; workspace-access CTE; stable ordering with an `id` tie-breaker |
| `agents.dto.ts` | Management vs public response shapes; config only for editors |
| `agents.sanitize.ts` | Secret detection on input, redaction on output |

The module reuses the 0004 agent tables. Migration 0013 adds version authorship and lineage columns, categories and indexes. Team authority uses `workspacesService.effectiveRoleIn` and `authRepository.getRolePermissionMap`, the same rules as Step 4. Execution, deployment and C402 payments remain out of scope: publishing only lists an agent.

## 8. Execution Runtime (Step 6)

`backend/src/modules/executions/` plus the separate worker process `backend/src/worker.ts` (`npm run worker`):

- `executions.validator.ts` / `executions.service.ts` — creation rules (version resolution, workspace `executions:run`, limits that can only be lowered, idempotency, per-user/per-team concurrency quotas under advisory locks), access (starter or workspace Owner/Admin), cancel.
- `executions.repository.ts` — every lifecycle transition is a guarded `UPDATE … WHERE status IN (…)`; claim and finish are atomic so duplicate deliveries are harmless.
- `executions.queue.ts` — Redis list of execution IDs plus cancel pub/sub; PostgreSQL stays the source of truth.
- `engine.client.ts` — HTTP + `X-Engine-Token` to the Python engine, NDJSON event stream.
- `executions.processor.ts` — claim → run → persist steps/logs/metrics/artifacts → finish; lease heartbeat; bounded pre-engine retries; `reapOnce` recovery and retention.
- `artifacts.storage.ts` — storage abstraction with a local development adapter only.

The Python engine (`ai-engine/app/execution`, `app/tools`, `app/providers`) runs only the constrained `agent_chat` adapter. Details, sandbox boundaries and production gaps: [EXECUTION_ENGINE.md](EXECUTION_ENGINE.md).

