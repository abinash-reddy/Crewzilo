# AgentForge — Phase 0 Audit & Truth Check (`docs/STATUS.md`)

**Audit Date**: 2026-12-20  
**Spec Reference**: `docs/AGENTFORGE_SPEC.md` (Sections 0, 3, 19, 20, 21)

---

## 1. Test Suite Baseline (Exact Commands & Counts)

| App | Command | Result | Notes |
| --- | --- | --- | --- |
| **Web (Lint)** | `npm run lint` (`oxlint`) | **PASS** (0 errors, 22 warnings) | 604 files checked |
| **Web (Typecheck)** | `npx tsc --noEmit` | **PASS** (0 errors) | — |
| **Web (Unit Tests - parallel)** | `node --test "tests/frontend/*.test.mjs"` | **FAIL** (46 pass, 10 fail) | `stores.test.mjs` hit Windows `EPERM` race on `node_modules/.vite/deps/_metadata.json` |
| **Web (Unit Tests - sequential)** | `node --test --test-concurrency=1 "tests/frontend/*.test.mjs"` | **PASS** (55 pass, 0 fail) | Fixed in root `package.json` |
| **API (Typecheck)** | `npm --prefix backend run typecheck` | **PASS** (0 errors) | — |
| **API (Tests)** | `npm --prefix backend test` | **FAIL** (66 pass, 1 fail) | `executions.test.ts:441` (`routing.fallback` expected `null`, got `{ provider: 'gemini', model: 'gemini-2.5-flash' }`) |
| **Engine (Tests)** | `ai-engine\.venv\Scripts\python.exe -m pytest -v` | **PASS** (61 pass, 0 fail, 1 warning) | — |

---

## 2. Current Frontend Pages Status (24+ Routes in `src/App.tsx`)

| # | Route | Main Component(s) | API Calls | Data Status |
| --- | --- | --- | --- | --- |
| 1 | `/` | `LandingPage` | None | **HARDCODED** (static stats, testimonials, demo agents) |
| 2 | `/marketplace` | `MarketplacePage` | `GET /api/v1/marketplace/agents` (with mock fallback) | **MOCK** / partial **REAL** |
| 3 | `/agents/:id` | `AgentDetailsPage`, `LiveAgentDetails` | `GET /api/v1/marketplace/agents/:id` | **REAL** + **MOCK** fallback |
| 4 | `/developers`, `/app/developer` | `DevelopersPage`, `OverviewPage` | None / partial | **HARDCODED** / **MOCK** |
| 5 | `/app/developer/agents` | `MyAgentsPage` | `/api/v1/agents` + `useMyAgentsStore` demo toggle | **REAL** + **MOCK** |
| 6 | `/app/developer/create` | `AgentBuilderPage` | `POST/PATCH /api/v1/agents`, `/versions`, `/publish` | **REAL** + **MOCK** |
| 7 | `/app/developer/playground` | `AgentPlaygroundPage` | `/api/v1/executions`, `/api/v1/ai/*` + mock fallback | **REAL** + **MOCK** |
| 8 | `/app/developer/workflows` | `WorkflowStudioPage` | None (`useWorkflowStore` localStorage) | **MOCK** |
| 9 | `/app/developer/earnings` | `RevenueDashboardPage` | None | **MOCK** / **HARDCODED** |
| 10 | `/app/developer/analytics` | `AnalyticsPage` | None | **MOCK** / **HARDCODED** |
| 11 | `/app/developer/wallet` | `WalletPage` | None (`useWalletStore` localStorage) | **MOCK** |
| 12 | `/app/developer/integrations`, `/api` | `IntegrationsPage` | None (`useIntegrationsStore` localStorage) | **MOCK** |
| 13 | `/app/developer/resources/*` | `ResourcesPage` | None | **HARDCODED** |
| 14 | `/app/developer/versions` | `VersionManagementPage`, `LiveVersionManager` | `/api/v1/agents/:id/versions` + mock fallback | **REAL** + **MOCK** |
| 15 | `/app/developer/security` | `SecurityPage` | None (`useSecurityStore` localStorage) | **MOCK** |
| 16 | `/app/developer/transactions` | `TransactionsPage` | None (`useTransactionsStore` localStorage) | **MOCK** |
| 17 | `/app/developer/payment-gateway` | `PaymentGatewayPage` | None (`usePaymentGatewayStore` localStorage) | **MOCK** |
| 18 | `/app/developer/monetization` | `MonetizationPage` | None | **MOCK** |
| 19 | `/app/developer/deployments` | `DeploymentsPage` | None | **MOCK** |
| 20 | `/app/developer/monitoring` | `ExecutionMonitoringPage` | `/api/v1/executions` + mock fallback | **REAL** + **MOCK** |
| 21 | `/app/developer/users` | `UserManagementPage` | `GET /api/v1/users` (falls back to mock on 403) | **REAL** + **MOCK** |
| 22 | `/app/developer/notifications` | `NotificationsPage` | None (`useNotificationsStore` localStorage) | **MOCK** |
| 23 | `/app/developer/team` | `TeamManagementPage` | `/api/v1/teams`, `/api/v1/invitations`, `/api/v1/workspaces` | **REAL** + **MOCK** fallback |
| 24 | `/app/developer/settings` | `SettingsPage` | `/api/v1/users/me`, `/api/v1/auth/sessions` | **REAL** (Profile/Sessions) + **MOCK** (Billing/API/Integrations) |
| — | `/docs`, `/pricing`, `/about`, `/privacy`, `/terms` | `SubPages` | None | **HARDCODED** |
| — | `/signin`, `/get-started`, `/forgot-password`, `/reset-password`, `/verify-email` | `AuthPages` | `/api/v1/auth/*` | **REAL** |
| — | `/app`, `/publishers/:handle`, `/admin`, `/legal/refunds`, `/legal/developer-agreement`, `/legal/acceptable-use` | — | — | **MISSING** (not yet created per Section 3 Page Map) |

