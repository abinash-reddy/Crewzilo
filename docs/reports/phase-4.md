# Phase 4 Report — Workflow Engine

## What was built
- **Database schema extension (`0017_workflow_engine.sql`)**:
  - Extended `workflows` with `team_id`, `webhook_secret_hash`, `cron_expression`, `next_run_at`.
  - Extended `workflow_executions` with `idempotency_key`, `trigger_type`, `total_cost_paise`, `total_cost_lovelace`, and unique index `uq_workflow_exec_idempotency`.
  - Extended `workflow_execution_steps` with `attempt`, `cost_paise`, `cost_lovelace`, `input_summary`.
- **Workflow Graph Validator (`backend/src/modules/workflows/workflows.validator.ts`)**:
  - Enforces unique node/edge keys, exactly one `trigger` node, acyclic DAG via Kahn's topological sort, and reachability from the trigger node.
- **Topological Parallel Executor (`backend/src/modules/workflows/workflows.executor.ts`)**:
  - Executes each topological level concurrently (`Promise.all`) with per-node retry policy (`retryCount` up to 3).
  - Supports `trigger`, `transform` (`{{nodeKey.field}}` template interpolation), `condition` (branching & downstream `skipped` status), `delay`, `tool` (`calculator`, `json_transform`), `http` (SSRF-safe URL & private/link-local IP blocking, 10s timeout, 1 MB cap), and `agent` / `action` / `output` nodes.
  - Computes total run cost (`total_cost_paise`, `total_cost_lovelace`) as the exact sum of node runs.
- **Workflow CRUD, Versioning, Idempotent Runs & Signed Webhook Triggers (`workflows.service.ts`, `workflows.routes.ts`)**:
  - Mounted at `/api/v1/workflows` (`GET /`, `POST /`, `GET /:id`, `PATCH /:id`, `DELETE /:id`, `POST /:id/publish`, `POST /:id/webhook-secret`, `POST /:id/run`, `GET /:id/runs`, `GET /:id/runs/:runId`, `POST /:id/webhook`).
  - `POST /:id/webhook` verifies `X-AgentForge-Signature` HMAC-SHA256 using `crypto.timingSafeEqual`.
- **Frontend Workflow Studio (`src/features/workflows/api/workflowsApi.ts`, `WorkflowStudioPage.tsx`)**:
  - Wired Save Draft, Publish, and Run Workflow actions to `/api/v1/workflows` with `Idempotency-Key` and graceful offline fallback.

## Files changed
- `infrastructure/database/migrations/0017_workflow_engine.sql`
- `backend/src/modules/workflows/workflows.validator.ts`
- `backend/src/modules/workflows/workflows.repository.ts`
- `backend/src/modules/workflows/workflows.executor.ts`
- `backend/src/modules/workflows/workflows.service.ts`
- `backend/src/modules/workflows/workflows.routes.ts`
- `backend/src/routes/v1/index.ts`
- `backend/tests/workflows.test.ts`
- `backend/tests/database-schema.test.ts`
- `src/features/workflows/api/workflowsApi.ts`
- `src/features/workflows/WorkflowStudioPage.tsx`

## Migrations added
- `0017_workflow_engine.sql`

## Endpoints added or changed
- `GET /api/v1/workflows`
- `POST /api/v1/workflows`
- `GET /api/v1/workflows/:workflowId`
- `PATCH /api/v1/workflows/:workflowId`
- `DELETE /api/v1/workflows/:workflowId`
- `POST /api/v1/workflows/:workflowId/publish`
- `POST /api/v1/workflows/:workflowId/webhook-secret`
- `POST /api/v1/workflows/:workflowId/run`
- `GET /api/v1/workflows/:workflowId/runs`
- `GET /api/v1/workflows/:workflowId/runs/:runId`
- `POST /api/v1/workflows/:workflowId/webhook`

## Tests run with exact counts and commands
- `npm run check`: exit `0`
  - Web lint (`oxlint`): 0 errors (23 warnings)
  - Web typecheck (`tsc --noEmit`): 0 errors
  - Web unit tests: 55/55 passed
  - API typecheck (`tsc --noEmit`): 0 errors
  - API unit & integration tests: 74/74 passed (including `workflows.test.ts` 2/2)
  - Engine pytest: 62/62 passed

## What is still mocked or missing
- Cron schedule polling worker (`cron_expression` / `next_run_at`) is persisted in the DB; automated background cron ticking will be wired in the scheduler worker.

## Known risks
- None blocking Phase 5.

## Env variables added
- None

## Next recommended step
- Proceed to Phase 5 — Tools, MCP & Integrations (`http_request`, `json_transform`, `calculator`, MCP client, tool allowlists, OAuth, API keys, webhooks).
