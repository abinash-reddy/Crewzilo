# Executions API (Step 6)

Base path `/api/v1/executions`. Every endpoint requires `Authorization: Bearer <access token>` and an active account. Responses use the standard envelope `{ success, data, meta?, message?, timestamp }`. Errors are returned as `{ success: false, error: { code, message, details? } }`.

Architecture, lifecycle, queue/worker and sandbox details: [EXECUTION_ENGINE.md](./EXECUTION_ENGINE.md).

| Method | Path | Purpose |
|---|---|---|
| POST | `/executions` | Start an execution (queued) |
| GET | `/executions` | Execution history (paginated) |
| GET | `/executions/summary` | Real counts per status + average duration |
| GET | `/executions/capabilities` | What the server can run (booleans and limits) |
| GET | `/executions/:executionId` | One execution |
| POST | `/executions/:executionId/cancel` | Cancel |
| GET | `/executions/:executionId/logs` | Logs (cursor pagination) |
| GET | `/executions/:executionId/steps` | Steps |
| GET | `/executions/:executionId/metrics` | Measured metrics |
| GET | `/executions/:executionId/artifacts` | Artifact metadata |
| GET | `/executions/:executionId/artifacts/:artifactId/download` | Artifact content (attachment) |

---

## Authorization

**Starting a run**:

1. The agent must be visible to the caller (`loadViewableAgent`). Invisible agents return `404 AGENT_NOT_FOUND`, so private agents cannot be probed.
2. Archived agents are never executable: `409 AGENT_ARCHIVED`.
3. Team (workspace) agents: the caller's effective workspace role must include the RBAC permission `executions:run` (Owner, Admin, Developer, Collaborator). Viewers get `403 EXECUTION_FORBIDDEN`.
4. Published `public`/`unlisted` agents may be run by any signed-in user (marketplace use, no payment). Their runs are recorded in the runner's personal history, not in the agent's workspace.

**Reading, cancelling and downloading** an execution is allowed for:
- the user who started it;
- team Owners/Admins of the workspace the run was recorded in.

Everyone else gets `404 EXECUTION_NOT_FOUND`.

## Version resolution

| Request | Who | Result |
|---|---|---|
| no `versionId`, agent published | anyone allowed to run it | the agent's **current published version**, `mode: "release"` |
| no `versionId`, agent not published | editors (`canEdit`) | current version, else latest draft, `mode: "test"` |
| no `versionId`, agent not published | others | `409 AGENT_NOT_PUBLISHED` |
| `versionId` of a released version, agent published | anyone allowed to run it | that version, `mode: "release"` |
| `versionId` of a draft, or agent not published | editors | that version, `mode: "test"` |
| `versionId` of a draft | non-editors | `404 VERSION_NOT_FOUND` |
| `versionId` of another agent | anyone | `404 VERSION_NOT_FOUND` |
| agent has no version | editors | `409 NO_EXECUTABLE_VERSION` |
| version lacks system prompt / provider / model | — | `422 VERSION_NOT_EXECUTABLE` (`details.missing`) |

The chosen version's system prompt, model configuration (`maxTokens` capped at 32000) and enabled tools are **frozen** into the execution at submission, so later edits to a draft don't change a queued run. That frozen config is never returned by the API.

---

## POST /executions

Headers: optional `Idempotency-Key: <8–128 chars [A-Za-z0-9._:-]>` (or the body field `idempotencyKey`; if both are sent they must match).

```json
{
  "agentId": "uuid",
  "versionId": "uuid (optional)",
  "input": { "message": "1..EXEC_MAX_INPUT_CHARS chars", "context": { "optional": "≤ 10 KB JSON" } },
  "config": { "timeoutMs": 30000, "maxSteps": 10, "maxToolCalls": 5, "maxOutputChars": 20000 },
  "idempotencyKey": "optional"
}
```

`config` values may only **lower** the server maximums.

