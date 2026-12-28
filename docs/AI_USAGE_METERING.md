# AI usage metering (Step 7)

## Rules

- **Provider-reported only.** Token counts come from the provider's usage fields. Unreported values are stored as `NULL` and shown as "not reported". They are never stored as 0 and never estimated.
- **No invented cost.** `estimated_cost_usd` and `pricing_version` exist but stay `NULL` until verified pricing is configured. The UI shows "Cost: Not available". Cost is displayed only when both values are set.

## Per call: `execution_model_calls` (migration 0015)

There is one row per provider call: every turn of a tool loop, every retry
attempt, and the failed primary call before a fallback. The unique key
`(execution_id, call_index)` makes duplicate engine events harmless.

| Column | Notes |
|---|---|
| `provider`, `model` | what actually ran |
| `requested_provider`, `requested_model` | what the router chose |
| `fallback_reason` | set on calls made after a fallback |
| `credential_source` | `user` or `server` |
| `status`, `error_code` | `completed` / `failed` with a normalised code |
| `input_tokens`, `output_tokens`, `total_tokens` | nullable; Gemini output counts candidate plus thinking tokens |
| `duration_ms`, `provider_request_id`, `finish_reason`, `streamed` | diagnostics |
| `estimated_cost_usd`, `pricing_version` | `NULL` (no verified pricing) |

API: `GET /api/v1/executions/:executionId/model-calls`. Same visibility as the
execution itself.

## Per execution: `execution_metrics`

The Step 6 columns are kept. Migration 0015 adds `model_call_count`,
`requested_provider`, `requested_model`, `fallback_reason`, `credential_source`,
`estimated_cost_usd` and `pricing_version`.

- Execution `input_tokens` and `output_tokens` are the sums over successful calls.
- They are set only when **every** successful call reported usage; otherwise they are `NULL`.

The metrics endpoint returns:

- `tokens.reported`;
- `provider` with the requested provider, the fallback reason and the credential source;
- `modelCallCount`;
- `cost`, which is `null` unless verified pricing exists.

## Where it is shown

- **Playground and Monitoring.** The execution detail shows which model answered, whose key was used, any fallback (with its reason), a per-call table (tokens, result, time) and the metrics grid.
- **API & Integrations → AI Providers.** Shows the outcome of the last real server-key call per provider (e.g. "no credits"), without spending anything to find out.
