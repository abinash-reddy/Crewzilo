# Platform Upgrade — Phase 0 Audit and Roadmap

Status: **proposal, awaiting owner approval.** No implementation has started.
Audit date: 2026-12-17. Nothing in this document has been committed.

---

## 1. Verified current state

All checks were re-run during this audit rather than taken from earlier reports.

| Check | Command | Result |
|---|---|---|
| Backend typecheck | `cd backend && npm run typecheck` | pass |
| Backend build | `cd backend && npm run build` | pass |
| Backend tests (real Postgres + Redis) | `cd backend && npm test` | **49/49 pass** (the earlier "31/31" figure is out of date; Steps 5–6 added tests) |
| AI engine tests | `cd ai-engine && .venv/Scripts/python -m pytest -q` | **34/34 pass** |
| Frontend typecheck + build | `npm run build` | pass (one existing Rolldown notice: a `"use no memo"` directive is not preserved) |
| Frontend tests | `npm test` | **49/49 pass** |
| Frontend lint | `npx oxlint` | 0 errors, 22 warnings (same as the existing baseline) |
| Browser / visual testing | — | **Not done.** No browser automation is installed in the repo. Chrome and Edge are installed on this machine. |

Git: the git root is the user's home folder and this project shows as untracked, so there are no commits for this project and nothing to protect with branches yet.

## 2. Existing architecture

| Layer | Stack | Notes |
|---|---|---|
| Frontend (repo root) | React 19, Vite 8, TypeScript, Tailwind 4, zustand, react-router 7, @xyflow/react, recharts, motion | 24 app pages plus public pages (landing, marketplace, agent detail, docs, pricing, about, auth, legal) |
| Backend (`backend/`) | Express 4, TypeScript ESM, pg, zod, pino, ioredis | `/api/v1` modules: auth, users, teams, invitations, workspaces, agents, marketplace, executions. Other modules are inventory-only scaffolds. |
| Worker (`backend/src/worker.ts`) | Node | Redis queue consumer, lease/heartbeat, reaper, cancellation |
| AI engine (`ai-engine/`) | FastAPI, Python 3.11 | Internal-only, shared-token auth. Supports `agent_chat`; OpenAI, Anthropic and Gemini adapters; one safe tool (calculator); labelled mock provider in dev/test only. `agents/`, `services/` and `workflows/` packages are empty. |
| Data | PostgreSQL (14 migrations, ~60 tables), Redis (`noeviction`) | Schema already includes workflows, pricing, subscriptions, integrations, API keys, webhooks, audit logs, notifications |
| Infra | Docker Compose: postgres, redis, backend, worker, hardened ai-engine | |

## 3. Feature inventory: real vs. demo

**Live (backed by real APIs):**
- Auth: register, login, refresh, email verification, password reset.
- Users, teams, invitations, workspaces with RBAC and isolation.
- Agent management: CRUD, versions, publish/rollback, tools, reviews, favourites.
- Public marketplace listing and agent detail pages.
- Agent builder sync.
- Version management.
- Settings/profile sync.
- Executions: start, monitor, cancel, logs, steps, metrics, artifacts.
- Playground and Monitoring in live mode.
- Execution activity cards on Deployments and Analytics.

**Demo data only (front-end mock data, no backend):**
- Workflows Studio
- Integrations
- Analytics (charts)
- Deployments (beyond the activity card)
- Monetization
- Revenue
- Payment Gateway
- Transactions
- Wallet
- Notifications
- Security
- Resources

**Database tables that exist but have no API:** workflows / workflow executions, pricing plans / agent pricing / subscriptions / usage, integrations / connections, API keys, webhooks, notifications, security events.

**Not present at all:**
- Customer onboarding or a company profile (no industry, size or business-description fields anywhere).
- Business Brain / recommendations.
- Agent capability metadata (structured capabilities, input/output types, supported integrations). Agents only have `tags`, `pricing_config` and a workflow snapshot.
- Workflow orchestration runtime.
- Usage-based billing.
- Cost tracking. The engine records provider token usage when reported, but no prices are configured, so no costs exist.
- Root `CLAUDE.md` and `.claude/` configuration.

## 4. Issues found during the audit

1. **The test suite pollutes the dev database.** Backend tests run against the same `agentforge_db` used for development and leave published fixture agents behind (names such as "Valid 41b75b", "Quota 205fcb"). Only 3 genuine seeded agents exist (MarketSense, CodeGen Pro, ResearchAI). Categories are skewed accordingly (Coding: 24, five categories: 0). Any "real agents" section on the landing page would currently show test fixtures. **Fix before Phase 1:** a separate test database, plus a curated seed of honest example agents.
2. **Colours are not themeable.** The brand violet `#7257E8` is hardcoded ~1,400 times, charcoal `#161827` ~1,000 times, and there are ~520 Tailwind `violet`/`teal` classes. A rebrand needs a token migration, not a search-and-replace, or it will break contrast in places.
3. **The brand name is hardcoded** 108 times across 61 files.
4. **The landing page still leads with Blockchain and C402 sections.** These are scaffolds (`liveTransactionsEnabled: false`), so presenting them as product features is misleading.
5. **Pricing has no data.** `agent_pricing` has 0 rows and the 4 `pricing_plans` are seed placeholders. Usage-based pricing needs real numbers from the owner; I will not invent them.
6. **No integrations are registered** (`integrations`: 0 rows). Business Brain must not recommend integrations that do not exist.
7. **No reviews exist** (`agent_reviews`: 0). The UI must show "No ratings yet" rather than a 0.0 score.

