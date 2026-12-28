/**
 * Paying for a run.
 *
 * A published agent with a price charges everyone except its editors. There
 * are two ways to pay, and both end in the same ledger:
 *
 *   credits  INR credits are put on hold when the run is created, captured
 *            (platform fee + developer share) when it completes, and released
 *            in full when it fails, times out or is cancelled.
 *   c402     a signed Cardano receipt for this agent is claimed by the run.
 *            On completion an on-chain receipt is split in the ledger; when the
 *            run does not complete the receipt is freed so it can be used again.
 *
 * Settlement is idempotent: the worker, the cancel route and the reaper may
 * all call it for the same run.
 */
import type { PoolClient } from 'pg'
import { dbPool } from '../../config/database.js'
import { env } from '../../config/env.js'
import { logger } from '../../config/logger.js'
import { AppError } from '../../utils/apiResponse.js'
import { toPricing } from '../agents/agents.dto.js'
import { ledgerService } from '../ledger/ledger.service.js'

export interface RunPrice {
  priceAda: number
  priceLovelace: number
  /** The same price in INR credits at the server's fixed test rate. */
  pricePaise: number
  adaInrRate: number
}

export type RunPayment = { method: 'credits' } | { method: 'c402'; receiptId: string }

const TERMINAL = new Set(['completed', 'failed', 'cancelled', 'timed_out'])

/** Price of one run from the agent's listing, or null when it is free. */
export function runPriceOf(pricingConfig: Record<string, unknown> | null | undefined): RunPrice | null {
  const { priceAda } = toPricing(pricingConfig)
  if (priceAda === null || !(priceAda > 0)) return null
  const priceLovelace = Math.round(priceAda * 1_000_000)
  const pricePaise = Math.round(priceAda * env.TESTNET_ADA_INR_RATE * 100)
  if (!Number.isSafeInteger(priceLovelace) || priceLovelace <= 0) return null
  return { priceAda, priceLovelace, pricePaise: Math.max(1, pricePaise), adaInrRate: env.TESTNET_ADA_INR_RATE }
}

export function paymentRequired(agent: { id: string; name: string }, price: RunPrice): AppError {
  return new AppError(`${agent.name} costs ${price.priceAda} ADA per run`, 402, 'PAYMENT_REQUIRED', {
    agentId: agent.id,
    agentName: agent.name,
    resource: `agent:${agent.id}`,
    ...price,
    isTestnetRate: true,
    methods: ['credits', 'c402'],
  })
}

/** Puts the price on hold in the runner's credits. Throws 402 INSUFFICIENT_BALANCE when short. */
export async function holdCredits(userId: string, price: RunPrice): Promise<string> {
  const hold = await ledgerService.placeHold({ userId, currency: 'INR', amountMinor: price.pricePaise })
  return hold.holdId
}

/** Ties a hold to the run it pays for. Runs inside the run's own transaction. */
export async function attachHold(client: PoolClient, holdId: string, executionId: string): Promise<void> {
  await client.query(`UPDATE holds SET execution_id = $2, updated_at = (NOW() AT TIME ZONE 'UTC') WHERE id = $1`, [
    holdId,
    executionId,
  ])
}

export async function releaseHoldQuietly(holdId: string): Promise<void> {
  try {
    await ledgerService.releaseHold(holdId)
  } catch (err) {
    logger.error({ err, holdId }, 'Could not release a credit hold; the reaper will retry')
  }
}

/**
 * Claims a Cardano receipt for one run, atomically with the run's insert. The
 * receipt must be the caller's, issued for this agent, large enough and unused.
 */
export async function claimReceipt(
  client: PoolClient,
  input: { receiptId: string; userId: string; agentId: string; executionId: string; price: RunPrice }
): Promise<void> {
  const found = await client.query<{ execution_id: string | null; amount_minor: string; payload_json: { mode?: string } }>(
    `SELECT execution_id, amount_minor, payload_json FROM usage_receipts
      WHERE receipt_id = $1 AND user_id = $2 AND agent_id = $3 AND currency = 'ADA'
      FOR UPDATE`,
    [input.receiptId, input.userId, input.agentId]
  )
  const receipt = found.rows[0]
  if (!receipt) {
    throw new AppError('No payment receipt of yours matches this agent', 402, 'RECEIPT_NOT_FOUND')
  }
  if (receipt.execution_id) {
    throw new AppError('This payment receipt has already paid for a run', 402, 'RECEIPT_ALREADY_USED')
  }
  if (Number(receipt.amount_minor) < input.price.priceLovelace) {
    throw new AppError('This payment receipt is for less than the price of a run', 402, 'RECEIPT_TOO_SMALL', {
      paidLovelace: Number(receipt.amount_minor),
      priceLovelace: input.price.priceLovelace,
    })
  }
  // In production a practice payment counts only where the owner has switched them on, on a test network.
  if (receipt.payload_json?.mode !== 'on-chain' && env.NODE_ENV === 'production' && !(env.CARDANO_ALLOW_SIMULATION && env.CARDANO_NETWORK !== 'mainnet')) {
    throw new AppError('Simulated payments cannot pay for runs on this server', 402, 'RECEIPT_SIMULATED')
  }
  await client.query('UPDATE usage_receipts SET execution_id = $2 WHERE receipt_id = $1', [
    input.receiptId,
    input.executionId,
  ])
}

