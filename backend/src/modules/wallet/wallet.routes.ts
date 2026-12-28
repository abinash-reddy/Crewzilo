import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { z } from 'zod'
import { dbPool } from '../../config/database.js'
import { env } from '../../config/env.js'
import { requireActiveAccount, requireAuth } from '../../middleware/auth.middleware.js'
import { validateRequest } from '../../middleware/validate.js'
import { AppError, sendSuccess } from '../../utils/apiResponse.js'
import { razorpayConfigured } from '../payments/razorpay.routes.js'
import { ledgerService } from '../ledger/ledger.service.js'

const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }

const quoteBodySchema = z
  .object({
    agentId: z.string().uuid(),
    currency: z.enum(['INR', 'ADA']).default('INR'),
  })
  .strict()

const testTopUpSchema = z.object({ amountPaise: z.number().int().min(100).max(500_000) }).strict()

/** Most sandbox credit one account may hold: Rs 50,000 of test money. */
const SANDBOX_BALANCE_CAP_PAISE = 5_000_000

/**
 * Sandbox credits exist only where no real payment gateway is configured, so
 * test money can not be minted next to real money. In production the owner must
 * also switch them on, and the Cardano network must be a test network.
 */
const sandboxTopUpEnabled = () =>
  !razorpayConfigured() &&
  (env.NODE_ENV !== 'production' || (env.ALLOW_TEST_CREDITS && env.CARDANO_NETWORK !== 'mainnet'))

/**
 * Every route here reads or changes only the signed-in user's own wallet, so
 * any active account may use it. Payouts keep their own permission check.
 */
export const walletRouter = Router()
walletRouter.use(requireAuth, requireActiveAccount)
walletRouter.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store')
  next()
})

walletRouter.get(
  '/',
  handle(async (req, res) => {
    const balance = await ledgerService.getUserBalance(req.user!.id)
    sendSuccess(res, { balance })
  })
)

walletRouter.get(
  '/balance',
  handle(async (req, res) => {
    const balance = await ledgerService.getUserBalance(req.user!.id)
    sendSuccess(res, { balance })
  })
)

walletRouter.get(
  '/topup-options',
  handle(async (_req, res) => {
    sendSuccess(res, {
      razorpay: { configured: razorpayConfigured(), keyId: razorpayConfigured() ? env.RAZORPAY_KEY_ID : null },
      sandbox: sandboxTopUpEnabled(),
      adaInrRate: env.TESTNET_ADA_INR_RATE,
      isTestnetRate: true,
    })
  })
)

walletRouter.post(
  '/test-topup',
  validateRequest({ body: testTopUpSchema }),
  handle(async (req, res) => {
    if (!sandboxTopUpEnabled()) {
      throw new AppError('Sandbox credits are not available on this server', 403, 'SANDBOX_DISABLED')
    }
    const userId = req.user!.id
    const before = await ledgerService.getUserBalance(userId)
    if (before.creditsInrPaise + req.body.amountPaise > SANDBOX_BALANCE_CAP_PAISE) {
      throw new AppError('Sandbox balance limit reached (Rs 50,000 of test credits)', 422, 'SANDBOX_LIMIT')
    }
    await ledgerService.postTransaction({
      idempotencyKey: req.header('idempotency-key')?.trim() ? `sandbox_topup:${userId}:${req.header('idempotency-key')!.trim()}` : null,
      txType: 'credit_grant',
      currency: 'INR',
      referenceType: 'sandbox_topup',
      referenceId: userId,
      description: 'Sandbox test credits (not real money)',
      createdByUserId: userId,
      entries: [
        { accountKey: 'sandbox_mint:INR', amountMinor: -req.body.amountPaise },
        { accountKey: `user_credits:${userId}:INR`, amountMinor: req.body.amountPaise },
      ],
    })
    sendSuccess(res, { balance: await ledgerService.getUserBalance(userId), sandbox: true }, 201)
  })
)

walletRouter.get(
  '/transactions',
  handle(async (req, res) => {
    const accountKeys = [
      `user_credits:${req.user!.id}:INR`,
      `user_ada:${req.user!.id}:ADA`,
      `dev_payable:${req.user!.id}:INR`,
      `dev_payable:${req.user!.id}:ADA`,
    ]
    const rows = await dbPool.query(
      `SELECT e.id, t.tx_type, t.currency, e.amount_minor, t.description, t.reference_type, t.reference_id, e.created_at
       FROM ledger_entries e
       JOIN ledger_transactions t ON t.id = e.transaction_id
       JOIN ledger_accounts a ON a.id = e.account_id
       WHERE a.account_key = ANY($1::text[])
       ORDER BY e.created_at DESC
       LIMIT 100`,
      [accountKeys]
    )
    sendSuccess(res, { transactions: rows.rows })
  })
)

walletRouter.post(
  '/quotes',
  validateRequest({ body: quoteBodySchema }),
  handle(async (req, res) => {
    const quote = await ledgerService.quoteAgentRun(req.body.agentId, req.user!.id, req.body.currency)
    sendSuccess(res, { quote }, 201)
  })
)

walletRouter.get(
  '/subscriptions',
  handle(async (req, res) => {
    const [plans, subs, entitlements] = await Promise.all([
      dbPool.query('SELECT * FROM pricing_plans WHERE is_active = TRUE ORDER BY price_ada ASC'),
      dbPool.query('SELECT * FROM subscriptions WHERE user_id = $1 ORDER BY created_at DESC', [req.user!.id]),
      dbPool.query('SELECT * FROM entitlements WHERE user_id = $1 ORDER BY created_at DESC', [req.user!.id]),
    ])
    sendSuccess(res, {
      plans: plans.rows,
      subscriptions: subs.rows,
      entitlements: entitlements.rows,
    })
  })
)
