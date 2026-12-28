import crypto from 'node:crypto'
import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { z } from 'zod'
import { dbPool } from '../../config/database.js'
import { requireActiveAccount, requireAuth } from '../../middleware/auth.middleware.js'
import { validateRequest } from '../../middleware/validate.js'
import { AppError, sendSuccess } from '../../utils/apiResponse.js'
import { credentialStorageEnabled, decryptSecret, encryptSecret } from '../ai/ai.crypto.js'
import { assertSafeHttpUrl } from '../workflows/workflows.executor.js'

const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }

const BUILTIN_TOOLS = [
  {
    key: 'http_request',
    name: 'HTTP Request',
    description: 'Fetch a public HTTPS/HTTP endpoint with domain allowlist, private IP blocking, 10s timeout, and 1 MB limit.',
    parameters: {
      type: 'object',
      properties: {
        url: { type: 'string', format: 'uri' },
        method: { type: 'string', enum: ['GET', 'POST'] },
        allowedDomains: { type: 'array', items: { type: 'string' } },
      },
      required: ['url'],
    },
  },
  {
    key: 'json_transform',
    name: 'JSON Transform',
    description: 'Extract or project fields from JSON payloads using dot-separated paths.',
    parameters: {
      type: 'object',
      properties: {
        data: { type: 'object' },
        path: { type: 'string' },
      },
      required: ['data', 'path'],
    },
  },
  {
    key: 'calculator',
    name: 'Calculator',
    description: 'Safely evaluate arithmetic expressions.',
    parameters: {
      type: 'object',
      properties: { expression: { type: 'string' } },
      required: ['expression'],
    },
  },
]

const createWebhookSchema = z
  .object({
    targetUrl: z.string().url().max(500),
    eventTypes: z.array(z.string().trim().min(1).max(80)).min(1).max(20),
  })
  .strict()

const createMcpSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    serverUrl: z.string().url().max(500),
    authHeader: z.string().min(4).max(512).optional(),
    allowedTools: z.array(z.string().trim().min(1).max(120)).max(50).default([]),
  })
  .strict()

const saveOAuthSchema = z
  .object({
    provider: z.string().trim().min(2).max(48),
    accountLabel: z.string().trim().max(160).optional(),
    accessToken: z.string().min(4).max(2048),
    refreshToken: z.string().min(4).max(2048).optional(),
    scopes: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
    expiresAt: z.string().datetime().optional().nullable(),
  })
  .strict()

const idParamsSchema = z.object({ id: z.string().uuid() })

export const integrationsRouter = Router()
integrationsRouter.use(requireAuth, requireActiveAccount)
integrationsRouter.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store')
  next()
})

// --- Built-in tools & redacted tool call logs ---
integrationsRouter.get(
  '/tools',
  handle(async (_req, res) => {
    sendSuccess(res, { tools: BUILTIN_TOOLS })
  })
)

integrationsRouter.get(
  '/tool-logs',
  handle(async (req, res) => {
    const logs = await dbPool.query(
      `SELECT id, execution_id, tool_key, redacted_arguments, status, duration_ms, error_code, created_at
       FROM tool_call_logs
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 100`,
      [req.user!.id]
    )
    sendSuccess(res, { logs: logs.rows })
  })
)

// --- Webhooks ---
integrationsRouter.get(
  '/webhooks',
  handle(async (req, res) => {
    const rows = await dbPool.query(
      `SELECT id, target_url, event_types, is_active, created_at, updated_at
       FROM webhooks WHERE user_id = $1 ORDER BY created_at DESC`,
      [req.user!.id]
    )
    sendSuccess(res, { webhooks: rows.rows })
  })
)

integrationsRouter.post(
  '/webhooks',
  validateRequest({ body: createWebhookSchema }),
  handle(async (req, res) => {
    try {
      await assertSafeHttpUrl(req.body.targetUrl)
    } catch (err) {
      throw new AppError(
        err instanceof Error ? err.message : 'Invalid webhook target URL',
        422,
        'UNSAFE_WEBHOOK_URL'
      )
    }
    const secret = `af_whsec_${crypto.randomBytes(24).toString('hex')}`
    const secretHash = crypto.createHash('sha256').update(secret).digest('hex')
    const ins = await dbPool.query(
      `INSERT INTO webhooks (user_id, target_url, event_types, secret_ref)
       VALUES ($1, $2, $3::text[], $4)
       RETURNING id, target_url, event_types, is_active, created_at`,
      [req.user!.id, req.body.targetUrl, req.body.eventTypes, secretHash]
    )
    sendSuccess(res, { webhook: ins.rows[0], signingSecret: secret }, 201, 'Webhook created')
  })
)

