# AI streaming (Step 7)

Model output streams provider → engine → worker → Redis → API → browser.
PostgreSQL still holds the final output, so streaming is best effort: a lost
delta never loses data.

## Engine → worker

When `routing.stream` is true, adapters use the provider's streaming API:

| Provider | Streaming API |
|---|---|
| OpenAI and NVIDIA | `stream: true` with `stream_options.include_usage` |
| Anthropic | SSE `content_block_delta` events |
| Gemini | `streamGenerateContent?alt=sse` |

The engine emits NDJSON `{"type":"delta","callIndex":n,"text":"…"}` events
(redacted) and a `model_call` event per provider call.

## Worker → Redis

- `delta` and `model_call` events are RPUSHed to `<queue>:stream:<id>:buf` (1-hour TTL, capped at 20,000 events).
- Each one is also published on `<queue>:stream:<id>` together with its list index.
- `model_call` is published only when it was newly stored, so a duplicate engine event never reaches the stream twice.

## API → browser: `GET /api/v1/executions/:executionId/stream`

`text/event-stream`. Requires a bearer token. The browser client uses `fetch`
streaming, not `EventSource`, so the token stays out of the URL. It uses the
same visibility rule as `GET /executions/:id`: 404 for others, before any
stream bytes are sent.

| Event | Data |
|---|---|
| `snapshot` | `{execution}` when the stream opens |
| `delta` | `{callIndex, text}`; buffered deltas are replayed first for late joiners |
| `model_call` | `{call}`: provider, model, usage (nullable), fallback reason |
| `log` | a new execution log line |
| `status` | `{execution}` after a status change |
| `notice` | `{code: "STREAM_INTERRUPTED", message}` when live output is unavailable |
| `done` | `{execution}`, the final state; **sent exactly once**, then the stream closes |

**Exactly-once replay.** The API subscribes first, then reads the list. Live
messages with an index lower than the list length it read are dropped.
`RPUSH` and `LRANGE` are atomic, so every event arrives once, in order,
whenever the client connects.

**Heartbeat.** A `: heartbeat` comment is sent every 15 s.

**Disconnects.** Closing the stream (tab closed, navigation) only stops
listening. **It never cancels the run.** Use `POST /executions/:id/cancel` to
cancel.

**Upper bound.** The stream closes after `EXEC_MAX_TIMEOUT_MS + EXECUTION_ENGINE_GRACE_MS + 60 s`.

**Redis unavailable.** The client gets a `notice` event; status, logs and
`done` still come from PostgreSQL polling (1 s).

## Frontend

`executionsApi.stream()` parses the stream. The Playground run store applies
`delta` and `model_call` events only to the current run, deduplicates calls,
and never moves a finished run back to an active status. Polling continues
alongside the stream, so steps and logs stay current even without it.
