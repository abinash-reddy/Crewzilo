# AgentForge — Phase 0 Audit (`docs/AUDIT.md`)

**Date:** 2026-12-20  
**Scope:** Read-only audit covering `AUD-1` through `AUD-9` from *AgentForge — Upgrade Spec v2*. Zero application code changes were made in Phase 0.

> **Note on reference images:** `docs/reference/` does not exist in the workspace yet. Please place `mission-control.png` and `current/01-c402-protocol.png`…`09-landing-marketplace.png` there if you want visual side-by-side comparison during Phases 1–8.

---

## AUD-1 — Page File Map (Frontend, API Clients, Backend Routes, DB Tables)

| Route | Frontend Entry | API Client(s) | Backend Route(s) | DB Table(s) |
|---|---|---|---|---|
| `/` (Landing) | `src/pages/LandingPage.tsx`, `src/components/landing/*`, `src/components/marketplace/LiveAgentProof.tsx` | `marketplaceApi` (via `/marketplace`) | `GET /api/v1/public/stats`, `GET /api/v1/public/pricing`, `GET /api/v1/marketplace` | `agents`, `agent_versions`, `agent_categories` |
| `/marketplace` | `src/pages/marketplace/MarketplacePage.tsx`, `src/components/marketplace/*` | `src/features/agents/api/agentsApi.ts` | `GET /api/v1/marketplace`, `GET /api/v1/marketplace/:slug` | `agents`, `agent_versions`, `agent_categories`, `agent_favorites` |
| `/app/run` | `src/features/playground/AgentPlaygroundPage.tsx`, `src/features/executions/components/LivePlaygroundPanel.tsx` | `src/features/executions/api/executionsApi.ts`, `src/features/ai/api/aiApi.ts` | `POST /api/v1/executions`, `GET /api/v1/executions/:id`, `GET /api/v1/executions/:id/stream`, `POST /api/v1/executions/:id/cancel` | `executions`, `execution_steps`, `execution_logs`, `execution_metrics`, `execution_model_calls` |
| `/app/wallet` | `src/features/wallet/WalletPage.tsx`, `src/features/wallet/components/*`, `src/features/wallet/data/mockWalletData.ts` | `src/features/wallet/api/walletApi.ts` | `GET /api/v1/wallet/balance`, `GET /api/v1/wallet/transactions`, `GET /api/v1/wallet/subscriptions`, `POST /api/v1/payments/razorpay/orders`, `GET /api/v1/cardano/status`, `GET /api/v1/cardano/wallets`, `POST /api/v1/cardano/wallets/challenge`, `POST /api/v1/cardano/deposits/intent`, `POST /api/v1/receipts/verify` | `ledger_accounts`, `ledger_transactions`, `ledger_entries`, `holds`, `price_quotes`, `subscriptions`, `entitlements`, `razorpay_orders`, `razorpay_events`, `wallet_challenges`, `wallet_links`, `payment_intents` |
| `/app/payments` (C402) | `src/features/payments/C402ProtocolPortalPage.tsx` | Raw `fetch` (buggy! see `AUD-3`), `authorizedRequest`, `walletApi` | `POST /api/v1/c402/challenge`, `POST /api/v1/c402/settle`, `POST /api/v1/receipts/verify`, `GET /.well-known/agentforge-receipts.json`, `GET /api/v1/transactions` | `c402_nonces`, `usage_receipts`, `ledger_accounts`, `ledger_transactions`, `ledger_entries` |
| `/dev/agents/new` | `src/features/agent-builder/AgentBuilderPage.tsx`, `src/features/agent-builder/steps/*` | `agentsApi`, `aiApi` | `POST /api/v1/agents`, `PATCH /api/v1/agents/:id`, `POST /api/v1/agents/:id/versions`, `POST /api/v1/agents/:id/publish` | `agents`, `agent_versions`, `agent_tools`, `provider_models`, `ai_provider_credentials` |
| `/dev/workflows` | `src/features/workflows/WorkflowStudioPage.tsx`, `src/features/workflows/components/*` | `src/features/workflows/api/workflowsApi.ts` | `GET/POST /api/v1/workflows`, `GET/PATCH/DELETE /api/v1/workflows/:id`, `POST /api/v1/workflows/:id/publish`, `POST /api/v1/workflows/:id/run`, `POST /api/v1/workflows/:id/webhook` | `workflows`, `workflow_versions`, `workflow_nodes`, `workflow_edges`, `workflow_executions`, `workflow_execution_steps` |
| `/admin` | `src/pages/AdminPage.tsx` | `aiApi`, `walletApi`, raw `fetch` to `/health` | `GET /api/v1/admin/*` (`providers`, `grant-credits`, `reconcile`, `users`, `moderation`, `disputes`, `payouts`, `audit`), `GET /api/v1/health` | `users`, `agents`, `provider_models`, `disputes`, `payouts`, `audit_logs`, `ledger_accounts`, `ledger_entries` |