## 5. Decisions needed from the owner

| # | Decision | Why it blocks | My recommendation |
|---|---|---|---|
| D1 | Final brand name (Nexora AI / Orkestr AI / Aivanta / Synqora / keep AgentForge) | Domain, logo and copy | Build Phase 1 against a central brand config with a placeholder name; switch with one edit once chosen. Run a trademark/domain check before choosing. |
| D2 | Browser testing tool | The spec requires real visual testing; nothing is installed | Add **Playwright** as a dev dependency (frontend only, uses the installed Chrome). Alternative: the Claude in Chrome extension, which is not connected in this session. |
| D3 | Business Brain intelligence source | Determines cost and determinism | **Hybrid:** deterministic matching over real agent metadata (always available, explainable, free), plus an optional LLM summary through the existing engine, only when a provider key is configured and the user requests it. |
| D4 | Pricing numbers (platform fee %, per-execution price, model token prices) | Financial features cannot show costs without them | Owner supplies a pricing table; until then the UI shows "pricing not configured" instead of figures. |
| D5 | Blockchain / C402 landing sections | Product positioning | Remove them from the landing page and keep the code behind a "Future" roadmap page. |
| D6 | Reference screenshots and handwritten requirements | The spec mentions them, but none are in the repo | Please share them; Phase 1 design will use them along with akai.run and teamily.ai (I study the structure and tone only, copying nothing). |
| D7 | Separate test database | Needed to stop fixture pollution | Create `agentforge_test` and point tests at it; delete leftover `example.invalid` fixtures from the dev DB (you approve before any deletion). |

## 6. Roadmap

Complexity: S ≈ under 1 day, M ≈ 1–3 days, L ≈ 3–6 days, XL ≈ 6+ days of focused work. Each phase ends with tests, lint at or below baseline, browser verification (after D2), docs, and a report. Nothing is committed without your approval.

### Phase 0.5 — Foundations (S–M, prerequisite)
- Separate test DB (D7); curated, honest seed agents across the 9 required categories, clearly labelled as examples.
- Root `CLAUDE.md`, `.claude/rules/` for backend/frontend/engine conventions, skills for `verify` (runs every check above) and `ui-review` (Playwright screenshots at 3 widths), and a read-only security-review agent. Conservative permissions only; no auto-approval for destructive, deploy, secret or financial actions.
- Install Playwright (D2) with a smoke script for public pages.
- **Risk:** low. **Depends on:** D2, D7.

### Phase 1 — Design system, brand config, landing page (L)
- `src/config/brand.ts` holding name, tagline, logo and colour tokens; CSS variables in `index.css` (emerald primary, charcoal text, off-white surfaces).
- Codemod hardcoded hex and Tailwind colour classes to tokens, feature by feature, with screenshot diffs to catch regressions.
- Rebuild the landing page with sections A–K:
  - The marketplace preview uses real published agents.
  - Trust & Security lists only implemented controls (RBAC, hashed refresh tokens, rate limits, audit logs, sandboxed engine, redaction).
  - Pricing explains the model without inventing numbers (D4).
  - Interactive multi-agent demo, clearly labelled as an illustration.
- Remove fabricated statistics and the Blockchain/C402 sections (D5).
- **Risk:** medium, because the colour migration touches about 60 files. Mitigated by tokens-first and per-feature screenshot comparison. **Depends on:** D1 (soft), D2, D5, D6.

### Phase 2 — Onboarding and Business Brain foundation (L)
- Migration 0015:
  - `business_profiles`: team-scoped; company, industry, size, description, challenges, tools, integrations wanted, outcomes, budget range.
  - Structured agent capability metadata: capabilities, input types, output types, supported integrations, tech stack.
- API `/api/v1/business-profiles` and a guided onboarding wizard (step form with a conversational tone; no LLM required).
- Business Brain v1 (`/api/v1/brain/recommendations`), deterministic: it maps profile needs to agent capabilities and categories, and returns reasons, gaps ("no agent covers inventory management"), missing integrations, and a draft workflow proposal. It shows cost only when pricing data exists.
- Optional LLM narrative through the engine (D3), with explicit user action and a labelled provider.
- **Risk:** recommendation quality depends on agent metadata quality. **Depends on:** Phase 0.5 seed.