integrationsRouter.get(
  '/webhooks/:id/deliveries',
  validateRequest({ params: idParamsSchema }),
  handle(async (req, res) => {
    const own = await dbPool.query('SELECT id FROM webhooks WHERE id = $1 AND user_id = $2', [
      String(req.params.id),
      req.user!.id,
    ])
    if (!own.rows[0]) throw new AppError('Webhook not found', 404, 'WEBHOOK_NOT_FOUND')
    const logs = await dbPool.query(
      'SELECT * FROM webhook_delivery_logs WHERE webhook_id = $1 ORDER BY delivered_at DESC LIMIT 50',
      [String(req.params.id)]
    )
    sendSuccess(res, { deliveries: logs.rows })
  })
)

integrationsRouter.delete(
  '/webhooks/:id',
  validateRequest({ params: idParamsSchema }),
  handle(async (req, res) => {
    const del = await dbPool.query('DELETE FROM webhooks WHERE id = $1 AND user_id = $2', [
      String(req.params.id),
      req.user!.id,
    ])
    if ((del.rowCount ?? 0) === 0) throw new AppError('Webhook not found', 404, 'WEBHOOK_NOT_FOUND')
    sendSuccess(res, { id: String(req.params.id), deleted: true })
  })
)

// --- MCP Servers ---
integrationsRouter.get(
  '/mcp',
  handle(async (req, res) => {
    const rows = await dbPool.query(
      `SELECT id, name, server_url, allowed_tools, is_active, last_checked_at, created_at
       FROM mcp_servers WHERE user_id = $1 ORDER BY created_at DESC`,
      [req.user!.id]
    )
    sendSuccess(res, { servers: rows.rows })
  })
)

integrationsRouter.post(
  '/mcp',
  validateRequest({ body: createMcpSchema }),
  handle(async (req, res) => {
    try {
      await assertSafeHttpUrl(req.body.serverUrl)
    } catch (err) {
      throw new AppError(
        err instanceof Error ? err.message : 'Invalid MCP server URL',
        422,
        'UNSAFE_MCP_URL'
      )
    }
    let enc: { ciphertext: string; iv: string; authTag: string; keyVersion: number } | null = null
    if (req.body.authHeader) {
      enc = encryptSecret(req.body.authHeader, req.user!.id, 'mcp')
    }
    const ins = await dbPool.query(
      `INSERT INTO mcp_servers (
         user_id, name, server_url, auth_ciphertext, auth_iv, auth_tag, key_version, allowed_tools
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::text[])
       RETURNING id, name, server_url, allowed_tools, is_active, created_at`,
      [
        req.user!.id,
        req.body.name,
        req.body.serverUrl,
        enc?.ciphertext ?? null,
        enc?.iv ?? null,
        enc?.authTag ?? null,
        enc?.keyVersion ?? null,
        req.body.allowedTools,
      ]
    )
    sendSuccess(res, { server: ins.rows[0] }, 201, 'MCP server registered')
  })
)

