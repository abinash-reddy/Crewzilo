# AI provider configuration (Step 7)

## Three credential modes, kept separate

| Mode | Where | Who sets it | Used when |
|---|---|---|---|
| **Server-managed** | `ai-engine/.env`: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `NVIDIA_API_KEY` | operator | the runner has no own key for the provider |
| **User-managed** | `ai_provider_credentials` (encrypted), via API & Integrations → AI Providers | each user, for their own runs | always first for that user's runs |
| **Mock** | `ENGINE_PROVIDER_MODE=mock` (alias `AI_PROVIDER_MODE`) | operator, development/test only | never in production (refused); every output is labelled as mock |

There is **no silent fallback from live to mock**. A live engine without keys
returns `PROVIDER_NOT_CONFIGURED`.

## Credential resolution order (per run, per provider)

1. The runner's own saved key for that provider, unless it was rejected at its last check. Reported as `credentialSource: "user"`.
2. The server-managed key. Reported as `credentialSource: "server"`.
3. Neither: `PROVIDER_NOT_CONFIGURED`. With a fallback configured, the run continues on the fallback, which resolves its credential the same way.

A user's key is only ever used for runs that user starts. It is never used for
other people's runs of the same agent.

## Environment variables

**AI engine** (`ai-engine/.env`, git-ignored):

| Variable | Default | Meaning |
|---|---|---|
| `ENGINE_PROVIDER_MODE` / `AI_PROVIDER_MODE` | `live` | `live` or `mock` |
| `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `NVIDIA_API_KEY` | empty | server-managed keys; empty disables the provider |
| `ENGINE_PROVIDER_TIMEOUT_S` | 60 | per provider request |
| `ENGINE_PROVIDER_MAX_RETRIES` | 2 | 429/5xx/connect only |
| `ENGINE_PROVIDER_RETRY_CAP_S` | 8 | maximum backoff per retry |

**Backend** (`backend/.env`, git-ignored):

| Variable | Default | Meaning |
|---|---|---|
| `AI_CREDENTIAL_ENCRYPTION_KEY` | empty | 32 bytes, base64 or 64 hex characters. **Empty disables saving user keys (503 `CREDENTIAL_STORAGE_DISABLED`). There is no built-in fallback key.** |
| `AI_CREDENTIAL_KEY_VERSION` | 1 | stored with each record; bump it when rotating |
| `AI_DEFAULT_PROVIDER`, `AI_DEFAULT_MODEL` | empty | used only when a version has no model |
| `AI_FALLBACK_PROVIDER`, `AI_FALLBACK_MODEL` | empty | visible fallback; empty turns it off |

Generate a master key:
`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.

**Rotating the master key:**

1. Set a new key and increment `AI_CREDENTIAL_KEY_VERSION`.
2. Credentials saved under the old version return `CREDENTIAL_KEY_ROTATED` (409) when checked, and are skipped at dispatch.
3. Users re-save them.

Only one key version is loaded at a time.

> Windows note: a process environment variable overrides `.env`. A stale
> User-level `OPENAI_API_KEY` in Windows will replace the one in
> `ai-engine/.env`. Remove it, or start the engine with `env -u OPENAI_API_KEY …`.

## Supported providers and curated models

These were verified on 2026-12-18 with this deployment's keys. Context windows
are taken live from the provider's models API, and are "unknown" when the
provider does not report them.

| Provider | Curated models | Generation verified through our adapter | Tools |
|---|---|---|---|
| Gemini | gemini-2.5-flash, gemini-2.5-pro, gemini-2.5-flash-lite | gemini-2.5-flash (text, streaming, calculator tool) | yes |
| OpenAI | gpt-4o, gpt-4o-mini, gpt-4.1, gpt-4.1-mini | no: the account had no credits (`PROVIDER_QUOTA_EXHAUSTED`) | yes |
| Anthropic | claude-opus-5-5, claude-sonnet-5-5, claude-haiku-5-5 | no: the account had no credits (`PROVIDER_QUOTA_EXHAUSTED`) | yes |
| NVIDIA | nvidia/nemotron-3.5-lightning-30b-a3b | yes (it is a reasoning model, so a small max-tokens budget can return no text; the run logs `empty_completion`) | no |

`GET /api/v1/ai/models?scope=all` also lists every model the provider exposes,
flagged `curated: false` (not tested here).

## API

| Method and path | Purpose |
|---|---|
| `GET /api/v1/ai/providers` | provider status (server key, last real call, user key present), fallback, storage enabled |
| `GET /api/v1/ai/models[?provider=&scope=curated\|all]` | models with provider-reported limits; `pricing` is always `null` |
| `GET /api/v1/ai/providers/:providerId/models` | same, for one provider |
| `GET /api/v1/ai/providers/:providerId/status[?refresh=true]` | one provider; `refresh` re-lists models (rate limited) |
| `POST /api/v1/ai/credentials` | `{provider, apiKey, label?}` → 201, masked, checked immediately; 409 if one exists |
| `GET /api/v1/ai/credentials` | the caller's own credentials (masked) |
| `PATCH /api/v1/ai/credentials/:credentialId` | `{apiKey?, label?}`; a new key is re-checked |
| `DELETE /api/v1/ai/credentials/:credentialId` | remove |
| `POST /api/v1/ai/credentials/:credentialId/validate` | re-check by listing models (not billable) |

All of these require sign-in. Credential routes return 404 for other users'
records. Writes, checks and refreshes share a per-user limit
(`AI_PROVIDER_CALL_RATE_MAX`, default 20 per minute).

## Real smoke test (opt-in, spends tokens)

```bash
cd ai-engine && .venv/Scripts/python -m scripts.smoke_providers            # gemini + nvidia
cd ai-engine && .venv/Scripts/python -m scripts.smoke_providers --fallback # + anthropic/openai -> gemini
```

It prints provider status and outcomes only, never keys or response text. It
is not part of `pytest`.
