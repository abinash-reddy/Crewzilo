# AGENTFORGE — MASTER SPEC FOR CLAUDE CODE

You are the lead engineer on AgentForge, an AI agent marketplace, automation platform and pay-per-run agent economy. This file is the source of truth. Read it fully at the start of every session, then work ONLY on the phase you are given. If this file conflicts with code, this file wins; if it conflicts with a phase prompt, the phase prompt wins for that phase.

EXISTING STACK (do not replace): React + TypeScript + Vite + Tailwind + shadcn/ui + React Router + Zustand + TanStack Query + React Flow + Recharts + React Hook Form + Zod | Node.js + Express + TypeScript | Python FastAPI AI engine | PostgreSQL | Redis | Docker Compose | Aiken | CIP-30 | MeshJS.

Steps 1-5 (setup, 56-table schema, auth, teams, marketplace) are REPORTED complete. Treat that as unverified until Phase 0 proves it.

## 0. NON-NEGOTIABLE RULES
1. Inspect the codebase before changing anything. Reuse existing modules, APIs and tables.
2. Never drop, reset or truncate a database. Migrations are additive and reversible.
3. Never invent API responses, metrics, users, reviews, logos or testimonials.
4. A feature is DONE only when: real API + real DB + server-side authorization + input validation (Zod / Pydantic) + loading, empty and error states in the UI + automated tests + docs.
5. Mock data exists only when `MOCK_MODE=true` in development. It must show a visible "Mock data" banner. The production config must refuse to boot with `MOCK_MODE=true`.
6. Never trust the client for: price, amount, currency, user id, role, agent version, payment status.
7. Money is integers only: INR in paise, ADA in lovelace. Never floats. Every balance change is one ledger transaction whose entries sum to zero per currency.
8. Every money-moving or run-starting endpoint accepts an `Idempotency-Key` header and is safe to retry.
9. Secrets never enter Git, logs, error messages or the frontend bundle. Stored provider keys use AES-256-GCM with `ENCRYPTION_KEY` and a `key_version` column.
10. Never ask a user for a seed phrase or private key. The backend can never sign with a user's key.
11. Never use Blockfrost (shut down). All chain access goes through `ChainProvider` (section 12).
12. Pin dependency versions. Before using a library API, read its README and type definitions in `node_modules` or `site-packages`. Never guess a function signature; write a small spike test.
13. Do not commit unless explicitly told. Do not redesign pages beyond the approved page map.
14. Report incomplete work honestly. Never say "verified" without a real test that ran.
15. End every phase with the report template in section 21, saved to `docs/reports/phase-N.md`.

## 1. PRODUCT
Visitors browse public agents. Users sign up, run agents, pay with credits or a Cardano wallet.
Developers create, version, price and publish agents and earn per run. Teams share agents, workflows and billing. Admins moderate, approve payouts and resolve disputes. AI runs off-chain; Cardano is used for wallet identity, deposits, pay-per-run proofs, escrow and settlement.

## 2. ROLES AND PERMISSIONS
- `visitor`: public pages only.
- `user`: own runs, wallet, settings, favourites, reviews (only for agents they have run).
- `developer`: user + developer portal for agents they own or their team owns.
- team roles: `owner`, `admin`, `member`, `viewer`. Checked server-side on every team resource.
- `platform_admin`: separate role, separate `/admin` routes, every action written to `audit_logs`.
An agent run can only read resources of the user who started it.

## 3. PAGE MAP (routes)
Public: `/` | `/marketplace` | `/agents/:slug` | `/publishers/:handle` | `/pricing` | `/docs/*` | `/auth/*` | `/legal/terms` | `/legal/privacy` | `/legal/refunds` | `/legal/developer-agreement` | `/legal/acceptable-use`
App: `/app` | `/app/run/:agentId` | `/app/runs` | `/app/runs/:id` | `/app/wallet` (tabs: balance, transactions, subscriptions, cardano, receipts) | `/app/notifications` | `/app/teams` | `/app/settings` (tabs: profile, security, api-keys, preferences)
Developer: `/dev` | `/dev/agents` | `/dev/agents/:id` (tabs: configure, tools, pricing, versions, test) | `/dev/workflows` | `/dev/workflows/:id` | `/dev/analytics` | `/dev/earnings` | `/dev/customers` | `/dev/integrations`
Admin: `/admin` (tabs: users, moderation, payments, disputes, payouts, providers, audit, health)
Removed as standalone pages: Payment Gateway & C402, Deployment & Environments, Security & Permissions, Transactions. Their functions move into the tabs above. Redirect old routes.

## 4. ARCHITECTURE
Services in docker-compose: `web` (Vite build served by Caddy), `api` (Express), `engine` (FastAPI), `worker-exec`, `worker-workflow`, `worker-settlement`, `scheduler`, `redis`, `postgres` (dev only), `caddy`.
Flow: `web -> api -> Redis queue (BullMQ) -> worker -> engine (internal HTTP, signed with INTERNAL_SERVICE_TOKEN, not exposed publicly) -> AI provider`. Live logs and token streams reach the browser through Server-Sent Events from `api`. Workers are stateless and recover jobs on restart.