integrationsRouter.post(
  '/mcp/:id/discover',
  validateRequest({ params: idParamsSchema }),
  handle(async (req, res) => {
    const rowRes = await dbPool.query<{
      id: string
      server_url: string
      auth_ciphertext: string | null
      auth_iv: string | null
      auth_tag: string | null
      key_version: number | null
      allowed_tools: string[]
    }>('SELECT * FROM mcp_servers WHERE id = $1 AND user_id = $2', [
      String(req.params.id),
      req.user!.id,
    ])
    const srv = rowRes.rows[0]
    if (!srv) throw new AppError('MCP server not found', 404, 'MCP_NOT_FOUND')

    await assertSafeHttpUrl(srv.server_url)
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (srv.auth_ciphertext && srv.auth_iv && srv.auth_tag && srv.key_version && credentialStorageEnabled()) {
      headers.Authorization = decryptSecret(
        {
          ciphertext: srv.auth_ciphertext,
          iv: srv.auth_iv,
          authTag: srv.auth_tag,
          keyVersion: srv.key_version,
        },
        req.user!.id,
        'mcp'
      )
    }

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 10_000)
    try {
      const rpcRes = await fetch(srv.server_url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
        signal: controller.signal,
      })
      const json = (await rpcRes.json()) as { result?: { tools?: Array<{ name: string; description?: string }> } }
      const tools = json.result?.tools ?? []
      await dbPool.query('UPDATE mcp_servers SET last_checked_at = (NOW() AT TIME ZONE \'UTC\') WHERE id = $1', [
        srv.id,
      ])
      sendSuccess(res, { tools, allowedTools: srv.allowed_tools })
    } catch (err) {
      throw new AppError(
        `MCP discovery failed: ${err instanceof Error ? err.message : 'unreachable'}`,
        502,
        'MCP_DISCOVERY_FAILED'
      )
    } finally {
      clearTimeout(timer)
    }
  })
)

integrationsRouter.delete(
  '/mcp/:id',
  validateRequest({ params: idParamsSchema }),
  handle(async (req, res) => {
    const del = await dbPool.query('DELETE FROM mcp_servers WHERE id = $1 AND user_id = $2', [
      String(req.params.id),
      req.user!.id,
    ])
    if ((del.rowCount ?? 0) === 0) throw new AppError('MCP server not found', 404, 'MCP_NOT_FOUND')
    sendSuccess(res, { id: String(req.params.id), deleted: true })
  })
)

// --- OAuth Connections (encrypted tokens) ---
integrationsRouter.get(
  '/oauth',
  handle(async (req, res) => {
    const rows = await dbPool.query(
      `SELECT id, provider, account_label, scopes, expires_at, created_at, updated_at
       FROM oauth_connections WHERE user_id = $1 ORDER BY provider`,
      [req.user!.id]
    )
    sendSuccess(res, { connections: rows.rows })
  })
)

integrationsRouter.post(
  '/oauth',
  validateRequest({ body: saveOAuthSchema }),
  handle(async (req, res) => {
    const accessEnc = encryptSecret(req.body.accessToken, req.user!.id, `oauth:${req.body.provider}`)
    const refreshEnc = req.body.refreshToken
      ? encryptSecret(req.body.refreshToken, req.user!.id, `oauth:${req.body.provider}:refresh`)
      : null
    const ins = await dbPool.query(
      `INSERT INTO oauth_connections (
         user_id, provider, account_label, access_ciphertext, refresh_ciphertext,
         iv, auth_tag, key_version, scopes, expires_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::text[], $10)
       ON CONFLICT (user_id, provider) DO UPDATE SET
         account_label = EXCLUDED.account_label,
         access_ciphertext = EXCLUDED.access_ciphertext,
         refresh_ciphertext = EXCLUDED.refresh_ciphertext,
         iv = EXCLUDED.iv,
         auth_tag = EXCLUDED.auth_tag,
         key_version = EXCLUDED.key_version,
         scopes = EXCLUDED.scopes,
         expires_at = EXCLUDED.expires_at,
         updated_at = (NOW() AT TIME ZONE 'UTC')
       RETURNING id, provider, account_label, scopes, expires_at, created_at, updated_at`,
      [
        req.user!.id,
        req.body.provider,
        req.body.accountLabel ?? null,
        accessEnc.ciphertext,
        refreshEnc?.ciphertext ?? null,
        accessEnc.iv,
        accessEnc.authTag,
        accessEnc.keyVersion,
        req.body.scopes,
        req.body.expiresAt ?? null,
      ]
    )
    sendSuccess(res, { connection: ins.rows[0] }, 201, 'OAuth connection saved')
  })
)

integrationsRouter.delete(
  '/oauth/:id',
  validateRequest({ params: idParamsSchema }),
  handle(async (req, res) => {
    const del = await dbPool.query('DELETE FROM oauth_connections WHERE id = $1 AND user_id = $2', [
      String(req.params.id),
      req.user!.id,
    ])
    if ((del.rowCount ?? 0) === 0) throw new AppError('OAuth connection not found', 404, 'OAUTH_NOT_FOUND')
    sendSuccess(res, { id: String(req.params.id), deleted: true })
  })
)
