import type { PoolClient } from 'pg'
import { dbPool, withTransaction } from '../../config/database.js'
import { env } from '../../config/env.js'
import { AppError } from '../../utils/apiResponse.js'

export type Currency = 'INR' | 'ADA'
export type LedgerTxType =
  | 'credit_grant'
  | 'topup'
  | 'hold'
  | 'capture'
  | 'release'
  | 'refund'
  | 'payout'
  | 'adjustment'

export interface LedgerEntryInput {
  accountKey: string
  amountMinor: number
}

export class LedgerService {
  private async ensureAccount(client: PoolClient, accountKey: string, currency: Currency) {
    const existing = await client.query<{ id: string; balance_minor: string }>(
      'SELECT id, balance_minor FROM ledger_accounts WHERE account_key = $1 FOR UPDATE',
      [accountKey]
    )
    if (existing.rows[0]) {
      return { id: existing.rows[0].id, balanceMinor: Number(existing.rows[0].balance_minor) }
    }
    const inserted = await client.query<{ id: string; balance_minor: string }>(
      `INSERT INTO ledger_accounts (account_key, currency, balance_minor)
       VALUES ($1, $2, 0)
       ON CONFLICT (account_key) DO UPDATE SET account_key = EXCLUDED.account_key
       RETURNING id, balance_minor`,
      [accountKey, currency]
    )
    return { id: inserted.rows[0].id, balanceMinor: Number(inserted.rows[0].balance_minor) }
  }

  /**
   * Posts an atomic double-entry transaction.
   * Every amountMinor must be a safe integer, and the sum of entries MUST equal 0.
   */
  public async postTransaction(input: {
    idempotencyKey?: string | null
    txType: LedgerTxType
    currency: Currency
    referenceType?: string | null
    referenceId?: string | null
    description?: string | null
    createdByUserId?: string | null
    entries: LedgerEntryInput[]
    client?: PoolClient
  }) {
    if (input.entries.length < 2) {
      throw new AppError('Ledger transaction requires at least two entries', 400, 'LEDGER_INVALID')
    }
    let sum = 0
    for (const e of input.entries) {
      if (!Number.isSafeInteger(e.amountMinor)) {
        throw new AppError('Ledger amounts must be safe integers', 400, 'LEDGER_NON_INTEGER')
      }
      sum += e.amountMinor
    }
    if (sum !== 0) {
      throw new AppError(`Double-entry imbalance: sum=${sum}`, 500, 'LEDGER_IMBALANCE')
    }

    const run = async (client: PoolClient) => {
      if (input.idempotencyKey) {
        const dup = await client.query<{ id: string }>(
          'SELECT id FROM ledger_transactions WHERE idempotency_key = $1 LIMIT 1',
          [input.idempotencyKey]
        )
        if (dup.rows[0]) {
          return { transactionId: dup.rows[0].id, deduplicated: true }
        }
      }

      const txRes = await client.query<{ id: string }>(
        `INSERT INTO ledger_transactions (
           idempotency_key, tx_type, currency, reference_type, reference_id, description, created_by_user_id
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id`,
        [
          input.idempotencyKey ?? null,
          input.txType,
          input.currency,
          input.referenceType ?? null,
          input.referenceId ?? null,
          input.description ?? null,
          input.createdByUserId ?? null,
        ]
      )
      const txId = txRes.rows[0].id

      for (const e of input.entries) {
        const acc = await this.ensureAccount(client, e.accountKey, input.currency)
        await client.query(
          `INSERT INTO ledger_entries (transaction_id, account_id, currency, amount_minor)
           VALUES ($1, $2, $3, $4)`,
          [txId, acc.id, input.currency, e.amountMinor]
        )
        await client.query(
          `UPDATE ledger_accounts
             SET balance_minor = balance_minor + $2, updated_at = (NOW() AT TIME ZONE 'UTC')
           WHERE id = $1`,
          [acc.id, e.amountMinor]
        )
      }

      return { transactionId: txId, deduplicated: false }
    }

    return input.client ? run(input.client) : withTransaction(run)
  }