---

## 3. Backend API Modules Status (`backend/src/`)

| Module / Prefix | Status | Auth Checks | Validation | Tests |
| --- | --- | --- | --- | --- |
| `/api/v1/health` | **REAL** | Public | — | `health.test.ts` |
| `/api/v1/auth` | **REAL** | Public + `requireAuth` + `requireCsrfToken` + `authRateLimiter` | Zod (`auth.validator.ts`) | `auth-and-rbac.test.ts` |
| `/api/v1/users` | **REAL** | `requireAuth`, `requireActiveAccount`, `requirePermission('team:manage')` | Zod (`users.validator.ts`) | `users-teams-workspaces.test.ts`, `users-teams-workspaces-security.test.ts` |
| `/api/v1/teams`, `/api/v1/invitations` | **REAL** | `requireAuth`, `requireActiveAccount`, team role checks | Zod (`teams.validator.ts`) | `users-teams-workspaces.test.ts` |
| `/api/v1/workspaces` | **REAL** | `requireAuth`, `requireActiveAccount`, workspace/team role checks | Zod (`workspaces.validator.ts`) | `users-teams-workspaces.test.ts` |
| `/api/v1/agents`, `/api/v1/marketplace` | **REAL** | Public read (published) + `requireAuth` for CRUD/versions/publish | Zod (`agents.validator.ts`) | `agents-marketplace.test.ts` |
| `/api/v1/executions` | **REAL** | `requireAuth`, `requireActiveAccount` | Zod (`executions.validator.ts`) | `executions.test.ts` |
| `/api/v1/ai` | **REAL** | `requireAuth`, `requireActiveAccount` | Zod (`ai.validator.ts`) | `ai-providers.test.ts` |
| `/api/v1/workflows`, `/analytics`, `/earnings`, `/transactions`, `/payments`, `/integrations`, `/notifications`, `/monitoring` | **SCAFFOLD** (`moduleFactory.ts`) | **MISSING** (unauthenticated 200 scaffold responses!) | `listQuerySchema` only | `health.test.ts` (count only) |
| `/api/v1/wallet`, `/api-keys`, `/security`, `/billing`, `/deployments` | **SCAFFOLD** (`moduleFactory.ts`) | `requireAuth` + `requirePermission` | `listQuerySchema` only | Partial RBAC checks in `auth-and-rbac.test.ts` |

---

## 4. Mock, Fake, Demo, Math.random, setTimeout & Blockfrost Scan