---

## AUD-2 — Root Cause of Runs Sitting at `"Queued · Waiting for a worker…"` Forever

- **Root cause:** `package.json` at the repo root has `"dev": "vite"` only — it does **not** start the Express API (`npm --prefix backend run dev`), the FastAPI AI engine (`ai-engine/.venv/Scripts/python.exe -m uvicorn app.main:app`), or the execution worker (`npm --prefix backend run worker`).
- **Secondary causes:**
  1. The worker (`backend/src/worker.ts`) is a separate Node process consuming Redis queue `af:exec:queue`. If Docker (PostgreSQL `5432`, Redis `6379`) or `npm --prefix backend run worker` isn't running, submitted runs remain in `queued` indefinitely.
  2. `GET /api/v1/health` currently checks `executionQueue` status (`up`/`down`) rather than a live **worker heartbeat** (`worker: "online" | "offline"`), and the frontend shows no 10-second `"No worker is online"` warning.
- **Fix planned (Phase 3 / `RUN-1`, `RUN-2`):** Add a single `npm run dev` orchestrator (starting API, worker, and web together or in-process dev worker), add Redis/DB worker heartbeat in `/api/v1/health`, and surface the 10-second offline message + timeout/cancel controls.

---

## AUD-3 — Root Cause of `"Authentication required"` on `/app/payments`

- **Root cause:** In `src/features/payments/C402ProtocolPortalPage.tsx` (line 104):
  ```ts
  const token = sessionStorage.getItem('af_access_token')
  ```
  `af_access_token` **never exists** in `sessionStorage` because `src/features/auth/store/useAuthStore.ts` (line 29) explicitly keeps `accessToken` **strictly in memory**:
  ```ts
  // Access token is kept strictly in memory (never in localStorage)
  accessToken: null,
  ```
- **Exact HTTP status:** `POST /api/v1/c402/challenge` is sent with **no `Authorization` header**, so Express returns **`401 Unauthorized` (`Authentication required`)** regardless of user role.
- **Role check:** `c402Router` uses `requireAuth, requireActiveAccount` (no role gate — any signed-in user can create a challenge and settle their own run).
- **Fix planned (Phase 7 / `C402-1`):** Replace the raw `fetch` with `authorizedRequest` (which attaches `useAuthStore.getState().accessToken` and handles refresh cookies) and show clear `401` (`Session expired → Sign in again`) vs `403` (`Your role can't do this`) messages.

---

## AUD-4 — Why the Public Marketplace Shows Test Fixtures (`41b75b`, `Exec …`)

- **Culprit test suite:** `backend/tests/executions.test.ts`
  - Line 18: `const RUN = crypto.randomBytes(3).toString('hex')` (produces 6-hex suffixes like `41b75b`).
  - Line 269: `fullName: \`Exec ${label}\``.
  - Lines 393, 462, etc.: creates published agents named `Published ${RUN}`, `Quota ${RUN}`, `Prov ${RUN}`, `Secret ${RUN}`, `Run ${RUN}`, `Idem ${RUN}`.
- **Current test isolation:** `backend/tests/setup.ts` already redirects tests to `resolveTestDatabaseUrl()` (`agentforge_test`) and `resolveTestRedisUrl()`. So the `41b75b` rows are stale leftovers written into the dev DB during an earlier run before test DB isolation was enforced.
- **Missing safeguard:** There is no `is_test` column/filter on `agents` yet, and no cleanup script has purged those stale `Exec …` / `41b75b` rows from the dev database.
- **Fix planned (Phase 2 / `AG-3`):** Add cleanup script to purge test fixtures from dev DB, add `is_test` flag, and filter `status = 'published' AND visibility = 'public' AND is_test = FALSE` on the marketplace query.

---

## AUD-5 — Mock / Demo / Simulated / Illustrative Inventory (`src/`)