  public async getUserBalance(userId: string) {
    const keys = [
      `user_credits:${userId}:INR`,
      `user_ada:${userId}:ADA`,
      `hold:${userId}:INR`,
      `hold:${userId}:ADA`,
      `dev_payable:${userId}:INR`,
      `dev_payable:${userId}:ADA`,
    ]
    const res = await dbPool.query<{ account_key: string; currency: Currency; balance_minor: string }>(
      'SELECT account_key, currency, balance_minor FROM ledger_accounts WHERE account_key = ANY($1::text[])',
      [keys]
    )
    const map = new Map(res.rows.map((r) => [r.account_key, Number(r.balance_minor)]))
    return {
      creditsInrPaise: map.get(`user_credits:${userId}:INR`) ?? 0,
      adaLovelace: map.get(`user_ada:${userId}:ADA`) ?? 0,
      heldInrPaise: map.get(`hold:${userId}:INR`) ?? 0,
      heldAdaLovelace: map.get(`hold:${userId}:ADA`) ?? 0,
      devPayableInrPaise: map.get(`dev_payable:${userId}:INR`) ?? 0,
      devPayableAdaLovelace: map.get(`dev_payable:${userId}:ADA`) ?? 0,
    }
  }

  public async grantCredits(input: {
    userId: string
    currency: Currency
    amountMinor: number
    adminUserId: string
    reason: string
    idempotencyKey?: string | null
  }) {
    if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) {
      throw new AppError('Grant amount must be a positive integer', 400, 'INVALID_AMOUNT')
    }
    const userAcc =
      input.currency === 'INR' ? `user_credits:${input.userId}:INR` : `user_ada:${input.userId}:ADA`
    const sourceAcc = `system_mint:${input.currency}`
    return this.postTransaction({
      idempotencyKey: input.idempotencyKey,
      txType: 'credit_grant',
      currency: input.currency,
      referenceType: 'admin_grant',
      referenceId: input.userId,
      description: input.reason,
      createdByUserId: input.adminUserId,
      entries: [
        { accountKey: sourceAcc, amountMinor: -input.amountMinor },
        { accountKey: userAcc, amountMinor: input.amountMinor },
      ],
    })
  }

  public async placeHold(input: {
    userId: string
    executionId?: string | null
    currency: Currency
    amountMinor: number
    idempotencyKey?: string | null
  }) {
    if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) {
      throw new AppError('Hold amount must be a positive integer', 400, 'INVALID_AMOUNT')
    }
    const userAcc =
      input.currency === 'INR' ? `user_credits:${input.userId}:INR` : `user_ada:${input.userId}:ADA`
    const holdAcc = `hold:${input.userId}:${input.currency}`

    return withTransaction(async (client) => {
      const balRes = await client.query<{ balance_minor: string }>(
        'SELECT balance_minor FROM ledger_accounts WHERE account_key = $1 FOR UPDATE',
        [userAcc]
      )
      const current = Number(balRes.rows[0]?.balance_minor ?? '0')
      if (current < input.amountMinor) {
        throw new AppError('Insufficient balance for execution hold', 402, 'INSUFFICIENT_BALANCE', {
          availableMinor: current,
          requiredMinor: input.amountMinor,
          currency: input.currency,
        })
      }
      const holdRes = await client.query<{ id: string }>(
        `INSERT INTO holds (user_id, execution_id, currency, amount_minor, status, expires_at)
         VALUES ($1, $2, $3, $4, 'active', (NOW() AT TIME ZONE 'UTC') + INTERVAL '30 minutes')
         RETURNING id`,
        [input.userId, input.executionId ?? null, input.currency, input.amountMinor]
      )
      const holdId = holdRes.rows[0].id
      await this.postTransaction({
        client,
        idempotencyKey: input.idempotencyKey ?? `hold:${holdId}`,
        txType: 'hold',
        currency: input.currency,
        referenceType: 'hold',
        referenceId: holdId,
        description: 'Execution pre-authorization hold',
        createdByUserId: input.userId,
        entries: [
          { accountKey: userAcc, amountMinor: -input.amountMinor },
          { accountKey: holdAcc, amountMinor: input.amountMinor },
        ],
      })
      return { holdId, amountMinor: input.amountMinor, currency: input.currency }
    })
  }

  public async captureHold(input: {
    holdId: string
    actualMinor: number
    developerUserId: string
    providerCostMinor?: number
    idempotencyKey?: string | null
  }) {
    if (!Number.isSafeInteger(input.actualMinor) || input.actualMinor < 0) {
      throw new AppError('Capture amount must be a non-negative integer', 400, 'INVALID_AMOUNT')
    }
    const providerCost = input.providerCostMinor ?? 0
    if (!Number.isSafeInteger(providerCost) || providerCost < 0) {
      throw new AppError('Provider cost must be a non-negative integer', 400, 'INVALID_AMOUNT')
    }

    return withTransaction(async (client) => {
      const holdRes = await client.query<{
        id: string
        user_id: string
        currency: Currency
        amount_minor: string
        status: string
      }>('SELECT id, user_id, currency, amount_minor, status FROM holds WHERE id = $1 FOR UPDATE', [
        input.holdId,
      ])
      const hold = holdRes.rows[0]
      if (!hold) throw new AppError('Hold not found', 404, 'HOLD_NOT_FOUND')
      if (hold.status !== 'active') throw new AppError('Hold is not active', 409, 'HOLD_NOT_ACTIVE')

      const heldAmount = Number(hold.amount_minor)
      const capture = Math.min(input.actualMinor, heldAmount)
      const refundRemainder = heldAmount - capture

      const userAcc =
        hold.currency === 'INR' ? `user_credits:${hold.user_id}:INR` : `user_ada:${hold.user_id}:ADA`
      const holdAcc = `hold:${hold.user_id}:${hold.currency}`
      const platformAcc = `platform_revenue:${hold.currency}`
      const providerAcc = `provider_cost:${hold.currency}`
      const devAcc = `dev_payable:${input.developerUserId}:${hold.currency}`

      const platformFee = Math.floor((capture * env.PLATFORM_FEE_BPS) / 10_000)
      const clampedProvider = Math.min(providerCost, Math.max(0, capture - platformFee))
      const devShare = Math.max(0, capture - platformFee - clampedProvider)

      const entries: LedgerEntryInput[] = [{ accountKey: holdAcc, amountMinor: -heldAmount }]
      if (refundRemainder > 0) entries.push({ accountKey: userAcc, amountMinor: refundRemainder })
      if (platformFee > 0) entries.push({ accountKey: platformAcc, amountMinor: platformFee })
      if (clampedProvider > 0) entries.push({ accountKey: providerAcc, amountMinor: clampedProvider })
      if (devShare > 0) entries.push({ accountKey: devAcc, amountMinor: devShare })

      const tx = await this.postTransaction({
        idempotencyKey: input.idempotencyKey ?? `capture:${hold.id}`,
        txType: 'capture',
        currency: hold.currency,
        referenceType: 'hold',
        referenceId: hold.id,
        description: 'Execution capture and split',
        createdByUserId: hold.user_id,
        entries,
        client,
      })

      await client.query(
        `UPDATE holds SET status = 'captured', captured_minor = $2, updated_at = (NOW() AT TIME ZONE 'UTC') WHERE id = $1`,
        [hold.id, capture]
      )

      return { ...tx, capturedMinor: capture, releasedMinor: refundRemainder, platformFee, devShare }
    })
  }

  public async releaseHold(holdId: string, idempotencyKey?: string | null) {
    return withTransaction(async (client) => {
      const holdRes = await client.query<{
        id: string
        user_id: string
        currency: Currency
        amount_minor: string
        status: string
      }>('SELECT id, user_id, currency, amount_minor, status FROM holds WHERE id = $1 FOR UPDATE', [
        holdId,
      ])
      const hold = holdRes.rows[0]
      if (!hold) throw new AppError('Hold not found', 404, 'HOLD_NOT_FOUND')
      if (hold.status !== 'active') return { holdId, alreadySettled: true }

      const heldAmount = Number(hold.amount_minor)
      const userAcc =
        hold.currency === 'INR' ? `user_credits:${hold.user_id}:INR` : `user_ada:${hold.user_id}:ADA`
      const holdAcc = `hold:${hold.user_id}:${hold.currency}`

      await this.postTransaction({
        idempotencyKey: idempotencyKey ?? `release:${hold.id}`,
        txType: 'release',
        currency: hold.currency,
        referenceType: 'hold',
        referenceId: hold.id,
        description: 'Automatic hold release',
        createdByUserId: hold.user_id,
        entries: [
          { accountKey: holdAcc, amountMinor: -heldAmount },
          { accountKey: userAcc, amountMinor: heldAmount },
        ],
        client,
      })
      await client.query(
        `UPDATE holds SET status = 'released', updated_at = (NOW() AT TIME ZONE 'UTC') WHERE id = $1`,
        [hold.id]
      )
      return { holdId, releasedMinor: heldAmount }
    })
  }

  public async quoteAgentRun(agentId: string, userId: string, currency: Currency = 'INR') {
    const pricingRes = await dbPool.query<{
      pricing_mode: string
      per_run_paise: string
      metered_per_1k_paise: string
      max_per_run_paise: string
      price_per_execution_ada: string
    }>('SELECT * FROM agent_pricing WHERE agent_id = $1 LIMIT 1', [agentId])
    const p = pricingRes.rows[0]
    const mode = (p?.pricing_mode ?? 'free') as 'free' | 'per_run' | 'metered' | 'subscription'
    const adaInrRate = env.TESTNET_ADA_INR_RATE

    let quotedMaxMinor = 0
    let unitRateMinor = 0
    if (mode === 'per_run') {
      const paise = Number(p?.per_run_paise ?? '0')
      quotedMaxMinor =
        currency === 'INR' ? paise : Math.round((paise / 100 / adaInrRate) * 1_000_000)
      unitRateMinor = quotedMaxMinor
    } else if (mode === 'metered') {
      const maxPaise = Number(p?.max_per_run_paise ?? '0')
      const unitPaise = Number(p?.metered_per_1k_paise ?? '0')
      quotedMaxMinor =
        currency === 'INR' ? maxPaise : Math.round((maxPaise / 100 / adaInrRate) * 1_000_000)
      unitRateMinor =
        currency === 'INR' ? unitPaise : Math.round((unitPaise / 100 / adaInrRate) * 1_000_000)
    }

    const qRes = await dbPool.query<{ id: string; expires_at: string }>(
      `INSERT INTO price_quotes (
         agent_id, user_id, pricing_model, currency, quoted_max_minor, unit_rate_minor,
         ada_inr_rate, is_testnet_rate, expires_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, (NOW() AT TIME ZONE 'UTC') + INTERVAL '10 minutes')
       RETURNING id, expires_at`,
      [agentId, userId, mode, currency, quotedMaxMinor, unitRateMinor, adaInrRate]
    )

    return {
      quoteId: qRes.rows[0].id,
      agentId,
      pricingModel: mode,
      currency,
      quotedMaxMinor,
      unitRateMinor,
      adaInrRate,
      isTestnetRate: true,
      expiresAt: qRes.rows[0].expires_at,
    }
  }

  public async reconcileAllBalances() {
    const res = await dbPool.query<{
      id: string
      account_key: string
      currency: Currency
      stored: string
      computed: string
    }>(
      `SELECT a.id, a.account_key, a.currency, a.balance_minor::text AS stored,
              COALESCE(SUM(e.amount_minor), 0)::text AS computed
       FROM ledger_accounts a
       LEFT JOIN ledger_entries e ON e.account_id = a.id
       GROUP BY a.id
       HAVING a.balance_minor <> COALESCE(SUM(e.amount_minor), 0)`
    )
    return {
      healthy: res.rows.length === 0,
      mismatches: res.rows,
    }
  }
}

export const ledgerService = new LedgerService()
