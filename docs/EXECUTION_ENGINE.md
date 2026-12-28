# AgentForge Execution Engine & Runtime (Step 6)

This document describes how an agent run travels from the Playground to a result: the architecture, the lifecycle state machine, the queue and worker, the Python engine's sandbox boundary, the tool and provider model, limits, failure handling, logging, artifacts, how to run it locally, and what is **not** production-ready yet.

The HTTP API is documented separately in [API_EXECUTIONS.md](./API_EXECUTIONS.md).

---

## 1. Architecture

```
 Browser ──HTTPS──► Node API (Express)          PostgreSQL (source of truth)
   Playground /        auth, validation,  ──────► executions, execution_steps,
   Monitoring          agent/version lookup,       execution_logs, execution_metrics,
                       RBAC + quotas,              execution_artifacts
                       idempotency, audit
                            │ LPUSH id
                            ▼
                         Redis  ◄── BRPOP ── Node worker (separate process)
                     list: af:exec:queue          claim (atomic UPDATE), lease heartbeat,
                     pubsub: af:exec:queue:cancel stream engine events -> DB, finalize,
                                                  reaper (recovery + retention)
                                                        │ HTTP + X-Engine-Token
                                                        ▼
                                                  Python AI engine (FastAPI)
                                                  validates payload again, runs the
                                                  constrained agent_chat adapter,
                                                  calls the LLM provider, streams NDJSON
```

| Component | Responsibility | Never does |
|---|---|---|
| **Node API** (`backend/src/modules/executions`) | Authentication, input validation, agent + version resolution, workspace RBAC, concurrency quotas, idempotency, persistence of the `queued` row, audit log, client read/cancel APIs | Run agents; block a request on execution |
| **Redis** | Queue of execution IDs, cancel pub/sub | Hold state that matters: losing a message only delays a run |
| **Worker** (`backend/src/worker.ts`) | Claim, call the engine, persist steps/logs/metrics/artifacts, enforce the deadline, retries, recovery (reaper), retention cleanup | Decide authorization (already decided and frozen at submission) |
| **AI engine** (`ai-engine/app`) | Independently validate the payload, execute the `agent_chat` adapter, call registered tools and the configured provider, emit structured events | Accept requests without the internal token; run user code; read the database |
| **PostgreSQL** | Source of truth for lifecycle and history | — |

**The engine cannot bypass backend authorization.** It has no database access, only accepts calls carrying `X-Engine-Token` (a shared secret ≥ 32 chars, compared in constant time), and only receives the configuration the backend froze after its own checks. The engine port is bound to `127.0.0.1` in Compose.

---

## 2. Lifecycle

```
           ┌──────── cancel ────────┐
           │                        ▼
 queued ──claim──► pending ──engine accepted──► running ──► completed
   ▲                  │  │                         │──► failed
   └── retry (backoff)┘  │                         │──► cancelled
                         ├──► failed / cancelled   └──► timed_out
                         └──► timed_out
```

| State | Meaning |
|---|---|
| `queued` | Row committed; waiting for a worker (or for its retry time `available_at`) |
| `pending` | Claimed by a worker; the engine has not confirmed the start yet |
| `running` | Engine accepted the run and is streaming events |
| `completed` / `failed` / `cancelled` / `timed_out` | Terminal — **never** leaves this state |

Rules, all enforced in SQL with `UPDATE … WHERE status IN (<allowed sources>)` (see `TRANSITIONS` in `executions.types.ts`):

- **Claim** is a single atomic `UPDATE … WHERE id=$1 AND status='queued' AND available_at<=NOW() AND cancel_requested_at IS NULL`. Duplicate queue deliveries claim nothing.
- **Finish** happens once: `UPDATE … WHERE status IN ('pending','running') AND worker_id=$me`. A second finisher (duplicate delivery, reaper race) updates zero rows and stops, so results, metrics, artifacts and `agents.execution_count` are written exactly once.
- Steps are unique on `(execution_id, step_index)` and logs on `(execution_id, seq)`; replayed engine events are stored once.
- `agents.execution_count` counts **completed** executions only (recomputed by migration 0014, incremented in the finishing transaction).

### Cancellation

