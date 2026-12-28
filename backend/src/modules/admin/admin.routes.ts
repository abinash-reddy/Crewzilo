import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { z } from 'zod'
import { dbPool } from '../../config/database.js'
import { requireActiveAccount, requireAuth, requireRole } from '../../middleware/auth.middleware.js'
import { validateRequest } from '../../middleware/validate.js'
import { auditService } from '../../services/audit.service.js'
import { AppError, sendSuccess } from '../../utils/apiResponse.js'
import { AI_PROVIDERS, type AiProvider } from '../ai/ai.registry.js'
import { aiService } from '../ai/ai.service.js'
import { ledgerService } from '../ledger/ledger.service.js'

const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }

const uuidParams = z.object({ id: z.string().uuid() })
const toggleModelParamsSchema = z.object({ modelId: z.string().uuid() })
const toggleModelBodySchema = z.object({ enabled: z.boolean() }).strict()
const testProviderParamsSchema = z.object({ providerId: z.enum(AI_PROVIDERS) })
const grantCreditsBodySchema = z
  .object({
    userId: z.string().uuid(),
    currency: z.enum(['INR', 'ADA']).default('INR'),
    amountMinor: z.number().int().positive(),
    reason: z.string().trim().min(2).max(200),
  })
  .strict()
const resolveDisputeSchema = z
  .object({
    status: z.enum(['reviewing', 'resolved', 'dismissed']),
    resolutionNote: z.string().trim().max(1000).optional(),
  })
  .strict()

export const adminRouter = Router()
adminRouter.use(requireAuth, requireActiveAccount, requireRole('Owner', 'Admin'))
adminRouter.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store')
  next()
})

// ------------------------------------------------------------------ Providers
adminRouter.get(
  '/providers',
  handle(async (_req, res) => {
    sendSuccess(res, await aiService.adminProviders())
  })
)

adminRouter.patch(
  '/providers/models/:modelId',
  validateRequest({ params: toggleModelParamsSchema, body: toggleModelBodySchema }),
  handle(async (req, res) => {
    const updated = await aiService.adminToggleModel(
      req.user!.id,
      String(req.params.modelId),
      req.body.enabled,
      req.ip ?? null
    )
    sendSuccess(res, { model: updated }, 200, 'Provider model updated')
  })
)

adminRouter.post(
  '/providers/:providerId/test',
  validateRequest({ params: testProviderParamsSchema }),
  handle(async (req, res) => {
    const result = await aiService.adminTestProvider(
      req.user!.id,
      req.params.providerId as AiProvider,
      req.ip ?? null
    )
    sendSuccess(res, { result })
  })
)

// -------------------------------------------------------- Payments & Ledger
adminRouter.post(
  '/grant-credits',
  validateRequest({ body: grantCreditsBodySchema }),
  handle(async (req, res) => {
    const idem = req.header('idempotency-key')?.trim() || null
    const tx = await ledgerService.grantCredits({
      userId: req.body.userId,
      currency: req.body.currency,
      amountMinor: req.body.amountMinor,
      adminUserId: req.user!.id,
      reason: req.body.reason,
      idempotencyKey: idem,
    })
    await auditService.logAudit({
      actorUserId: req.user!.id,
      action: 'admin.credits.granted',
      resourceType: 'ledger_transaction',
      resourceId: tx.transactionId,
      ipAddress: req.ip ?? null,
      metadata: {
        targetUserId: req.body.userId,
        currency: req.body.currency,
        amountMinor: req.body.amountMinor,
      },
    })
    sendSuccess(res, { grant: tx }, 201, 'Credits granted')
  })
)

adminRouter.get(
  '/reconcile',
  handle(async (_req, res) => {
    sendSuccess(res, await ledgerService.reconcileAllBalances())
  })
)

// ---------------------------------------------------------------------- Users
adminRouter.get(
  '/users',
  handle(async (_req, res) => {
    const rows = await dbPool.query(
      `SELECT u.id, u.email, u.username, u.account_status, u.email_verified, u.created_at,
              p.full_name
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       ORDER BY u.created_at DESC
       LIMIT 100`
    )
    sendSuccess(res, { users: rows.rows })
  })
)

// ----------------------------------------------------------------- Moderation
adminRouter.get(
  '/moderation',
  handle(async (_req, res) => {
    const rows = await dbPool.query(
      `SELECT id, owner_id, name, slug, status, visibility, updated_at
       FROM agents
       ORDER BY updated_at DESC
       LIMIT 100`
    )
    sendSuccess(res, { agents: rows.rows })
  })
)

// ------------------------------------------------------------------- Disputes
adminRouter.get(
  '/disputes',
  handle(async (_req, res) => {
    const rows = await dbPool.query(
      'SELECT * FROM disputes ORDER BY created_at DESC LIMIT 100'
    )
    sendSuccess(res, { disputes: rows.rows })
  })
)

adminRouter.patch(
  '/disputes/:id',
  validateRequest({ params: uuidParams, body: resolveDisputeSchema }),
  handle(async (req, res) => {
    const updated = await dbPool.query(
      `UPDATE disputes
         SET status = $2, resolution_note = $3, resolved_by_user_id = $4, updated_at = (NOW() AT TIME ZONE 'UTC')
       WHERE id = $1
       RETURNING *`,
      [String(req.params.id), req.body.status, req.body.resolutionNote ?? null, req.user!.id]
    )
    if (!updated.rows[0]) throw new AppError('Dispute not found', 404, 'DISPUTE_NOT_FOUND')
    await auditService.logAudit({
      actorUserId: req.user!.id,
      action: 'admin.dispute.updated',
      resourceType: 'dispute',
      resourceId: String(req.params.id),
      ipAddress: req.ip ?? null,
      metadata: { status: req.body.status },
    })
    sendSuccess(res, { dispute: updated.rows[0] })
  })
)

// -------------------------------------------------------------------- Payouts
adminRouter.get(
  '/payouts',
  handle(async (_req, res) => {
    const rows = await dbPool.query(
      'SELECT * FROM payouts ORDER BY created_at DESC LIMIT 100'
    )
    sendSuccess(res, { payouts: rows.rows })
  })
)

adminRouter.patch(
  '/payouts/:id/approve',
  validateRequest({ params: uuidParams }),
  handle(async (req, res) => {
    const updated = await dbPool.query(
      `UPDATE payouts
         SET status = 'approved', approved_by_user_id = $2, updated_at = (NOW() AT TIME ZONE 'UTC')
       WHERE id = $1 AND status = 'requested'
       RETURNING *`,
      [String(req.params.id), req.user!.id]
    )
    if (!updated.rows[0]) throw new AppError('Pending payout not found', 404, 'PAYOUT_NOT_FOUND')
    await auditService.logAudit({
      actorUserId: req.user!.id,
      action: 'admin.payout.approved',
      resourceType: 'payout',
      resourceId: String(req.params.id),
      ipAddress: req.ip ?? null,
    })
    sendSuccess(res, { payout: updated.rows[0] })
  })
)

// ------------------------------------------------------------------ Audit log
adminRouter.get(
  '/audit',
  handle(async (_req, res) => {
    const rows = await dbPool.query(
      `SELECT id, actor_user_id, action, resource_type, resource_id, ip_address, metadata, created_at
       FROM audit_logs
       ORDER BY created_at DESC
       LIMIT 100`
    )
    sendSuccess(res, { logs: rows.rows })
  })
)
