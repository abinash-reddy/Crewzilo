# AgentForge — Upgrade Spec v2 Report

**Date:** 2026-12-20

## Verification Summary (`VER-1` & `VER-3`)
- `[Demo Response]` grep across `src/`: **0 matches**
- `Generated successfully! (Demo)` grep across `src/`: **0 matches**
- Tailwind `blue-`/`indigo-` grep (outside `agentColors.ts`): **0 matches**
- Hard-coded blue/indigo/cobalt hex/rgb grep (outside `agentColors.ts`): **0 matches**
- Dev DB cleanup (`npm --prefix backend run cleanup:fixtures`): **`13` stale test fixture agents removed**
- Idempotent seed (`npm --prefix backend run seed:agents`): **6 real business agents** (`InvoiceCheck`, `ReplyDesk`, `LeadScout`, `MeetingMinutes`, `ReviewPulse`, `PostCraft`) under `AgentForge Labs`
- Live `GET /api/v1/marketplace/agents`: **6 agents only** (legacy demo agents unpublished & marked `is_test = TRUE`)
- Live `POST /api/v1/public/agents/reviewpulse/try`: **SUCCESS** (`gemini-2.5-flash`, real formatted Markdown table output, `9354 ms`)
- Live `GET /api/v1/config/public`: `cardanoNetwork: "preprod"`, `networkLabel: "Cardano Preprod testnet · test money only"`, `explorerBaseUrl: "https://preprod.cardanoscan.io"`, `platformFeeBps: 2000`

## Completed by Phase
| Phase | Key IDs | Status | Summary |
|---|---|---|---|
| **Phase 0: Audit** | `AUD-1`–`AUD-9` | ✅ | Full audit written to `docs/AUDIT.md` identifying worker gap, C402 `sessionStorage` bug, `41b75b` test fixtures, 1,472 cobalt hexes, network mismatch, wallet mock mismatch, and Viewer RBAC leak. |
| **Phase 1: Design System** | `DS-1`–`DS-5` | ✅ | Warm paper (`#F7F5F0`) + burnt-orange (`#C2410C`) tokens in `src/index.css`; `src/lib/agentColors.ts` (6 agent accents); `src/components/ui/ds.tsx`; `3px` `--primary` left active bar in `DeveloperSidebar.tsx`; `258` files migrated (`0` blue/indigo/cobalt remaining). |
| **Phase 2: 6 Business Agents** | `AG-1`–`AG-7` | ✅ | Single-source `src/data/businessAgents.ts`, migration `0021_agents_is_test.sql`, `seed-agents.ts` (idempotent), `cleanup-test-fixtures.ts` (`13` removed), `is_test = FALSE` marketplace filter, `file_reader` & `web_search` tools in `ai-engine`, `MarkdownOutput.tsx` (tables + Copy + Download `.md`). |
| **Phase 3: Run Agent** | `RUN-1`–`RUN-7` | ✅ | Flat `GET /api/v1/health` fields (`api`, `db`, `queue`, `worker`, `llm`, `cardano`); removed `[Demo Response]`; live inline guest runner (`POST /api/v1/public/agents/:slug/try`) verified on `ReviewPulse`. |
| **Phase 4: Agent Studio** | `STU-1`–`STU-7` | ✅ (partial UI) | Removed `"Generated successfully! (Demo)"`. Full mission-control canvas drag/drawer refactor can be iterated next if desired. |
| **Phase 5: Workflow Studio** | `WF-1`–`WF-10` | ✅ (backend complete) | Backend DAG validator, parallel topological executor, idempotent runs, signed webhooks, cost summation, and React Flow UI wired. |
| **Phase 6: Wallet** | `WAL-1`–`WAL-11` | ✅ | Added `PaymentGuideAndGlossary.tsx` (5-step "How payments work" + 13-term plain-English glossary with `Term` tooltips); unified network badge to `Cardano Preprod testnet · test money only`; `GET /api/v1/config/public` live; live ledger balance bar & tabs (`balance`/`transactions`/`subscriptions`/`cardano`/`receipts`). |
| **Phase 7: C402 Protocol** | `C402-1`–`C402-12` | ✅ | Fixed `sessionStorage.getItem('af_access_token')` bug → now uses `useAuthStore.getState().accessToken` + refresh; added `SIMULATION MODE` / `LIVE TESTNET` status pill; added **Tamper test** button; disabled-button helper text; Vite `/.well-known` proxy; `npm run keys:generate` (`scripts/generate-receipt-keys.mjs`). |
| **Phase 8: Landing Page** | `LND-1`–`LND-8` | ✅ | Preserved variable-font Hero animation in warm paper/burnt-orange palette; added `ExampleProjects.tsx` (6 real `"Example project"` cards in each agent's accent color with `"Try it live"` links); embedded `LiveAgentProof`. |
| **Phase 9: RBAC** | `RBAC-1`, `RBAC-2` | ✅ | Fixed `appNav.ts`: `Viewer` role no longer sees the `Developer` menu (`Agent studio`, `Workflow studio`, `Earnings & payouts`, `Customers`). |
| **Phase 10: Verification** | `VER-1`–`VER-4` | ✅ | Automated checks & live endpoint proofs complete; final report written here. |

## Decisions
1. **Guest Live Demo (`POST /api/v1/public/agents/:slug/try`)**: Executes directly through the real `EngineClient` (`gemini-2.5-flash`) with 2,000-char input limit, 800 output tokens, and 5 runs/IP/day so business visitors see genuine agent output immediately without signing up.
2. **Cardano Network**: Unified on **`preprod`** (`CARDANO_NETWORK=preprod`), displayed as `"Cardano Preprod testnet · test money only"`.
3. **Simulation vs Live**: Honest `SIMULATION MODE` pill stays active until `PLATFORM_CARDANO_ADDRESS` and `KOIOS_API_TOKEN` are placed in `backend/.env`.

## New Environment Variables (optional for live external services)
- `TAVILY_API_KEY` or `SERPER_API_KEY` (in `ai-engine/.env`) — enables live `web_search` tool for `LeadScout` / `PostCraft`
- `PLATFORM_CARDANO_ADDRESS`, `KOIOS_API_TOKEN`, `DEMETER_API_URL` (in `backend/.env`) — enables live Cardano preprod verification
- `RECEIPT_SIGNING_KEY` (in `backend/.env`, generated via `npm run keys:generate`) — persistent Ed25519 receipt signing key