- `queued` → `cancelled` immediately (transaction with `SELECT … FOR UPDATE`). The worker's claim requires `queued`, so it never starts.
- `pending`/`running` → `cancel_requested_at` is set and the ID is published on `af:exec:queue:cancel`. The worker reacts to pub/sub and also polls the row every second (a fallback when Redis is down). It calls the engine's `/internal/v1/executions/{id}/cancel`; the engine stops the task and ends the stream with a `cancelled` event. If the engine doesn't answer within 5 s, the worker stops reading and records `cancelled` anyway.
- If the run finishes before the cancel lands, the honest result (`completed`) is kept.

### Timeouts

- The engine enforces `limits.timeoutMs` with `asyncio.timeout` and reports `timed_out` (`EXECUTION_TIMEOUT`), keeping the steps and logs emitted so far.
- The worker has a hard deadline of `timeoutMs + EXECUTION_ENGINE_GRACE_MS` (default 15 s) for an engine that stops responding. Open steps are closed with the execution's outcome.

---

## 3. Queue, worker and recovery

| Setting (backend env) | Default | Purpose |
|---|---|---|
| `EXECUTION_QUEUE_KEY` | `af:exec:queue` | Redis list; `<key>:cancel` is the cancel channel |
| `EXECUTION_WORKER_CONCURRENCY` | 2 | Parallel runs per worker process (one blocking Redis connection each) |
| `EXECUTION_LEASE_MS` | 30000 | Lease extended by heartbeat every ≤ 1 s; expiry means the worker is presumed dead |
| `EXECUTION_REAPER_INTERVAL_MS` | 5000 | Reaper period |
| `EXECUTION_REQUEUE_AFTER_MS` | 15000 | A due `queued` row untouched this long is re-enqueued |
| `EXECUTION_MAX_ATTEMPTS` | 3 | Upper bound on attempts (pre-engine failures only) |
| `EXECUTION_ENGINE_GRACE_MS` | 15000 | Extra time beyond `timeoutMs` before the worker gives up on the engine |

**Redis is not the source of truth.** If Redis is down when a run is submitted, the API still commits the row as `queued` (the push fails fast; Express is never blocked) and the reaper enqueues it later. Worker connections reconnect with backoff. `maxmemory-policy` is `noeviction` (`infrastructure/redis/redis.conf`), so queue entries are never silently evicted.

**Reaper** (runs inside every worker; all steps are guarded updates, so several workers are safe):

1. Re-enqueue due `queued` rows whose message may be lost, including retries whose backoff has elapsed.
2. Expired leases:
   - Cancel requested → `cancelled`.
   - `pending` (the engine never confirmed) with attempts left → back to `queued`.
   - Otherwise → `failed` / `WORKER_LOST`. It is not retried, because the run may already have called a provider.
3. Retention: delete expired artifacts (file + row) and execution logs.

**Retries** are bounded and only happen when the engine certainly did **not** start the run: connection refused, `503 ENGINE_BUSY`, or 502/504. Backoff is 2^attempt s (≤ 30 s), scheduled via `available_at`. Engine 4xx rejections, provider errors and broken streams are not retried, so there are no duplicate side effects.

**Graceful shutdown** (SIGINT/SIGTERM): stop taking work, push back an ID popped during shutdown, let in-flight runs finish for up to 30 s, then cancel them. Their leases make them recoverable either way.

### Queue health

`getQueueHealth()` (`backend/src/modules/executions/executions.health.ts`) combines aggregate counts from PostgreSQL with the Redis list length:

| Status | Rule |
|---|---|
| `down` | Redis is unreachable, so nothing can be queued or picked up. |
| `degraded` | Due `queued` runs have waited longer than `EXEC_QUEUE_STALL_MS` (default 60 s) while no worker holds a live lease (no worker is consuming), **or** some `pending`/`running` leases have expired and wait for the reaper (a worker probably died). |
| `up` | Otherwise. |

- `GET /api/v1/health` includes `dependencies.executionQueue = { status, reason }` and **no counts**. Platform-wide volumes are not shown to API callers. There is no platform-admin role: `requirePermission` without a workspace uses the caller's highest team role, so any team owner would pass an admin-style check.
- Operators get the full numbers server-side with `cd backend && npm run queue:status` (read-only). It exits with code 0 for up, 1 for degraded and 2 for down, so a cron job or probe can use it.

---

## 4. Python engine and sandbox boundary

**Supported execution types: `agent_chat` only.** Any other type is rejected with `400 UNSUPPORTED_EXECUTION_TYPE`; the engine never falls back to anything else.

