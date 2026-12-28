# AI provider architecture (Step 7)

How a run reaches a model provider, which component decides what, and where
each guarantee is enforced.

## Components

| Layer | Path | Responsibility |
|---|---|---|
| Model registry | `backend/src/modules/ai/ai.registry.ts` | Supported providers, curated models, studio-name → native-id mapping. Verified facts only. |
| ModelRouter | `backend/src/modules/ai/ai.modelRouter.ts` | Picks provider + model for a run, checks support, tools, credentials and availability, attaches the configured fallback. |
| Catalog / credentials API | `backend/src/modules/ai/ai.{routes,service,repository,crypto,dto,validator}.ts` | `/api/v1/ai/*`. Encrypted user keys (AES-256-GCM). |
| Worker | `backend/src/modules/executions/executions.processor.ts` | Adds `routing` and the runner's decrypted keys to the engine payload at dispatch. Persists `model_call` events, publishes `delta` events. |
| Stream | `backend/src/modules/executions/executions.stream.ts` + `GET /executions/:id/stream` | Redis pub/sub plus a replay list; SSE to the browser. |
| Engine adapters | `ai-engine/app/providers/{openai,anthropic,gemini}_adapter.py` | One adapter per API: OpenAI (and NVIDIA, which is OpenAI-compatible), Anthropic, Gemini. Normalised request, response, usage and errors. Streaming. |
| Engine runner | `ai-engine/app/execution/runner.py` | Tool loop, bounded retries, visible fallback, per-call `model_call` events. |
| Engine catalog | `ai-engine/app/providers/catalog.py` | Lists models with the server keys (not billable), cached for 10 minutes. Remembers the last real call's outcome per provider. |

```
Browser ──POST /executions──► API ──ModelRouter──► run_config.routing (no secrets) ──► Redis queue
                                                                                         │
Browser ◄──SSE /executions/:id/stream── API ◄──Redis pub/sub (delta, model_call)── Worker ◄┘
                                                                     │ payload: routing + runner's keys
                                                                     ▼
                                                             Engine runner ──► provider adapter ──► provider API
```

## Normalised contract

Every adapter returns a `ProviderResponse`:

- `text` and `tool_calls`;
- `usage` with `input_tokens`, `output_tokens` and `total_tokens`, each `None` when the provider did not report it;
- `finish_reason`, `request_id`, `duration_ms` and `streamed`;
- `raw_assistant`, the provider's own assistant block, replayed on the next turn (needed for Gemini thought signatures and Anthropic thinking blocks).

Failures raise `ProviderError(code, message, retryable, fallback_safe, retry_after_s)`.
`status_error()` classifies the HTTP status and body without echoing the body.

| Code | Typical cause | Retried | Fallback allowed |
|---|---|---|---|
| `PROVIDER_NOT_CONFIGURED` | no key for the provider | no | yes |
| `PROVIDER_AUTHENTICATION_FAILED` | 401/403, rejected key | no | yes |
| `PROVIDER_QUOTA_EXHAUSTED` | 402, "credit balance", "insufficient_quota" | no | yes |
| `MODEL_NOT_AVAILABLE` | 404, model not offered to the account | no | yes (at run time only) |
| `PROVIDER_RATE_LIMITED` | 429 | yes (bounded, honours Retry-After) | yes, after retries |
| `PROVIDER_UNAVAILABLE` | 5xx, connection refused | yes (bounded) | yes, after retries |
| `PROVIDER_TIMEOUT` | no response within `ENGINE_PROVIDER_TIMEOUT_S` | **no** | **no** |
| `STREAM_INTERRUPTED` | stream broke, or ended without a finish reason, after data started | once, asking for the whole answer without streaming | **no** |
| `INVALID_MODEL_PARAMETERS` | 400/422 | no | no |
| `MODEL_CONTEXT_LIMIT_EXCEEDED` | context-length markers | no | no |
| `PROVIDER_REQUEST_FAILED` | anything else | no | no |

`INVALID_PROVIDER_CREDENTIAL` (malformed key) is rejected at the API with
validation errors. `USAGE_UNAVAILABLE` is not raised: missing usage is stored as
`null` and shown as "not reported".

**Never duplicate a billable request.** A timeout or a broken stream may already
have been billed, so neither is retried nor sent to the fallback. Retries apply
only to 429/5xx/connect errors, which the provider did not process.

## ModelRouter

Order: an authorised override, then the agent version's `modelConfig`, then
`AI_DEFAULT_PROVIDER`/`AI_DEFAULT_MODEL`. It runs at submission:

1. Unknown provider (e.g. "Local Model") or malformed model id: 422 `MODEL_NOT_AVAILABLE`.
2. Agent has tools and the provider has no tool support on this platform (NVIDIA): 422 `MODEL_NOT_AVAILABLE`.
3. The provider lists its models and the model is not among them: 422 `MODEL_NOT_AVAILABLE`. The router **never** substitutes another model for this.
4. No usable credential (no user key; server key missing or rejected):
   - if the configured fallback is usable, the run is accepted and the engine falls back visibly;
   - otherwise 422 `PROVIDER_NOT_CONFIGURED` or `PROVIDER_AUTHENTICATION_FAILED`.
5. The engine is unreachable (no catalog): availability is checked at run time instead.

Overrides (`POST /executions` with `model: {provider, model}`) are allowed for
agent editors, or for anyone when the version's `modelConfig.allowModelOverride`
is `true`. Otherwise the API returns 403 `MODEL_OVERRIDE_FORBIDDEN`.

## Fallback

The fallback is enabled when `AI_FALLBACK_PROVIDER` and `AI_FALLBACK_MODEL` are
set (this deployment uses `gemini` and `gemini-2.5-flash`). It is attached when
it differs from the primary, is itself usable, and supports the agent's tools.

`AI_SECOND_FALLBACK_PROVIDER` and `AI_SECOND_FALLBACK_MODEL` add a second backup
under the same rules, used when the first one also fails (for example Groq when
both Gemini models are over their free limit).

Each model gets one turn per run, and the run stays on the one that works.
The engine switches only on a `fallback_safe` error. With a backup available it
does not wait longer than 2.5 s for a rate limit
(`ENGINE_PROVIDER_WAIT_BEFORE_FALLBACK_S`), and with the platform's own keys it
also switches after 20 s without any data (`ENGINE_PROVIDER_SILENCE_S`).

An answer whose stream ended early is asked for once more in full; an empty
answer ends the run as `EMPTY_ANSWER`, which is not charged. Every switch is visible in four places:

- a WARN `provider_fallback` log;
- `result.provider.fallback` (from, to, reason);
- `execution_metrics.fallback_reason`;
- the failed call's row in `execution_model_calls`.

## Security

- Provider endpoints are hard-coded in the adapters. No user-supplied URLs are accepted.
- Server keys live only in the engine environment (`ai-engine/.env`).
- User keys:
  - are encrypted with AES-256-GCM, with additional authenticated data binding the owner and provider;
  - are decrypted only by the worker at dispatch;
  - travel only over the internal token-protected channel;
  - are redacted in the engine by a per-run context variable;
  - are never written to `run_config`, logs or responses.
- Credential endpoints are owner-scoped. Other users get 404.
- Create, replace and delete are written to `audit_logs`, with the provider only (never the key).
- See [AI_PROVIDER_CONFIGURATION.md](AI_PROVIDER_CONFIGURATION.md) for the
  credential-resolution order, and [AI_STREAMING.md](AI_STREAMING.md) and
  [AI_USAGE_METERING.md](AI_USAGE_METERING.md) for streaming and usage.