| Status | Meaning |
|---|---|
| `202` | Queued. `data: { execution, idempotentReplay: false }` |
| `200` | Same idempotency key **and** same request → the existing execution (`idempotentReplay: true`, header `Idempotent-Replayed: true`). Concurrent duplicates create exactly one execution. |
| `400 VALIDATION_ERROR` | Body invalid (unknown fields, empty message, bad UUID, oversize context) |
| `400 INVALID_IDEMPOTENCY_KEY` / `IDEMPOTENCY_KEY_MISMATCH` | Bad key / header and body differ |
| `404 AGENT_NOT_FOUND` / `VERSION_NOT_FOUND` | See above |
| `403 EXECUTION_FORBIDDEN` | Workspace role lacks `executions:run` |
| `409 AGENT_ARCHIVED` / `AGENT_NOT_PUBLISHED` / `NO_EXECUTABLE_VERSION` | Not executable |
| `409 IDEMPOTENCY_KEY_REUSED` | Key already used for a different request (`details.executionId`) |
| `413 INPUT_TOO_LARGE` | Message longer than `EXEC_MAX_INPUT_CHARS` (`details.maxInputChars`) |
| `422 LIMIT_EXCEEDS_MAXIMUM` | `details.limits.<name> = { requested, maximum }` |
| `422 VERSION_NOT_EXECUTABLE` | Incomplete version (`details.missing`) |
| `429 EXECUTION_QUOTA_EXCEEDED` | Too many active runs; `details = { scope: "user" \| "team", active, limit }` |
| `429 EXECUTION_RATE_LIMITED` | More than `EXEC_SUBMIT_RATE_MAX` submissions (default 30) by this user in `EXEC_SUBMIT_RATE_WINDOW_MS` (default 60 s). Counted per authenticated user, before validation; `RateLimit-*` headers are included |
| `503 EXECUTION_DISABLED` | Server has no `ENGINE_INTERNAL_TOKEN` |

Submission never waits for execution. Whether a provider key is configured is decided by the engine at run time (the run fails with `PROVIDER_NOT_CONFIGURED`); use `/capabilities` to warn in advance.

### Priced agents

A run of an agent with a price answers **402 `PAYMENT_REQUIRED`** until the
request carries `payment` (`{ "method": "credits" }` or
`{ "method": "c402", "receiptId": "…" }`). The agent's own editors are never
charged. `GET /executions/:executionId/payment` returns what paid for a run.
Full rules: `docs/PAID_RUNS_AND_AGENT_TEAMS.md`.

### Execution object

```json
{
  "id": "uuid",
  "status": "queued | pending | running | completed | failed | cancelled | timed_out",
  "mode": "release | test",
  "executionType": "agent_chat",
  "triggerSource": "playground",
  "agent": { "id": "uuid", "name": "Helper" },
  "version": { "id": "uuid", "versionNumber": "1.0.0" },
  "startedBy": { "id": "uuid", "username": "ada" },
  "workspace": { "id": "uuid", "name": "Core" },
  "input": { "message": "…" },
  "output": {
    "text": "…", "format": "markdown", "truncated": false,
    "provider": { "name": "anthropic", "model": "…", "simulated": false },
    "unavailableTools": ["web-search"]
  },
  "error": { "code": "PROVIDER_NOT_CONFIGURED", "message": "…", "details": null },
  "limits": { "timeoutMs": 60000, "maxSteps": 20, "maxToolCalls": 10, "maxOutputChars": 50000 },
  "attempts": 1, "maxAttempts": 3, "cancelRequested": false,
  "stepCount": 3, "toolCallCount": 0,
  "durationMs": 812, "queueWaitMs": 40,
  "createdAt": "…", "startedAt": "…", "completedAt": "…", "updatedAt": "…"
}
```

`output` is set only for `completed`, and `error` only for failed, cancelled and timed-out runs. `provider.simulated: true` marks the development mock provider; it is not a real model response.

## GET /executions

Query:
- `page` (default 1)
- `limit` (1–100, default 20)
- `status` (comma-separated statuses)
- `agentId`
- `workspaceId`