A secure sandbox for arbitrary user code is **not** implemented in this milestone. The engine therefore exposes only a **constrained adapter**:

- No user-provided Python or JavaScript is executed, in the FastAPI process or anywhere else. The "workflow" a user builds is not executed (full workflow execution is out of scope).
- No shell, filesystem, environment-variable, network, Docker-socket or host-process access is exposed to agents. The only things an agent can cause are:
  - an HTTPS call to the configured LLM provider (fixed hosts, made by the engine itself);
  - calls to explicitly registered tools.
- Each run is an isolated `ExecutionRun` object with its own state, queue and cancel event. Concurrency is bounded by a semaphore (`ENGINE_MAX_CONCURRENT`, default 4 → `503 ENGINE_BUSY`). Request size is capped (`ENGINE_MAX_REQUEST_BYTES`, 256 KB).
- The engine's hard caps (`ENGINE_MAX_TIMEOUT_MS`, `ENGINE_MAX_STEPS`, `ENGINE_MAX_TOOL_CALLS`, `ENGINE_MAX_OUTPUT_CHARS`) apply even if the backend sent more.
- Payloads are validated with strict pydantic models: unknown fields are rejected, and validation errors return field locations only, never the submitted values.
- Errors and logs pass through `redact_text`/`redact`. These strip credential-looking values (`sk-…`, `AKIA…`, `gh*_…`, `xox…`, `AIza…`, PEM keys, JWTs, bearer tokens), secret-named keys, and the configured provider keys and engine token themselves. Provider HTTP error bodies are never echoed.

Container hardening (`docker-compose.yml`, `infrastructure/docker/ai-engine.Dockerfile`):
- non-root user (uid 10001)
- `read_only` root filesystem with a small `noexec` tmpfs at `/tmp`
- `cap_drop: ALL` and `no-new-privileges`
- `mem_limit 512m`, `cpus 1.0`, `pids_limit 128`
- no Docker socket, no privileged mode
- port bound to `127.0.0.1`

Per-run memory/CPU limits are **not** enforced inside the process; the limits above apply to the whole engine container.

### Events (NDJSON stream)

Each line carries `seq` (increasing) and `at`:

| type | Fields |
|---|---|
| `execution_started` | `executionId` |
| `step_started` | `step: {index, name, stepType}` — stepType `validation`, `llm`, `tool`, `output` |
| `step_finished` | `step: {index, status, durationMs, metadata, error}` |
| `log` | `level, event, stepIndex, message, metadata` |
| `result` (terminal) | `status:'completed', output{text,format,truncated}, provider{name,model,simulated}, unavailableTools, artifacts[], metrics` |
| `error` (terminal) | `status: failed|cancelled|timed_out, error{code,message,retryable}, metrics` |

---

## 5. Tools

