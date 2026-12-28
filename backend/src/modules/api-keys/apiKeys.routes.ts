import crypto from 'node:crypto'
import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { z } from 'zod'
import { dbPool, withTransaction } from '../../config/database.js'
import { requireActiveAccount, requireAuth, requirePermission } from '../../middleware/auth.middleware.js'
import { validateRequest } from '../../middleware/validate.js'
import { auditService } from '../../services/audit.service.js'
import { AppError, sendSuccess } from '../../utils/apiResponse.js'

const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }

const createKeySchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    environment: z.enum(['production', 'development', 'testing']).default('development'),
    scopes: z.array(z.string().trim().min(1).max(64)).max(20).default(['agents:read', 'executions:run']),
    expiresAt: z.string().datetime().optional().nullable(),
  })
  .strict()

const keyIdParamsSchema = z.object({ keyId: z.string().uuid() })

function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex')
}

export const apiKeysRouter = Router()
apiKeysRouter.use(requireAuth, requireActiveAccount, requirePermission('api_keys:manage'))
apiKeysRouter.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store')
  next()
})

apiKeysRouter.get(
  '/',
  handle(async (req, res) => {
    const keysRes = await dbPool.query<{
      id: string
      name: string
      key_prefix: string
      environment: string
      status: string
      expires_at: string | null
      last_used_at: string | null
      revoked_at: string | null
      created_at: string
      scopes: string[]
    }>(
      `SELECT k.id, k.name, k.key_prefix, k.environment, k.status, k.expires_at,
              k.last_used_at, k.revoked_at, k.created_at,
              COALESCE(array_agg(s.scope) FILTER (WHERE s.scope IS NOT NULL), ARRAY[]::text[]) AS scopes
       FROM api_keys k
       LEFT JOIN api_key_scopes s ON s.api_key_id = k.id
       WHERE k.user_id = $1
       GROUP BY k.id
       ORDER BY k.created_at DESC`,
      [req.user!.id]
    )
    sendSuccess(res, { apiKeys: keysRes.rows })
  })
)

apiKeysRouter.post(
  '/',
  validateRequest({ body: createKeySchema }),
  handle(async (req, res) => {
    const rawKey = `af_${req.body.environment === 'production' ? 'live' : 'dev'}_${crypto.randomBytes(24).toString('hex')}`
    const prefix = `${rawKey.slice(0, 14)}••••${rawKey.slice(-4)}`
    const keyHash = hashApiKey(rawKey)

    const created = await withTransaction(async (client) => {
      const ins = await client.query<{
        id: string
        name: string
        key_prefix: string
        environment: string
        status: string
        expires_at: string | null
        created_at: string
      }>(
        `INSERT INTO api_keys (user_id, name, key_prefix, key_hash, environment, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, name, key_prefix, environment, status, expires_at, created_at`,
        [req.user!.id, req.body.name, prefix, keyHash, req.body.environment, req.body.expiresAt ?? null]
      )
      const row = ins.rows[0]
      for (const scope of new Set<string>(req.body.scopes)) {
        await client.query(
          `INSERT INTO api_key_scopes (api_key_id, scope) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [row.id, scope]
        )
      }
      return row
    })

    await auditService.logAudit({
      actorUserId: req.user!.id,
      action: 'api_key.created',
      resourceType: 'api_key',
      resourceId: created.id,
      ipAddress: req.ip ?? null,
      metadata: { environment: created.environment },
    })

    // Shown once only; never stored in plaintext or returned again.
    sendSuccess(
      res,
      {
        apiKey: { ...created, scopes: req.body.scopes },
        plaintextKey: rawKey,
      },
      201,
      'API key created'
    )
  })
)

apiKeysRouter.patch(
  '/:keyId/revoke',
  validateRequest({ params: keyIdParamsSchema }),
  handle(async (req, res) => {
    const updated = await dbPool.query<{ id: string; status: string }>(
      `UPDATE api_keys
         SET status = 'revoked', revoked_at = (NOW() AT TIME ZONE 'UTC')
       WHERE id = $1 AND user_id = $2
       RETURNING id, status`,
      [String(req.params.keyId), req.user!.id]
    )
    if (!updated.rows[0]) throw new AppError('API key not found', 404, 'API_KEY_NOT_FOUND')
    await auditService.logAudit({
      actorUserId: req.user!.id,
      action: 'api_key.revoked',
      resourceType: 'api_key',
      resourceId: String(req.params.keyId),
      ipAddress: req.ip ?? null,
    })
    sendSuccess(res, { apiKey: updated.rows[0] })
  })
)

apiKeysRouter.delete(
  '/:keyId',
  validateRequest({ params: keyIdParamsSchema }),
  handle(async (req, res) => {
    const del = await dbPool.query('DELETE FROM api_keys WHERE id = $1 AND user_id = $2', [
      String(req.params.keyId),
      req.user!.id,
    ])
    if ((del.rowCount ?? 0) === 0) throw new AppError('API key not found', 404, 'API_KEY_NOT_FOUND')
    sendSuccess(res, { id: String(req.params.keyId), deleted: true })
  })
)
