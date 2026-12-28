# Crewzilo — guide for Claude Code

AI agent platform for small businesses, students and startups. The product name is Crewzilo (`src/config/brand.ts`); identifiers such as the database, cookies and `X-AgentForge-Signature` keep the old name.
Monorepo: React frontend at the root, Express API + worker in `backend/`, FastAPI execution engine in `ai-engine/`.

## Architecture

| Part | Path | Stack |
|---|---|---|
| Frontend | `src/` (features in `src/features/<name>/`, public pages in `src/pages/`) | React 19, Vite 8, TS, Tailwind 4, zustand, react-router 7 |
| API | `backend/src/` (`modules/<name>/` = routes, controller/service, repository, validator, dto) | Express 4, TS ESM, pg, zod, pino |
| Worker | `backend/src/worker.ts` | Redis queue, DB lease/heartbeat, reaper |
| Engine | `ai-engine/app/` | FastAPI; internal only, shared-token auth; `agent_chat` only; tools: calculator, date_time, text_stats, unit_convert, split_bill, stock_plan, invoice_check, read_web_page, http_request, web_search (needs a key); adapters for OpenAI, Anthropic, Gemini, NVIDIA |
| Data | `infrastructure/database/migrations/NNNN_*.sql` (applied in order; tracked in `schema_migrations`) | PostgreSQL, Redis |

- PostgreSQL is the source of truth. Redis carries execution IDs and cancel signals only.
- The frontend calls the API directly at `VITE_API_BASE_URL` (default `http://localhost:4000/api/v1`). CORS allows `http://localhost:5173`, so use `localhost`, not `127.0.0.1`.
- Live API pages: auth, users, teams, workspaces, agents, marketplace, executions (Playground, Monitoring), AI providers (API & Integrations → AI Providers), wallet and credits, agent teams (`/dev/workflows`), ready-made agents and teams (`/app/library`).
- Pages: `/` is the 3D start page (`src/features/start/`, the only user of three.js, added because the owner asked for 3D; load it lazily), `/home` is the landing page, `/app/advisor` suggests agents for a described business (`docs/BUSINESS_ADVISOR.md`).
- Paid runs: a priced agent answers 402 until the run carries a payment (credits hold or C402 receipt); settlement happens when the run ends. Agent teams run each agent step as a real execution. See `docs/PAID_RUNS_AND_AGENT_TEAMS.md`.
- Agent tools and settings: the studio offers only tools the engine registers; voice, answer format and reference notes are added to the system prompt by the engine. Ready-made agents and teams are copied into the caller's own account. See `docs/AGENT_TOOLS_AND_READY_MADE.md`.
- AI providers (Step 7): backend `modules/ai/` (registry, ModelRouter, AES-256-GCM user credentials, catalog). Server keys live only in `ai-engine/.env`; user keys only encrypted in the DB. Unknown usage/cost stays null. Fallback only on missing/rejected/out-of-credit keys, always visible. See `docs/AI_PROVIDER_*.md`, `docs/AI_STREAMING.md`, `docs/AI_USAGE_METERING.md`.
- Online: website on Vercel (`vercel.json`), API + worker + engine in one Render container (`Dockerfile`, `render.yaml`, `scripts/start-hosted.mjs`). See `docs/DEPLOYMENT.md`.
- Smooth pages: animate only `transform` and `opacity`; never animate font weight or run endless effects on large text; end CSS entrances with `backwards`, not `both`; no scroll-linked React state.
- Many other pages still show labelled demo data. See `docs/ROADMAP_PLATFORM_UPGRADE.md`.

## Commands