## 5. DATA MODEL (add only what is missing; reuse existing tables)
`provider_models`, `provider_credentials` (encrypted), `executions`, `execution_events`, `usage_records`, `workflows`, `workflow_versions`, `workflow_runs`, `workflow_node_runs`, `tools`, `agent_tools`, `mcp_servers`, `oauth_connections`, `api_keys` (hashed), `webhooks`, `webhook_deliveries`, `ledger_accounts`, `ledger_transactions`, `ledger_entries`, `holds`, `price_quotes`, `entitlements`, `subscriptions`, `payment_intents`, `razorpay_orders`, `razorpay_events`, `wallet_links`, `wallet_challenges`, `chain_payments`, `c402_nonces`, `usage_receipts`, `payouts`, `payout_batches`, `escrows`, `refunds`, `disputes`, `notifications`, `audit_logs`.
Execution states: `queued -> running -> succeeded | failed | cancelled | timed_out`.

## 6. AI PROVIDERS
Interface (engine): `generate()`, `stream()`, `estimate_cost()`, `list_models()`, `health()`.
Adapters: `gemini`, `groq`, `openrouter` (OpenAI-compatible base URL), `openai`, `anthropic`.
`provider_models` holds: `provider`, `model_id`, `display_name`, `context_window`, `supports_tools`, `supports_streaming`, `input/output cost per million tokens`, `is_free_tier`, `enabled`, `rpm`, `rpd`.
NEVER hardcode model IDs in code; admins enable and disable models in `/admin/providers`.
Key resolution: `agent BYOK key -> team key -> platform key` (platform keys only for free-tier providers: Gemini, Groq, OpenRouter `:free`). OpenAI and Anthropic are BYOK only.
On 429 or 5xx: retry with backoff, then the agent's opt-in fallback model. Record real token usage from provider responses. Show developers a notice when a free tier may use prompts for training.

## 7. EXECUTION
As in the Step 6 prompt, plus: default timeout 120 s, max output tokens per agent, max tool calls per run (10), per-user concurrency (2 on free accounts), per-user and per-agent rate limits, cancellation, redacted logs, immutable published versions (a run always records `version_id`).

## 8. WORKFLOWS
Graph JSON from React Flow, versioned. Validate: acyclic, one trigger, typed ports, every input mapped. Node types: `agent`, `tool`, `condition`, `transform` (template mapping), `http`, `delay`. Run in topological order with parallel branches; every node run is stored. Triggers: `manual`, `cron schedule`, `signed webhook`. Per-node retry policy. Cost of a workflow run = sum of its node runs.

## 9. TOOLS, MCP, INTEGRATIONS
Tool registry with JSON-schema inputs. Built-ins: `http_request` (domain allowlist, block private and link-local IPs, 10 s timeout, 1 MB limit), `json_transform`, `calculator`. MCP client for remote MCP servers over streamable HTTP, with per-agent tool allowlists. OAuth tokens encrypted and refreshed. Every tool call is logged with arguments redacted. User API keys are shown once and stored hashed.

## 10. MONEY
Accounts: `user_credits:{id}:INR`, `user_ada:{id}:ADA`, `hold:{id}:{cur}`, `dev_payable:{id}:{cur}`, `platform_revenue:{cur}`, `provider_cost:{cur}`, `external_razorpay:INR`, `external_cardano:ADA`.
Pricing models: `free` | `per_run` (fixed paise) | `metered` (per 1k tokens, with a max per run) | `subscription` (monthly entitlement).
Before a run: quote on the server, place a hold for the maximum. After: capture actual cost, release the rest. Split: `developer = price - PLATFORM_FEE_BPS - provider cost` (when a platform key was used). Failed or timed-out runs release the hold automatically.
Refunds are reversing transactions approved by an admin. Balances are rebuilt from entries nightly and any mismatch raises an admin alert. ADA quotes use `TESTNET_ADA_INR_RATE` on testnet, are labelled "testnet rate" in the UI and expire after 10 minutes.

## 11. RAZORPAY (test mode until KYC)
Create the order on the server -> Checkout with `key_id` -> verify `razorpay_signature` against the stored order -> treat the signed `payment.captured` webhook as the source of truth -> credit the ledger. Store every webhook event id and ignore duplicates. A reconciliation job checks orders older than 15 minutes that have no webhook. Handle `payment.failed` and `refund.processed`.

