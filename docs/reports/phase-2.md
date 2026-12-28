# Phase 2 Report — Execution Engine

## What was built
- Audited the existing Step 6 execution runtime (`backend/src/modules/executions/`), worker/reaper (`executions.processor.ts`), Redis queue (`executions.queue.ts`), SSE streaming (`executions.stream.ts`), and `ai-engine` execution runner.
- Fixed test environment isolation in `backend/tests/setup.ts` (`AI_FALLBACK_PROVIDER=''`, `AI_FALLBACK_MODEL=''`) so `backend/.env` fallback settings do not bleed into `executions.test.ts:441`.
- Verified end-to-end execution lifecycle: `POST /api/v1/executions` (`Idempotency-Key`), `GET /api/v1/executions`, `GET /api/v1/executions/:id`, `POST /api/v1/executions/:id/cancel`, `GET /api/v1/executions/:id/stream` (SSE), Redis queue + worker lease + stalled-job reaper recovery, per-run timeout, bounded transient retries, and immutable `version_id` snapshots.
- Verified one real Gemini live call via `GeminiProvider` (`gemini-2.5-flash`) returning real token usage (`input_tokens=12`, `output_tokens=5`, `reported_total=17`, `duration_ms=1405`).

## Files changed
- `backend/tests/setup.ts` (added `AI_FALLBACK_PROVIDER=''` and `AI_FALLBACK_MODEL=''` test isolation)
- `docs/reports/phase-2.md` (created)

## Migrations added
- None (`0014_execution_runtime.sql` and `0015_ai_providers_and_usage.sql` already applied).

## Endpoints added or changed
- None (verified existing `/api/v1/executions*` endpoints).

## Tests run with exact counts and commands
- `npm run check`: **PASS** (exit 0)
  - Web lint (`oxlint`): **PASS** (0 errors, 23 warnings)
  - Web typecheck (`tsc --noEmit`): **PASS** (0 errors)
  - Web unit tests (`node --test --test-concurrency=1 "tests/frontend/*.test.mjs"`): **PASS** (55 passed, 0 failed)
  - API typecheck (`tsc --noEmit`): **PASS** (0 errors)
  - API tests (`tsx --import ./tests/setup.ts --test tests/*.test.ts`): **PASS** (69 passed, 0 failed — includes all 20 tests in `executions.test.ts`)
  - Engine tests (`pytest -q`): **PASS** (61 passed, 0 failed)
- Real Gemini live call (`GeminiProvider.complete` with `gemini-2.5-flash`): **PASS** (`Hello from AgentForge!`, `Usage(input_tokens=12, output_tokens=5, reported_total=17)`, `1405ms`).

## What was verified manually and how
- Verified `executions.test.ts` covers enqueue -> worker -> engine -> completed, reaper recovery of crashed workers, cancel (queued + running), timeout diagnostics, and `Idempotency-Key` replay.
- Verified real Gemini API call against Google Generative Language API using `GEMINI_API_KEY` from `ai-engine/.env`.

## What is still mocked or missing
- Currently uses custom Redis list + lease + reaper queue (`executions.queue.ts`) rather than BullMQ; functionally satisfies queue + lease + stalled recovery.

## Known risks
- None blocking; `ai-engine` live `smoke_providers.py` requires `uvicorn` running on port 8000 with matching `ENGINE_INTERNAL_TOKEN`.

## Env variables added
- None (isolated `AI_FALLBACK_PROVIDER` and `AI_FALLBACK_MODEL` in `backend/tests/setup.ts`).

## Next recommended step
- Proceed to **Phase 3: Multi-provider AI** (add `groq` and `openrouter` adapters, `provider_models` DB table + JSON seed, admin enable/disable models, and `npm run smoke:providers`).