- **Total keyword hits** (`mock|fake|demo|sample|placeholder|TODO|Math\.random|setTimeout|blockfrost`) across `src/`, `backend/src/`, `ai-engine/app/`: **2,299 hits**.
- **`blockfrost` hits**: **0 hits** across all source files.
- **Top mock/demo files**:
  - `src/features/settings/store/useSettingsStore.ts` (56), `src/data/mockAgents.ts` (52), `src/features/transactions/data/mockTransactions.ts` (48), `src/features/settings/data/mockSettingsData.ts` (45), `src/features/deployments/data/mockDeploymentData.ts` (35), `src/features/team/store/useTeamStore.ts` (31), `src/features/playground/data/playgroundMockData.ts` (29), `src/features/integrations/data/mockEndpointData.ts` (26), `src/features/agents/store/useMyAgentsStore.ts` (26), `src/features/users/store/useUserManagementStore.ts` (25).
- **`Math.random()` hits**:
  - `src/features/executions/api/executionsApi.ts:252` (idempotency key fallback — replace with `crypto.randomUUID()`)
  - `src/features/integrations/store/useIntegrationsStore.ts:63`
  - `src/features/settings/store/useSettingsStore.ts:214`
  - `src/features/team/store/useTeamStore.ts:264`
  - `src/features/wallet/store/useWalletStore.ts:86,104`
  - `src/features/workflows/store/useWorkflowStore.ts:306`
- **Artificial `setTimeout` loading simulations**:
  - `src/features/auth/api/authApi.ts:77` (`await new Promise(resolve => setTimeout(resolve, 150))` retry backoff — legitimate retry delay)
  - `src/components/agent-details/RunConsole.tsx:250,258,270` (demo run animation)
  - `src/features/deployments/components/NewDeploymentWizard.tsx:69` (simulated pipeline step)
  - `src/features/deployments/components/PipelineEditorTab.tsx:45` (simulated pipeline)
  - `src/features/playground/store/usePlaygroundStore.ts:183` (simulated typing/response)
  - `src/features/payment-gateway/components/ConnectionStatus.tsx:16` (simulated check)
  - `src/features/analytics/AnalyticsPage.tsx:41` & `src/features/revenue/RevenueDashboardPage.tsx:51` (simulated refresh)

---

## 5. Security Gaps, Secrets Scan & `.env.example` Audit

1. **Secrets Scan**:
   - No live API keys or private keys committed in `src/`, `backend/src/`, or `ai-engine/app/`. (2 regex matches in `agents.sanitize.ts:22` and `security.py:25` are redaction patterns, not secrets.)
   - Local `.env` files exist on disk (`ai-engine/.env`, and check `backend/.env`), ignored by `.gitignore`.
   - Note: `git log` could not be scanned because `git` has no commits yet (`fatal: your current branch 'main' does not have any commits yet`) and `.git` sits above/outside or uninitialized with commits.
2. **Unauthenticated Scaffold Endpoints**:
   - `/api/v1/workflows`, `/analytics`, `/earnings`, `/transactions`, `/payments`, `/integrations`, `/notifications`, `/monitoring` currently respond with `200` scaffold data without `requireAuth`.
3. **Missing `.env.example` Variables (vs Spec Section 20)**:
   - Missing from `backend/.env.example` / root: `APP_URL`, `API_URL`, `JWT_REFRESH_SECRET`, `CSRF_SECRET`, `ENCRYPTION_KEY`, `RECEIPT_SIGNING_KEY`, `INTERNAL_SERVICE_TOKEN` (currently named `ENGINE_INTERNAL_TOKEN`), `MOCK_MODE`, `OPENROUTER_API_KEY`, `RAZORPAY_*`, `CARDANO_NETWORK`, `KOIOS_*`, `DEMETER_*`, `PLATFORM_CARDANO_ADDRESS`, `PLATFORM_WALLET_SKEY`, `CARDANO_MIN_CONFIRMATIONS`, `PLATFORM_FEE_BPS`, `TESTNET_ADA_INR_RATE`, `PUBLIC_STATS_MIN_AGENTS`, `RESEND_API_KEY`, `EMAIL_FROM`.
4. **Database Verification Status**:
   - Migrations `0001` through `0015` exist in `infrastructure/database/migrations/` and are applied on PostgreSQL 16 (Docker).
   - `npm --prefix backend test` ran against `agentforge_test` + Redis: **66 passed, 1 failed** (`executions.test.ts:441` fallback mismatch).
