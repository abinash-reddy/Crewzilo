# Phase 3 Report — Multi-provider AI

## What was built
- **Database-backed `provider_models` & `team_provider_credentials`**:
  - Added migration `0016_provider_models.sql` creating `provider_models`, extending `ai_provider_credentials` to allow `groq` and `openrouter`, and creating `team_provider_credentials` for team-level BYOK credentials.
  - Added `backend/src/modules/ai/provider_models.seed.json` (Gemini, Groq, OpenRouter `:free`, OpenAI, Anthropic, NVIDIA) and auto-seeding in `ai.repository.ts`.
- **Groq & OpenRouter adapters in `ai-engine`**:
  - Added `GroqProvider` (`https://api.groq.com/openai/v1/chat/completions`) and `OpenRouterProvider` (`https://openrouter.ai/api/v1/chat/completions`) in `ai-engine/app/providers/openai_adapter.py`.
  - Updated `catalog.py`, `registry.py`, `config.py`, `security.py` (secret redaction), `execution_routes.py` (`/capabilities`), and `schemas.py` (supporting `:` in OpenRouter `:free` model IDs).
- **BYOK & Key Resolution**:
  - Updated `ai.modelRouter.ts` to enforce `BYOK_REQUIRED` when selecting non-free-tier providers (`openai`, `anthropic`) without a saved key.
  - Updated `ai.service.ts` (`runCredentials`) to resolve keys in order: `user/agent BYOK -> team BYOK -> platform free-tier key`.
- **Admin Provider Management & Studio Model Picker**:
  - Added `backend/src/modules/admin/admin.routes.ts` mounted at `/api/v1/admin` (`GET /providers`, `PATCH /providers/models/:modelId`, `POST /providers/:providerId/test`), protected by `requireAuth`, `requireActiveAccount`, and `requireRole('Owner', 'Admin')`, with audit logging.
  - Wired `AdminPage.tsx` Providers tab to live endpoints (model enable/disable toggles and "Test connection" button).
  - Updated `AgentSetupStep.tsx` to include Groq and OpenRouter, display `Free` vs `BYOK` badges, and show free-tier prompt training notices.
- **Provider Smoke Script**:
  - Added `scripts/smoke-providers.mjs` (`npm run smoke:providers`).

## Files changed
- `infrastructure/database/migrations/0016_provider_models.sql`
- `backend/src/modules/ai/provider_models.seed.json`
- `backend/src/modules/ai/ai.registry.ts`
- `backend/src/modules/ai/ai.modelRouter.ts`
- `backend/src/modules/ai/ai.repository.ts`
- `backend/src/modules/ai/ai.service.ts`
- `backend/src/modules/admin/admin.routes.ts`
- `backend/src/routes/v1/index.ts`
- `backend/tests/ai-providers.test.ts`
- `backend/tests/database-schema.test.ts`
- `backend/tests/admin-providers.test.ts`
- `ai-engine/app/config.py`
- `ai-engine/app/security.py`
- `ai-engine/app/providers/openai_adapter.py`
- `ai-engine/app/providers/catalog.py`
- `ai-engine/app/providers/registry.py`
- `ai-engine/app/execution/schemas.py`
- `ai-engine/app/api/execution_routes.py`
- `ai-engine/tests/test_providers.py`
- `src/features/ai/api/aiApi.ts`
- `src/features/agent-builder/types/builderTypes.ts`
- `src/features/agent-builder/data/builderMockData.ts`
- `src/features/agent-builder/steps/AgentSetupStep.tsx`
- `src/pages/AdminPage.tsx`
- `scripts/smoke-providers.mjs`
- `package.json`

## Migrations added
- `0016_provider_models.sql`

## Endpoints added or changed
- `GET /api/v1/admin/providers` (added)
- `PATCH /api/v1/admin/providers/models/:modelId` (added)
- `POST /api/v1/admin/providers/:providerId/test` (added)
- `GET /api/v1/ai/providers` (now includes `groq`, `openrouter`, `isFreeTier`)
- `GET /api/v1/ai/models` (backed by `provider_models` DB table)

## Tests run with exact counts and commands
- `npm run check`: exit `0`
  - Web lint (`oxlint`): 0 errors (23 warnings)
  - Web typecheck (`tsc --noEmit`): 0 errors
  - Web unit tests: 55/55 passed
  - API typecheck (`tsc --noEmit`): 0 errors
  - API unit & integration tests: 72/72 passed (including `admin-providers.test.ts` 3/3)
  - Engine pytest: 62/62 passed (including Groq & OpenRouter adapter tests)
- `npm run smoke:providers`: exit `0`
  - `gemini (gemini-2.5-flash)`: `[PASS]` (`Hello from AgentForge!`, 20 tokens)
  - `groq (llama-3.1-8b-instant)`: `[SKIP]` (no `GROQ_API_KEY` in `ai-engine/.env`)
  - `openrouter (meta-llama/llama-3.3-70b-instruct:free)`: `[SKIP]` (no `OPENROUTER_API_KEY` in `ai-engine/.env`)

## What is still mocked or missing
- `GROQ_API_KEY` and `OPENROUTER_API_KEY` are not configured in `ai-engine/.env`, so live smoke calls for Groq and OpenRouter were skipped (adapter HTTP behavior is covered by `MockTransport` unit tests).

## Known risks
- None blocking Phase 4.

## Env variables added
- `GROQ_API_KEY`, `OPENROUTER_API_KEY` (engine settings)

## Next recommended step
- Proceed to Phase 4 — Workflow engine (`workflows`, `workflow_versions`, `workflow_runs`, `workflow_node_runs`, topological executor, cron/webhook triggers, Workflow studio UI).