- Tools come from the **version snapshot** (`workflow_snapshot.tools`, enabled entries only), frozen into `executions.run_config` at submission. Live edits to the agent's tools do not affect a released version.
- The engine resolves each granted key against its **registry**. Only registered tools are offered to the model. Granted-but-unregistered keys are skipped, logged (`tools_unavailable`) and returned as `unavailableTools`.
- If the model asks for a tool that was not granted (or doesn't exist), the call is refused: a failed step with `TOOL_NOT_PERMITTED`. An agent cannot invoke arbitrary tools by naming them.
- Each tool has an argument schema, a timeout (`TOOL_TIMEOUT`) and an output limit (truncated). Tool calls count against `maxToolCalls`, and each attempt and outcome is a step plus a log entry.
- **Registered tools:** `calculator` (safe AST arithmetic evaluator: no names or attribute access, bounded exponent and magnitude, 200-char input), `date_time`, `text_stats`, `unit_convert`, `split_bill`, `read_web_page`, `http_request`, `web_search` (needs a search key on the engine), `json_transform` and `file_reader`. The full table, limits and network rules are in `docs/AGENT_TOOLS_AND_READY_MADE.md`. No tool receives integration credentials. The integrations vault does not exist yet, so email, database and code-execution tools do not exist and are not offered.

## 6. LLM providers

| Provider (agent config) | Adapter | Tool calling | Key (engine env) |
|---|---|---|---|
| OpenAI | `openai_adapter.py` (Chat Completions) | yes | `OPENAI_API_KEY` |
| Anthropic | `anthropic_adapter.py` (Messages) | yes | `ANTHROPIC_API_KEY` |
| Gemini | `gemini_adapter.py` (generateContent, key in the `x-goog-api-key` header) | no (text only) | `GEMINI_API_KEY` |
| Local Model / Custom / other | — | — | `UNSUPPORTED_PROVIDER` |

- Keys live only in the engine's environment. They are never sent to the backend payload, the frontend, the database or logs. A missing key fails the run with `PROVIDER_NOT_CONFIGURED`; `GET /executions/capabilities` exposes which providers are configured as booleans so the Playground can warn in advance.
- Token usage is recorded only when the provider reports it for **every** call in the run. Otherwise it is `null`. Cost is never computed.
- **Mock provider**: only when `ENGINE_PROVIDER_MODE=mock` **and** `APP_ENV` is `development` or `test` (otherwise `MOCK_PROVIDER_FORBIDDEN`). Its responses are labelled `[mock provider]` and flagged `simulated: true` (shown as a warning in the UI), and it reports no tokens. It exists for local development and automated tests. It is never a stand-in for real provider results.
- **Verification status:** the adapters are unit-tested against recorded-shape responses through `httpx.MockTransport`. **No real provider API was called** during this milestone's verification.

---

## 7. Limits and quotas

Server maximums (backend env). A request may lower any of these but never raise them (`422 LIMIT_EXCEEDS_MAXIMUM`).

| Env | Default | Error when exceeded |
|---|---|---|
| `EXEC_MAX_CONCURRENT_PER_USER` | 3 active (queued+pending+running) | `429 EXECUTION_QUOTA_EXCEEDED` (`details.scope: "user"`) |
| `EXEC_MAX_CONCURRENT_PER_TEAM` | 10 active in the team's workspaces | `429 EXECUTION_QUOTA_EXCEEDED` (`details.scope: "team"`) |
| `EXEC_DEFAULT_TIMEOUT_MS` / `EXEC_MAX_TIMEOUT_MS` | 120000 / 120000 | `422 LIMIT_EXCEEDS_MAXIMUM` |
| `EXEC_MAX_INPUT_CHARS` | 20000 | `413 INPUT_TOO_LARGE` |
| `EXEC_MAX_OUTPUT_CHARS` | 50000 | output truncated (`output.truncated: true`) |
| `EXEC_MAX_STEPS` | 40 | run fails `STEP_LIMIT_EXCEEDED` |
| `EXEC_MAX_TOOL_CALLS` | 20 | run fails `TOOL_CALL_LIMIT_EXCEEDED` |
| `EXEC_SUBMIT_RATE_MAX` / `EXEC_SUBMIT_RATE_WINDOW_MS` | 30 per 60000 ms, per user | `429 EXECUTION_RATE_LIMITED` |

Quota checks run in the creation transaction under `pg_advisory_xact_lock` (per team, then per user), so concurrent submissions cannot overshoot. No payment is required to run an agent.

## 8. Logging, metrics and artifacts

- **Never logged or stored:** access/refresh tokens, cookies, API keys, provider credentials, the engine token, or full secret-bearing configuration. Engine output, log messages, step errors and metadata are redacted again by the worker (`redactText`/`redactDeep`) before persistence. The frozen `run_config` (system prompt and model config) stays server-side and is never returned by the API.
- **Metrics** (`execution_metrics`):
  - Measured: duration, queue wait, engine time, input/output size, step count, tool-call count, provider/model, `provider_simulated`.
  - Tokens: only when reported.
  - Not measured, so `null`: `cpu_ms`, `memory_mb`, cost.
- **Artifacts** use a storage abstraction (`artifacts.storage.ts`). Only the **local development adapter** exists:
  - Files live under `ARTIFACT_STORAGE_DIR` (default `backend/var/artifacts`, gitignored), named by an opaque `<uuid>.<ext>` reference matched by a strict regex and resolved inside the root (path-traversal guard).
  - Allowed types: `text/plain`, `text/markdown`, `application/json`, `text/csv`, up to `ARTIFACT_MAX_BYTES` (1 MB). Anything else, including executables and scripts, is rejected and logged.
  - Downloads require the same access as the execution and are sent as an attachment with `X-Content-Type-Options: nosniff` and a sandboxing CSP. Internal paths are never exposed.
  - Retention: `ARTIFACT_RETENTION_DAYS` (30); `EXECUTION_LOG_RETENTION_DAYS` (30) for logs. Cleanup runs in the reaper.
  - **This is not production object storage.**

## 9. Running locally

```bash
# 0. Infrastructure (Postgres + Redis) and schema
docker compose up -d postgres redis
cd backend && npm run migrate

# 1. One shared secret for API, worker and engine (>= 32 chars)
#    PowerShell: $env:ENGINE_INTERNAL_TOKEN = -join ((48..57)+(97..102) | Get-Random -Count 48 | % {[char]$_})
export ENGINE_INTERNAL_TOKEN=$(python -c "import secrets;print(secrets.token_hex(24))")

# 2. AI engine (from ai-engine/). Live providers need their keys in ai-engine/.env;
#    for local development without keys use the labelled mock provider:
APP_ENV=development ENGINE_PROVIDER_MODE=mock \
  .venv/Scripts/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# 3. API (from backend/)
npm run dev

# 4. Worker (from backend/, separate terminal)
npm run worker
```

With Docker Compose: put `ENGINE_INTERNAL_TOKEN=...` (and optionally provider keys, `ENGINE_PROVIDER_MODE`) in a root `.env`, then run `docker compose up`. This starts `backend`, `worker` and `ai-engine`.

Tests:
- `cd backend && npm test`: real Postgres + Redis, with a scripted fake engine for worker tests.
- `cd ai-engine && .venv/Scripts/python -m pytest`.
- `npm test` at the repo root runs the frontend tests.

## 10. Failure reference

| Code | Where | Retried? |
|---|---|---|
| `ENGINE_UNAVAILABLE`, `ENGINE_BUSY` | engine unreachable / at capacity before start | yes, up to `max_attempts` |
| `ENGINE_NOT_CONFIGURED`, `ENGINE_UNAUTHORIZED` | token missing/mismatched | no |
| `UNSUPPORTED_EXECUTION_TYPE`, `INVALID_PAYLOAD`, `PAYLOAD_TOO_LARGE` | engine validation | no |
| `PROVIDER_NOT_CONFIGURED`, `UNSUPPORTED_PROVIDER`, `UNSUPPORTED_MODEL`, `MOCK_PROVIDER_FORBIDDEN` | provider resolution | no |
| `PROVIDER_AUTH_FAILED`, `PROVIDER_RATE_LIMITED`, `PROVIDER_UNAVAILABLE`, `PROVIDER_TIMEOUT`, `PROVIDER_REQUEST_FAILED` | provider call | no (may already have side effects) |
| `TOOL_NOT_PERMITTED`, `TOOL_TIMEOUT`, `TOOL_INVALID_ARGUMENTS` | tool step (run continues) | — |
| `STEP_LIMIT_EXCEEDED`, `TOOL_CALL_LIMIT_EXCEEDED` | limits | no |
| `EXECUTION_TIMEOUT` | engine or worker deadline | no |
| `EXECUTION_CANCELLED` | cancellation | — |
| `ENGINE_STREAM_ENDED`, `ENGINE_PROTOCOL_ERROR` | stream broke after start | no |
| `WORKER_LOST` | lease expired while running | no |

## 11. Production gaps (not done in this milestone)

- **No general-purpose sandbox.** Arbitrary code / workflow execution is unsupported by design. A future milestone would need a per-job isolated runtime (e.g. gVisor/Firecracker or a hardened job container per run) with egress filtering.
- **Per-run CPU/memory limits and network egress allow-listing** are not enforced; only container-level limits exist.
- **Artifacts:** local disk only. Production needs an object-storage adapter (S3/GCS, signed URLs, server-side encryption) and storage shared between API and worker.
- **Secrets:** provider keys are plain environment variables. There is no vault or per-workspace provider credentials, so credential-backed tools are unavailable.
- **Real providers have not been exercised** in verification; only mock transports and the dev mock provider.
- The worker processes runs in-process with the engine over HTTP. There is no multi-region queue, no priority lanes, no dead-letter queue (failed runs stay inspectable in Postgres instead), and no live push to the browser: the UI polls with backoff (1.5 s growing to 10 s per run; list refresh 5–30 s only while runs are active).
- Deployments (page 19) are not orchestrated; that page labels its figures as illustrative.
- Out of scope by requirement: C402 micropayments, Cardano contracts, wallets, revenue settlement, subscriptions, workflow execution and deployment orchestration.
