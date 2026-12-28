import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { dbPool } from '../../config/database.js'
import { requireActiveAccount, requireAuth } from '../../middleware/auth.middleware.js'
import { sendSuccess } from '../../utils/apiResponse.js'

const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }

// ----------------------------------------------------------------- /analytics
export const analyticsRouter = Router()
analyticsRouter.use(requireAuth, requireActiveAccount)

analyticsRouter.get(
  '/',
  handle(async (req, res) => {
    const uid = req.user!.id
    const [execAgg, wfAgg, agentAgg] = await Promise.all([
      dbPool.query<{
        total: string
        completed: string
        failed: string
        avg_duration_ms: string | null
      }>(
        `SELECT COUNT(*)::text AS total,
                COUNT(*) FILTER (WHERE status = 'completed')::text AS completed,
                COUNT(*) FILTER (WHERE status = 'failed')::text AS failed,
                ROUND(AVG(duration_ms))::text AS avg_duration_ms
         FROM executions
         WHERE user_id = $1`,
        [uid]
      ),
      dbPool.query<{ total: string; total_cost_paise: string; total_cost_lovelace: string }>(
        `SELECT COUNT(*)::text AS total,
                COALESCE(SUM(total_cost_paise), 0)::text AS total_cost_paise,
                COALESCE(SUM(total_cost_lovelace), 0)::text AS total_cost_lovelace
         FROM workflow_executions
         WHERE triggered_by_user_id = $1`,
        [uid]
      ),
      dbPool.query<{ total: string; published: string }>(
        `SELECT COUNT(*)::text AS total,
                COUNT(*) FILTER (WHERE status = 'published')::text AS published
         FROM agents
         WHERE owner_id = $1`,
        [uid]
      ),
    ])

    const e = execAgg.rows[0]
    const total = Number(e?.total ?? '0')
    const completed = Number(e?.completed ?? '0')
    sendSuccess(res, {
      executions: {
        total,
        completed,
        failed: Number(e?.failed ?? '0'),
        successRatePct: total > 0 ? Math.round((completed / total) * 1000) / 10 : null,
        avgDurationMs: e?.avg_duration_ms ? Number(e.avg_duration_ms) : null,
      },
      workflows: {
        totalRuns: Number(wfAgg.rows[0]?.total ?? '0'),
        totalCostPaise: Number(wfAgg.rows[0]?.total_cost_paise ?? '0'),
        totalCostLovelace: Number(wfAgg.rows[0]?.total_cost_lovelace ?? '0'),
      },
      agents: {
        total: Number(agentAgg.rows[0]?.total ?? '0'),
        published: Number(agentAgg.rows[0]?.published ?? '0'),
      },
    })
  })
)

// ------------------------------------------------------------------ /earnings
export const earningsRouter = Router()
earningsRouter.use(requireAuth, requireActiveAccount)

earningsRouter.get(
  '/',
  handle(async (req, res) => {
    const uid = req.user!.id
    const [payableRes, entriesRes] = await Promise.all([
      dbPool.query<{ currency: string; balance_minor: string }>(
        `SELECT currency, balance_minor::text
         FROM ledger_accounts
         WHERE account_key = ANY($1::text[])`,
        [[`dev_payable:${uid}:INR`, `dev_payable:${uid}:ADA`]]
      ),
      dbPool.query(
        `SELECT e.id, t.currency, e.amount_minor::text, t.tx_type, t.description, e.created_at
         FROM ledger_entries e
         JOIN ledger_transactions t ON t.id = e.transaction_id
         JOIN ledger_accounts a ON a.id = e.account_id
         WHERE a.account_key = ANY($1::text[])
         ORDER BY e.created_at DESC
         LIMIT 50`,
        [[`dev_payable:${uid}:INR`, `dev_payable:${uid}:ADA`]]
      ),
    ])

    const byCur = Object.fromEntries(payableRes.rows.map((r) => [r.currency, Number(r.balance_minor)]))
    sendSuccess(res, {
      payableInrPaise: byCur.INR ?? 0,
      payableAdaLovelace: byCur.ADA ?? 0,
      recentEntries: entriesRes.rows,
    })
  })
)

// -------------------------------------------------------------- /transactions
export const transactionsRouter = Router()
transactionsRouter.use(requireAuth, requireActiveAccount)

transactionsRouter.get(
  '/',
  handle(async (req, res) => {
    const uid = req.user!.id
    const keys = [
      `user_credits:${uid}:INR`,
      `user_ada:${uid}:ADA`,
      `hold:${uid}:INR`,
      `hold:${uid}:ADA`,
      `dev_payable:${uid}:INR`,
      `dev_payable:${uid}:ADA`,
    ]
    const rows = await dbPool.query(
      `SELECT e.id, t.id AS transaction_id, t.tx_type, t.currency, e.amount_minor::text,
              t.reference_type, t.reference_id, t.description, e.created_at
       FROM ledger_entries e
       JOIN ledger_transactions t ON t.id = e.transaction_id
       JOIN ledger_accounts a ON a.id = e.account_id
       WHERE a.account_key = ANY($1::text[])
       ORDER BY e.created_at DESC
       LIMIT 100`,
      [keys]
    )
    sendSuccess(res, { transactions: rows.rows })
  })
)

transactionsRouter.get(
  '/:id',
  handle(async (req, res) => {
    const uid = req.user!.id
    const keys = [
      `user_credits:${uid}:INR`,
      `user_ada:${uid}:ADA`,
      `hold:${uid}:INR`,
      `hold:${uid}:ADA`,
      `dev_payable:${uid}:INR`,
      `dev_payable:${uid}:ADA`,
    ]
    const rows = await dbPool.query(
      `SELECT e.id, t.id AS transaction_id, t.tx_type, t.currency, e.amount_minor::text,
              t.reference_type, t.reference_id, t.description, e.created_at
       FROM ledger_entries e
       JOIN ledger_transactions t ON t.id = e.transaction_id
       JOIN ledger_accounts a ON a.id = e.account_id
       WHERE e.id = $1 AND a.account_key = ANY($2::text[])
       LIMIT 1`,
      [String(req.params.id), keys]
    )
    if (!rows.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'TRANSACTION_NOT_FOUND', message: 'Transaction not found' } })
      return
    }
    sendSuccess(res, { transaction: rows.rows[0] })
  })
)

// ------------------------------------------------------------------- /billing
export const billingRouter = Router()
billingRouter.use(requireAuth, requireActiveAccount)

billingRouter.get(
  '/',
  handle(async (req, res) => {
    const uid = req.user!.id
    const [plans, subs, entitlements, intents] = await Promise.all([
      dbPool.query('SELECT * FROM pricing_plans WHERE is_active = TRUE ORDER BY price_ada ASC'),
      dbPool.query('SELECT * FROM subscriptions WHERE user_id = $1 ORDER BY created_at DESC', [uid]),
      dbPool.query('SELECT * FROM entitlements WHERE user_id = $1 ORDER BY created_at DESC', [uid]),
      dbPool.query(
        'SELECT id, method, currency, amount_minor::text, status, created_at FROM payment_intents WHERE user_id = $1 ORDER BY created_at DESC LIMIT 25',
        [uid]
      ),
    ])
    sendSuccess(res, {
      plans: plans.rows,
      subscriptions: subs.rows,
      entitlements: entitlements.rows,
      paymentIntents: intents.rows,
    })
  })
)