## 12. CARDANO
`CARDANO_NETWORK=preprod` (configurable). `ChainProvider` interface: `getTip`, `getProtocolParams`, `getUtxos(address)`, `getTx(hash)`, `getTxMetadata(hash)`, `submitTx(cbor)`. Adapters: `Koios` (primary) and `Demeter` (fallback). Frontend uses MeshJS for CIP-30 (check the installed version's wallet class).
Wallet linking: server issues a single-use nonce (32 random bytes, 5-minute expiry, includes domain, user id and timestamp) -> wallet `signData` (CIP-8) -> server verifies the COSE signature and that the key matches the address -> `wallet_links` row. Deposits and payments count only after `CARDANO_MIN_CONFIRMATIONS` and an exact match of address, amount and intent id in metadata.
The platform hot wallet key (`PLATFORM_WALLET_SKEY`) exists only on testnet, holds a small balance and is used only by `worker-settlement`. Never put prompts or personal data on-chain.

## 13. C402 (AgentForge's Cardano profile of x402)
Write `docs/protocols/C402.md` before coding. It must follow x402 v2 with scheme `"exact"` and network `"cardano:preprod"`. Take header names and payload formats from the installed x402 packages and their spec, not from memory. Flow: 402 with requirements (amount in lovelace, payTo, resource, nonce, expiry) -> client retries with a signed payment payload -> server verifies amount, payee, network, expiry, unused nonce and unused tx hash -> submit -> execute -> respond with a signed usage receipt.
Receipts are JSON signed with Ed25519 (`RECEIPT_SIGNING_KEY`); publish the public key at `/.well-known/agentforge-receipts.json` and offer `POST /api/v1/receipts/verify`. Users with enough credits skip the 402 and get a hold instead.

## 14. ESCROW
First evaluate Masumi's payment contracts; record the decision in `docs/decisions/escrow.md`.
If writing our own: `/contracts` Aiken validator with datum `{payer, payee, amount, deadline, job_hash}`, redeemers `Release` (needs platform signature) and `Refund` (payer, after deadline). Property tests with `aiken check`. Deploy to preprod only. Mainnet requires an independent audit.

## 15. PAYOUTS AND SETTLEMENT
Developers request payouts from `dev_payable` to a verified wallet. Admin approves. `worker-settlement` builds one batch transaction, submits it, waits for confirmations and writes tx hashes to the ledger.

## 16. SECURITY
Argon2id, short-lived JWT + rotating HttpOnly refresh cookie, CSRF, rate limits, Helmet headers, strict CORS, SSRF protection, row-level ownership checks in every query, audit logs for admin and money actions, redacted logs, dependency audit in CI, webhook signature checks, replay protection.

## 17. FRONTEND STANDARDS
Design tokens as CSS variables (dark default + light) mapped into the Tailwind theme. Fonts: Bricolage Grotesque (display), Instrument Sans (body), JetBrains Mono (code, IDs, money). Amber is used only for money. TanStack Query for server state, Zustand for UI state only. Every page has loading, empty and error states. Keyboard accessible, visible mint focus ring, WCAG AA contrast.
Route-level code splitting. Respect `prefers-reduced-motion`. No secret in any `VITE_` variable.

## 18. OBSERVABILITY
Structured JSON logs with request ids, `/health` and `/ready` on every service, execution and payment metrics, an admin health tab that reads real values.

## 19. TESTING
Unit tests (Vitest, pytest). Integration tests against Postgres and Redis in Docker. Playwright for:
(a) sign up -> run a free agent;
(b) Razorpay test top-up -> paid run -> receipt;
(c) developer publishes -> earnings appear;
(d) link wallet -> C402 run on preprod (tagged `@chain`; needs faucet funds).

## 20. ENVIRONMENT VARIABLES (all listed in .env.example without values)
`NODE_ENV` `APP_URL` `API_URL` `CORS_ORIGINS` `DATABASE_URL` `REDIS_URL` `JWT_ACCESS_SECRET` `JWT_REFRESH_SECRET` `CSRF_SECRET` `ENCRYPTION_KEY` `RECEIPT_SIGNING_KEY` `INTERNAL_SERVICE_TOKEN` `MOCK_MODE`
`GEMINI_API_KEY` `GROQ_API_KEY` `OPENROUTER_API_KEY`
`RAZORPAY_KEY_ID` `RAZORPAY_KEY_SECRET` `RAZORPAY_WEBHOOK_SECRET`
`CARDANO_NETWORK` `KOIOS_BASE_URL` `KOIOS_API_TOKEN` `DEMETER_API_URL` `DEMETER_API_KEY`
`PLATFORM_CARDANO_ADDRESS` `PLATFORM_WALLET_SKEY` `CARDANO_MIN_CONFIRMATIONS`
`PLATFORM_FEE_BPS` `TESTNET_ADA_INR_RATE` `PUBLIC_STATS_MIN_AGENTS` `RESEND_API_KEY` `EMAIL_FROM`

## 21. PHASE REPORT TEMPLATE
What was built | Files changed | Migrations added | Endpoints added or changed | Tests run with exact counts and commands | What was verified manually and how | What is still mocked or missing | Known risks | Env variables added | Next recommended step.