| Pattern | Line Count | Key Exact Hits |
|---|---|---|
| `[Demo Response]` | **1** | `src/features/playground/data/playgroundMockData.ts` |
| `Generated successfully` | **1** | `src/features/agent-builder/store/useAgentBuilderStore.ts` (also referenced in `AgentTestingPanel.tsx`) |
| `Simulated` / `simulated` | **130** | Wallet mock cards, playground, workflow simulation, monitoring |
| `illustrative` | **51** | Pricing, wallet, revenue, analytics mock notes |
| `Demo` / `demo` | **760** | Legacy mock stores & data files across `src/features/*` |
| `mock` | **27** | `mockAgents.ts`, `mockWalletData.ts`, `mockNotificationsData.ts`, etc. |

---

## AUD-6 — Hard-Coded Blue / Indigo / Cobalt Count (`src/`)

| Category | Matches | Top Files |
|---|---|---|
| Tailwind `blue-*` / `indigo-*` | **6** | `categoryColors.ts` (3), `TechnologyStack.tsx` (2), `mockAPIData.ts` (1) |
| Spec hex/rgb (`#2563eb`, `#1d4ed8`, `#3b82f6`, `#4f46e5`, `#4338ca`, `#1e40af`, `#3730a3`, `rgb(37, 99, 235)`) | **3** | `categoryColors.ts` |
| **Cobalt brand hexes** (`#3043e6`, `#1f2db0`, `#5b72ff`, `#2535c4`, `#1a2590`, `#111858`) | **1,472** | App-wide buttons, links, borders, icons, charts, landing SVGs |

All **6 + 3 + 1,472** hard-coded blue/indigo/cobalt values will be replaced in **Phase 1** with the warm paper (`#F7F5F0`) + burnt orange (`#C2410C`) design system tokens (keeping only the 6 distinct agent accent colors inside `agentColors.ts`).

---

## AUD-7 — Cardano Network Mismatch

| Location | Current Value |
|---|---|
| `backend/src/config/env.ts` (`CARDANO_NETWORK`) | `'preprod'` (default) |
| `src/features/payments/C402ProtocolPortalPage.tsx` (lines 38, 178) | `cardano:preprod` |
| `src/features/wallet/components/CardanoBanner.tsx` (line 26) | `Preview Testnet (demo)` |
| `src/features/wallet/components/CardanoWalletCard.tsx` (line 106) | `Simulated balance · Cardano Preview Testnet` |
| `src/features/wallet/components/ReceiveAdaModal.tsx` (line 83) | `Cardano Preview Testnet` |
| `src/features/notifications/data/mockNotificationsData.ts` (line 223) | `Cardano Preview Testnet (Planned)` |

**Fix planned (Phase 6 / `WAL-1`, Phase 7 / `C402-12`):** Expose `CARDANO_NETWORK` from `GET /api/v1/config/public` and render a single consistent badge (`Cardano Preprod testnet · test money only`) everywhere.

---

## AUD-8 — Wallet vs C402 Ledger Data Mismatch

- **Wallet page (`/app/wallet`)** displays legacy mock data from `src/features/wallet/data/mockWalletData.ts`:
  - `DEMO_BASE_TOTAL_EARNINGS_ADA = 520` (with payouts reducing net displayed simulated balance to ~`420 ADA`).
  - Hard-coded chart labels dated `Mar 1`, `Mar 13`, `Mar 17`, `Mar 29`.
- **C402 Protocol page (`/app/payments`)** calls the real `GET /api/v1/transactions` endpoint against the PostgreSQL double-entry ledger, which has **no rows yet**, so it shows `"No ledger transactions recorded for your account yet."`
- **Fix planned (Phase 6 / `WAL-2`):** Remove `mockWalletData.ts` hard-coded figures from `WalletPage` and drive every KPI, transaction row, and chart from the real ledger API, showing an honest `EmptyState` when empty.

---

## AUD-9 — RBAC Sidebar Visibility Bug

In `src/components/developer/appNav.ts` (line 98):
```ts
const isDeveloper = isAdmin || normalized === 'developer' || normalized === 'viewer' || normalized === ''
```
| Role | Sees `App` menu | Sees `Developer` menu today | Sees `Admin` menu today |
|---|---|---|---|
| `Owner` / `Admin` / `platform_admin` | Yes | Yes | Yes |
| `Developer` | Yes | Yes | No |
| `Viewer` | Yes | **Yes (BUG — sees Agent studio, Workflow studio, Earnings & payouts, Customers)** | No |
| `Member` | Yes | No | No |

**Fix planned (Phase 9 / `RBAC-1`, `RBAC-2`):** Restrict `Viewer` to read-only `App` items (hiding `Agent studio`, `Workflow studio`, `Earnings & payouts`, `Customers`) and seed `Owner`, `Developer`, and `Viewer` dev accounts using passwords from `backend/.env`.