/** Settles whatever paid for a finished run. Safe to call more than once. */
export async function settleExecutionPayment(executionId: string): Promise<void> {
  const found = await dbPool.query<{ status: string; user_id: string; owner_id: string }>(
    `SELECT e.status, e.user_id, a.owner_id
       FROM executions e JOIN agents a ON a.id = e.agent_id
      WHERE e.id = $1`,
    [executionId]
  )
  const run = found.rows[0]
  if (!run || !TERMINAL.has(run.status)) return
  const completed = run.status === 'completed'

  const holds = await dbPool.query<{ id: string; amount_minor: string }>(
    `SELECT id, amount_minor FROM holds WHERE execution_id = $1 AND status = 'active'`,
    [executionId]
  )
  for (const hold of holds.rows) {
    if (completed) {
      await ledgerService.captureHold({
        holdId: hold.id,
        actualMinor: Number(hold.amount_minor),
        developerUserId: run.owner_id,
      })
    } else {
      await ledgerService.releaseHold(hold.id)
    }
  }

  const receipts = await dbPool.query<{ receipt_id: string; amount_minor: string; payload_json: { mode?: string } }>(
    `SELECT receipt_id, amount_minor, payload_json FROM usage_receipts
      WHERE execution_id = $1 AND currency = 'ADA'`,
    [executionId]
  )
  for (const receipt of receipts.rows) {
    if (!completed) {
      // The payment happened but the run did not: the receipt can pay for another try.
      await dbPool.query('UPDATE usage_receipts SET execution_id = NULL WHERE receipt_id = $1 AND execution_id = $2', [
        receipt.receipt_id,
        executionId,
      ])
      continue
    }
    // A simulated receipt moved no money, so it never becomes earnings.
    if (receipt.payload_json?.mode !== 'on-chain') continue
    const amount = Number(receipt.amount_minor)
    const fee = Math.floor((amount * env.PLATFORM_FEE_BPS) / 10_000)
    await ledgerService.postTransaction({
      idempotencyKey: `c402_capture:${receipt.receipt_id}`,
      txType: 'capture',
      currency: 'ADA',
      referenceType: 'usage_receipt',
      referenceId: receipt.receipt_id,
      description: 'On-chain run payment split',
      createdByUserId: run.user_id,
      entries: [
        { accountKey: 'external_cardano:ADA', amountMinor: -amount },
        ...(fee > 0 ? [{ accountKey: 'platform_revenue:ADA', amountMinor: fee }] : []),
        { accountKey: `dev_payable:${run.owner_id}:ADA`, amountMinor: amount - fee },
      ],
    })
  }
}

/** Settlement must never break the run pipeline; the reaper retries what fails here. */
export async function settleQuietly(executionId: string): Promise<void> {
  try {
    await settleExecutionPayment(executionId)
  } catch (err) {
    logger.error({ err, executionId }, 'Run payment settlement failed; the reaper will retry')
  }
}

/**
 * Safety net for the reaper: settles finished runs that still hold credits and
 * returns holds that never got a run (the request died between the two steps).
 */
export async function sweepRunPayments(): Promise<number> {
  const due = await dbPool.query<{ execution_id: string }>(
    `SELECT DISTINCT h.execution_id
       FROM holds h JOIN executions e ON e.id = h.execution_id
      WHERE h.status = 'active' AND e.status IN ('completed', 'failed', 'cancelled', 'timed_out')
      LIMIT 50`
  )
  for (const row of due.rows) await settleQuietly(row.execution_id)

  const orphans = await dbPool.query<{ id: string }>(
    `SELECT id FROM holds
      WHERE status = 'active' AND execution_id IS NULL
        AND created_at < (NOW() AT TIME ZONE 'UTC') - INTERVAL '10 minutes'
      LIMIT 50`
  )
  for (const row of orphans.rows) await releaseHoldQuietly(row.id)
  return due.rows.length + orphans.rows.length
}

/** What paid for a run, for the run's own page. Null when it was free. */
export async function paymentOf(executionId: string) {
  const hold = await dbPool.query<{ amount_minor: string; captured_minor: string; status: string }>(
    'SELECT amount_minor, captured_minor, status FROM holds WHERE execution_id = $1 ORDER BY created_at DESC LIMIT 1',
    [executionId]
  )
  if (hold.rows[0]) {
    const h = hold.rows[0]
    return {
      method: 'credits' as const,
      currency: 'INR' as const,
      amountMinor: Number(h.amount_minor),
      status: h.status === 'active' ? 'held' : h.status === 'captured' ? 'paid' : 'refunded',
      receiptId: null,
      mode: null,
    }
  }
  const receipt = await dbPool.query<{ receipt_id: string; amount_minor: string; payload_json: { mode?: string } }>(
    `SELECT receipt_id, amount_minor, payload_json FROM usage_receipts
      WHERE execution_id = $1 AND currency = 'ADA' ORDER BY created_at DESC LIMIT 1`,
    [executionId]
  )
  if (receipt.rows[0]) {
    const r = receipt.rows[0]
    return {
      method: 'c402' as const,
      currency: 'ADA' as const,
      amountMinor: Number(r.amount_minor),
      status: 'paid',
      receiptId: r.receipt_id,
      mode: r.payload_json?.mode === 'on-chain' ? 'on-chain' : 'simulation',
    }
  }
  return null
}
