# Phase 5 Report — Tools, MCP & Integrations

## What was built
- **Migration `0018_tools_mcp_oauth.sql`**:
  - Added `mcp_servers` (streamable HTTP URL, encrypted auth header, per-server `allowed_tools` allowlist), `oauth_connections` (AES-256-GCM encrypted access/refresh tokens), and `tool_call_logs` (redacted tool call audit trail).
- **AI Engine Built-in Tools (`ai-engine/app/tools/registry.py`)**:
  - Added `http_request` with SSRF protection (blocks `localhost`, `.local`, `.internal`, private/loopback/link-local/multicast IPs both pre-DNS and post-DNS resolution, enforces optional `allowedDomains`, 10s timeout, 1 MB response cap, `follow_redirects=False`).
  - Added `json_transform` (dot-path / array-index JSON extraction).
  - Kept `calculator` registered.
- **API Keys Module (`backend/src/modules/api-keys/apiKeys.routes.ts`)**:
  - Protected by `requireAuth`, `requireActiveAccount`, and `requirePermission('api_keys:manage')`.
  - Generates `af_live_...` / `af_dev_...` keys, returns plaintext **once**, stores SHA-256 `key_hash` + `api_key_scopes`, supports listing masked prefixes, revoking, and deleting.
- **Integrations, Webhooks & MCP Module (`backend/src/modules/integrations/integrations.routes.ts`)**:
  - `GET /tools`, `GET /tool-logs`
  - `GET/POST/DELETE /webhooks`, `GET /webhooks/:id/deliveries` (SSRF-checked target URLs, HMAC signing secrets)
  - `GET/POST/DELETE /mcp`, `POST /mcp/:id/discover` (SSRF-checked server URLs, AES-256-GCM encrypted auth headers, JSON-RPC `tools/list` discovery)
  - `GET/POST/DELETE /oauth` (AES-256-GCM encrypted access/refresh tokens)

## Files changed
- `infrastructure/database/migrations/0018_tools_mcp_oauth.sql`
- `backend/src/modules/api-keys/apiKeys.routes.ts`
- `backend/src/modules/integrations/integrations.routes.ts`
- `backend/src/routes/v1/index.ts`
- `backend/tests/integrations-and-keys.test.ts`
- `backend/tests/database-schema.test.ts`
- `ai-engine/app/tools/registry.py`
- `ai-engine/tests/test_tools_phase5.py`

## Migrations added
- `0018_tools_mcp_oauth.sql`

## Endpoints added or changed
- `GET /api/v1/api-keys`, `POST /api/v1/api-keys`, `PATCH /api/v1/api-keys/:keyId/revoke`, `DELETE /api/v1/api-keys/:keyId`
- `GET /api/v1/integrations/tools`, `GET /api/v1/integrations/tool-logs`
- `GET /api/v1/integrations/webhooks`, `POST /api/v1/integrations/webhooks`, `GET /api/v1/integrations/webhooks/:id/deliveries`, `DELETE /api/v1/integrations/webhooks/:id`
- `GET /api/v1/integrations/mcp`, `POST /api/v1/integrations/mcp`, `POST /api/v1/integrations/mcp/:id/discover`, `DELETE /api/v1/integrations/mcp/:id`
- `GET /api/v1/integrations/oauth`, `POST /api/v1/integrations/oauth`, `DELETE /api/v1/integrations/oauth/:id`

## Tests run with exact counts and commands
- `npm run check`: exit `0`
  - Web lint (`oxlint`): 0 errors (23 warnings)
  - Web typecheck (`tsc --noEmit`): 0 errors
  - Web unit tests: 55/55 passed
  - API typecheck (`tsc --noEmit`): 0 errors
  - API unit & integration tests: 76/76 passed (including `integrations-and-keys.test.ts` 2/2)
  - Engine pytest: 64/64 passed (including `test_tools_phase5.py` 2/2)

## What is still mocked or missing
- Live OAuth provider redirect callbacks (GitHub/Slack/Google) require provider OAuth client IDs/secrets; token storage & encryption are implemented.

## Known risks
- None blocking Phase 6.

## Env variables added
- None

## Next recommended step
- Proceed to Phase 6 — Ledger, pricing & subscriptions (double-entry ledger in integers, holds, server quotes, pricing models, entitlements, admin grant-credits).