```bash
docker compose up -d postgres redis          # required by backend tests, E2E and dev
npm run dev:all                              # databases, API, worker, engine and frontend together
npm run restart                              # the same, after stopping this project's old copies (start.bat)
npm run dev                                  # frontend  http://localhost:5173
cd backend && npm run dev                    # API       http://localhost:4000
cd backend && npm run worker                 # execution worker (needs ENGINE_INTERNAL_TOKEN)
cd ai-engine && .venv/Scripts/python -m uvicorn app.main:app --port 8000

# verification (run all before reporting work as done)
npm run build && npm test && npx oxlint      # frontend: typecheck+build, unit tests, lint
npm run typecheck:e2e && npm run test:e2e    # browser tests (isolated stack, Chrome)
cd backend && npm run typecheck && npm run build && npm test
cd ai-engine && .venv/Scripts/python -m pytest -q
cd ai-engine && .venv/Scripts/python -m scripts.smoke_providers  # opt-in, REAL provider calls (spends tokens)
cd backend && npm run db:audit               # read-only classification of DB records
cd backend && npm run queue:status           # read-only execution queue health (exit 0/1/2)
```

Lint baseline: 0 errors, 9 existing warnings. Do not add warnings, and do not disable rules to hide them.

## Hard rules

- **Never commit, push or deploy** without the owner's explicit approval.
- **Never delete, truncate or destructively migrate development or production data** without explicit approval. Back up first (`pg_dump -Fc` into `var/backups/`, which is git-ignored), verify the backup by restoring it, and show the impact first.
- **Tests only touch `agentforge_test` and Redis db 15.** `backend/src/config/databaseSafety.ts` enforces this. Never weaken that guard or point tests at another database. Details: `docs/TESTING.md`.
- **Never invent data:** no fabricated prices, costs, ratings, reviews, integrations, revenue, savings, ROI or statistics. Show an explicit "unavailable / not configured" state instead. Label demo data as demo.
- **Never claim verification you did not perform.** "Visually verified" requires a real browser run. Provider integrations count as verified only after a real call.
- **Secrets:** never log or return tokens, cookies, API keys or credentials. Never put secrets in frontend code or localStorage. Never put the owner's personal details in requests to outside services.
- **Security:** authorization is enforced in the API, never only in the UI. Return 404 for resources the caller may not see. Agents may only use tools they were granted. The engine never runs arbitrary user code.
- Brand values come from `src/config/brand.ts`. Do not rename packages, database identifiers, cookies, queue keys or domains for branding.
- Preserve existing features and architecture. Reuse existing modules and components, and add no new frameworks or databases without a documented reason.

## Conventions

- Backend module layout: `*.routes.ts` → `*.controller.ts` → `*.service.ts` → `*.repository.ts`, with zod schemas in `*.validator.ts` and response shaping in `*.dto.ts`. Use `sendSuccess`/`sendPaginated` from `utils/apiResponse.ts`.
- New tables and columns go in a new numbered migration, never by editing an applied one, and must be idempotent (`IF NOT EXISTS`).
- Backend tests: `backend/tests/*.test.ts` (node:test + tsx, real Postgres/Redis). Create your own users with `example.invalid` emails and a random run tag; never rely on or modify shared rows.
- Frontend unit tests: `tests/frontend/*.test.mjs`. Browser tests: `tests/e2e/*.spec.ts`, importing `test` from `./fixtures` (fails on console errors and failed API calls; `signIn()` gives a fresh session).
- UI must handle loading, error, empty and success states, and work at 375, 768 and 1440 px widths.

## Docs

`docs/ROADMAP_PLATFORM_UPGRADE.md` (approved roadmap; current phase: 0.5) · `docs/AI_PROVIDER_ARCHITECTURE.md` · `docs/TESTING.md` · `docs/DEV_DATA_AUDIT.md` · `docs/BACKEND_ARCHITECTURE.md` · `docs/EXECUTION_ENGINE.md` · `docs/PAID_RUNS_AND_AGENT_TEAMS.md` · `docs/AGENT_TOOLS_AND_READY_MADE.md` · `docs/BUSINESS_ADVISOR.md` · `docs/DEPLOYMENT.md` · `docs/API_*.md`
