import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { z } from 'zod'
import { dbPool } from '../../config/database.js'
import { requireActiveAccount, requireAuth } from '../../middleware/auth.middleware.js'
import { validateRequest } from '../../middleware/validate.js'
import { AppError, sendSuccess } from '../../utils/apiResponse.js'
import { ledgerService } from '../ledger/ledger.service.js'

const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }

const requestPayoutSchema = z
  .object({
    currency: z.enum(['INR', 'ADA']).default('ADA'),
    amountMinor: z.number().int().positive(),
    destinationAddress: z.string().min(8).max(160),
  })
  .strict()

export const payoutsRouter = Router()
payoutsRouter.use(requireAuth, requireActiveAccount)

payoutsRouter.get(
  '/',
  handle(async (req, res) => {
    const rows = await dbPool.query(
      'SELECT * FROM payouts WHERE developer_user_id = $1 ORDER BY created_at DESC LIMIT 50',
      [req.user!.id]
    )
    sendSuccess(res, { payouts: rows.rows })
  })
)

payoutsRouter.post(
  '/request',
  validateRequest({ body: requestPayoutSchema }),
  handle(async (req, res) => {
    const bal = await ledgerService.getUserBalance(req.user!.id)
    const available =
      req.body.currency === 'INR' ? bal.devPayableInrPaise : bal.devPayableAdaLovelace
    if (available < req.body.amountMinor) {
      throw new AppError('Insufficient developer payable balance', 402, 'INSUFFICIENT_PAYABLE', {
        availableMinor: available,
        requiredMinor: req.body.amountMinor,
      })
    }
    const ins = await dbPool.query(
      `INSERT INTO payouts (developer_user_id, currency, amount_minor, destination_address, status)
       VALUES ($1, $2, $3, $4, 'requested')
       RETURNING *`,
      [req.user!.id, req.body.currency, req.body.amountMinor, req.body.destinationAddress]
    )
    sendSuccess(res, { payout: ins.rows[0] }, 201, 'Payout requested')
  })
)