Visibility: by default, the caller's own runs. With `workspaceId`, team Owners/Admins see **every** run recorded in that workspace; other members still see only their own. `meta.scope` is `"own"` or `"workspace"`. Results are sorted newest first.

## GET /executions/summary

Optional `workspaceId`, same visibility rule. Returns `{ scope, total, byStatus: { completed: 3, … }, averageDurationMs }`. Only real counts and durations: no revenue, cost or token figures.

## GET /executions/capabilities

```json
{
  "executionEnabled": true,
  "engineReachable": true,
  "supportedExecutionTypes": ["agent_chat"],
  "supportedTools": ["calculator"],
  "providers": { "openai": false, "anthropic": true, "gemini": false },
  "providerMode": "live | mock | null",
  "limits": { "maxConcurrentPerUser": 3, "maxConcurrentPerTeam": 10, "defaultTimeoutMs": 60000,
              "maxTimeoutMs": 120000, "maxInputChars": 20000, "maxOutputChars": 50000,
              "maxSteps": 20, "maxToolCalls": 10 }
}
```

Provider entries are booleans only; keys are never exposed.

## POST /executions/:executionId/cancel

| Status | Meaning |
|---|---|
| `200` `outcome: "cancelled"` | Was queued; now `cancelled` and will never start |
| `202` `outcome: "requested"` | Was pending/running; the worker and engine are signalled. Poll until terminal. |
| `409 EXECUTION_ALREADY_FINISHED` | Already terminal |
| `404 EXECUTION_NOT_FOUND` | Not visible to the caller |

## GET /executions/:executionId/logs

Query:
- `afterSeq` (cursor, default 0)
- `limit` (1–500, default 200)

Returns `{ logs: [{ id, seq, level, event, message, metadata, stepId, loggedAt }], nextAfterSeq, hasMore, executionStatus }`. To follow a live run, pass the last `nextAfterSeq`. Messages and metadata are redacted before storage.

## GET /executions/:executionId/steps

`{ steps: [{ id, index, name, type: validation|llm|tool|output, status, startedAt, completedAt, durationMs, metadata, error }] }`

## GET /executions/:executionId/metrics

```json
{ "metrics": {
  "durationMs": 812, "queueWaitMs": 40, "engineLatencyMs": 700,
  "inputSizeBytes": 33, "outputSizeBytes": 120, "stepCount": 3, "toolCallCount": 0,
  "tokens": { "input": null, "output": null, "total": null, "reported": false },
  "provider": { "name": "anthropic", "model": "…", "simulated": false },
  "cpuMs": null, "memoryMb": null, "cost": null } }
```

Tokens are filled only when the provider reported them. CPU, memory and cost are not measured.

## Artifacts

- `GET …/artifacts` returns `{ artifacts: [{ id, filename, mimeType, sizeBytes, checksumSha256, expiresAt, createdAt, downloadPath }] }`. There is no storage path or reference.
- `GET …/artifacts/:artifactId/download` returns the file with:
  - `Content-Disposition: attachment`
  - `X-Content-Type-Options: nosniff`
  - `Content-Security-Policy: default-src 'none'; sandbox`
  - `Cache-Control: private, no-store`
- Download errors: `404 ARTIFACT_NOT_FOUND`, `410 ARTIFACT_EXPIRED` / `ARTIFACT_UNAVAILABLE`.
- Only text types are stored (`text/plain`, `text/markdown`, `application/json`, `text/csv`, ≤ 1 MB). Storage is the local development adapter (see EXECUTION_ENGINE.md §8).

## Queue health in GET /health

`GET /api/v1/health` (public) reports `dependencies.executionQueue = { "status": "up" | "degraded" | "down", "reason": string | null }`. It carries no counts or ids. The rules and the operator command (`npm run queue:status`) are in [EXECUTION_ENGINE.md](./EXECUTION_ENGINE.md#queue-health).