### Phase 3 — Marketplace improvements (M–L)
- Search and filters exist; add filters for the 9 categories, capabilities, I/O types and integrations.
- Agent profile: capabilities, I/O, integrations, stack, pricing, publisher, versions, execution stats.
- Show "Not available" or "No ratings yet" for anything without verified data.
- Side-by-side comparison of 2–3 agents.
- Demo mode is the existing Playground run in test mode.
- **Risk:** low; mostly builds on existing Step 5 APIs.

### Phase 4 — Multi-agent workflow orchestration (XL, highest risk)
- Reuse the existing `workflows`, `workflow_versions`, `workflow_nodes`, `workflow_edges`, `workflow_executions` and `workflow_execution_steps` tables. Migration 0016 adds `awaiting_approval` / `timed_out` states, approval records and an idempotency key.
- Workflow CRUD/versions API; connect the existing Workflow Studio (xyflow) to it.
- Orchestrator in the existing worker. Each agent node creates a normal Step 6 execution, so auth, quotas, sandboxing and cancellation are reused. The orchestrator then:
  - runs a DAG with validation (no cycles; max nodes/depth);
  - maps outputs to inputs via explicit JSONPath-like bindings;
  - evaluates conditional branches with a safe expression evaluator (no `eval`);
  - pauses at human-approval nodes until an authorised member approves or rejects;
  - retries per node only before the engine starts (Step 6 rules), with manual "retry failed step" from a clean state;
  - cancels the whole run.
- No external side-effect tools in this phase. Any future consequential tool requires an approval node.
- **Risk:** high (state machine correctness, crash recovery). Mitigated by DB-as-truth, guarded transitions and the Step 6 test harness. **Depends on:** Phase 2 metadata (for I/O typing).

### Phase 5 — Business dashboard and financial intelligence (L)
- `/app` overview: active agents, executions (total/success/failed), workflow performance, all from real queries. "Time saved" is an estimate labelled as such, with a user-entered minutes-per-task baseline.
- Cost ledger (migration 0017):
  - `usage_records` per execution: provider-reported tokens multiplied by a **configured** model price table, plus platform fee.
  - Each row stores the formula inputs, so every figure traces back to its source.
  - No cost is shown when tokens or prices are missing.
- Clear separation of customer spend, platform revenue and estimated customer savings / ROI; ROI is always labelled an estimate.
- Replace the Analytics, Revenue and Transactions demo data with these sources, or label pages "demo" until they are covered.
- **Risk:** medium. **Depends on:** D4.

### Phase 6 — Security and enterprise readiness (M)
- Review and harden:
  - rate limits per route group;
  - an audit log viewer (Security page wired to `audit_logs` and `security_events`);
  - an API key module (hashed keys, scopes, shown once);
  - encrypted integration credential storage design (KMS / env master key);
  - backup and restore runbook (`pg_dump` plus verified restore).
- Threat-model prompt injection: agent instructions and tool output are untrusted; tool allow-lists are already enforced; approval gates are required for consequential actions.
- **Risk:** low–medium.

### Phase 7 — Ecosystem preparation (M)
- Developer profiles, publishing review flow, API docs page from real routes.
- Subscription and revenue-share **data model and documentation only**; no payment processing without a separate approved milestone.
- **Risk:** low.

### Phase 8 — End-to-end and visual verification, docs (M)
- Playwright journeys: landing → register → onboarding → recommendations → marketplace → run agent → workflow with approval → dashboard. Run at 1440 / 768 / 375 widths, checking console and network errors.
- Final report in the requested 11-section format with exact commands.

### Future (not scheduled)
3D avatars, voice, agent social network, public third-party marketplace, white-label, blockchain payments (only with a concrete business requirement), A2A interoperability.

## 7. Suggested order and dependencies

```
D1–D7 decisions
   └─ Phase 0.5 Foundations
        ├─ Phase 1 Design + Landing ─────────────┐
        ├─ Phase 2 Onboarding + Brain ─┐         │
        │      └─ Phase 3 Marketplace  │         │
        │             └─ Phase 4 Workflows (XL)  │
        │                    └─ Phase 5 Dashboard + Finance (needs D4)
        └─ Phase 6 Security (can run alongside Phases 3–5)
                                └─ Phase 7 Ecosystem ─ Phase 8 E2E
```

## 8. Top risks

| Risk | Impact | Mitigation |
|---|---|---|
| Colour/brand migration causes visual regressions across 24 pages | High | Tokens first, per-feature codemods, Playwright screenshot diffs |
| Workflow orchestration correctness (partial failures, approvals, crashes) | High | Reuse Step 6 execution primitives; guarded DB transitions; crash/recovery tests |
| Recommending capabilities that do not exist | High (trust) | Recommendations only from structured metadata; explicit "gap" output |
| Financial figures presented without real prices | High (trust/legal) | No price → no figure; formula and source stored per row |
| Scope (8 phases, ~6–9 weeks of focused work) | Medium | Phase gates with owner review; Phases 1–4 are the core product |
