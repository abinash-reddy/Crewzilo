import crypto from 'node:crypto'
import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { z } from 'zod'
import { dbPool } from '../../config/database.js'
import { env } from '../../config/env.js'
import { requireActiveAccount, requireAuth } from '../../middleware/auth.middleware.js'
import { validateRequest } from '../../middleware/validate.js'
import { AppError, sendSuccess } from '../../utils/apiResponse.js'
import { cardanoIntegrationService } from '../cardano/cardano.service.js'
import { chainProvider } from '../cardano/chainProvider.js'
import { verifySettlement, type SettlementProof } from './settlement.js'
import { signReceipt, verifyReceipt } from './receipts.service.js'

const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }

const challengeSchema = z
  .object({
    resource: z.string().min(1).max(240),
    amountLovelace: z.number().int().min(1_000_000),
  })
  .strict()

const settleSchema = z
  .object({
    nonce: z.string().min(16).max(128),
    txHash: z.string().regex(/^[0-9a-fA-F]{64}$/),
    agentId: z.string().uuid().optional().nullable(),
    executionId: z.string().uuid().optional().nullable(),
    /** Ask for a practice payment instead of a real one. Refused unless the server allows it. */
    simulate: z.boolean().optional(),
  })
  .strict()

const verifySchema = z
  .object({
    payload: z.record(z.unknown()),
    signatureB64: z.string().min(16),
  })
  .strict()

export const c402Router = Router()
export const receiptsRouter = Router()

receiptsRouter.post(
  '/verify',
  validateRequest({ body: verifySchema }),
  handle(async (req, res) => {
    const valid = verifyReceipt(req.body.payload, req.body.signatureB64)
    sendSuccess(res, { valid })
  })
)

c402Router.use(requireAuth, requireActiveAccount)

c402Router.post(
  '/challenge',
  validateRequest({ body: challengeSchema }),
  handle(async (req, res) => {
    const nonce = crypto.randomBytes(32).toString('hex')
    const payTo = env.PLATFORM_CARDANO_ADDRESS || 'addr_test1_unconfigured_platform_address'
    const network = `cardano:${env.CARDANO_NETWORK}`
    const ins = await dbPool.query<{ expires_at: string }>(
      `INSERT INTO c402_nonces (nonce, user_id, resource, amount_lovelace, pay_to, network, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, (NOW() AT TIME ZONE 'UTC') + INTERVAL '5 minutes')
       RETURNING expires_at`,
      [nonce, req.user!.id, req.body.resource, req.body.amountLovelace, payTo, network]
    )
    res.status(402).json({
      success: false,
      x402Version: 2,
      accepts: [
        {
          scheme: 'exact',
          network,
          maxAmountRequired: String(req.body.amountLovelace),
          payTo,
          resource: req.body.resource,
          nonce,
          expiresAt: ins.rows[0].expires_at,
        },
      ],
    })
  })
)

c402Router.post(
  '/settle',
  validateRequest({ body: settleSchema }),
  handle(async (req, res) => {
    const nRes = await dbPool.query<{
      id: string
      amount_lovelace: string
      pay_to: string
      network: string
      resource: string
      used_at: string | null
      tx_hash: string | null
      expires_at: string
    }>('SELECT * FROM c402_nonces WHERE nonce = $1 AND user_id = $2', [
      req.body.nonce,
      req.user!.id,
    ])
    const row = nRes.rows[0]
    if (!row) throw new AppError('C402 nonce not found', 404, 'NONCE_NOT_FOUND')
    if (row.used_at || row.tx_hash) {
      throw new AppError('C402 nonce already used', 409, 'NONCE_REUSED')
    }
    if (new Date(row.expires_at).getTime() < Date.now()) {
      throw new AppError('C402 nonce expired', 410, 'NONCE_EXPIRED')
    }
    // A receipt may only be tied to a run of the payer's own. Anything else
    // reads as "no such run", so run ids cannot be probed through this route.
    if (req.body.executionId) {
      const own = await dbPool.query('SELECT 1 FROM executions WHERE id = $1 AND user_id = $2', [
        req.body.executionId,
        req.user!.id,
      ])
      if (own.rowCount !== 1) throw new AppError('Execution not found', 404, 'EXECUTION_NOT_FOUND')
    }

    // With a platform address the payment is checked on chain before anything is
    // signed. Without one there is nothing to pay, so the receipt says it is a
    // simulation inside the signed payload, where it cannot be edited out.
    if (req.body.simulate && !cardanoIntegrationService.simulationAllowed()) {
      throw new AppError('This server only accepts real Cardano payments', 422, 'SIMULATION_NOT_ALLOWED')
    }
    let proof: SettlementProof | null = null
    if (env.PLATFORM_CARDANO_ADDRESS && !req.body.simulate) {
      proof = await verifySettlement(chainProvider, {
        txHash: req.body.txHash,
        nonce: req.body.nonce,
        payTo: row.pay_to,
        amountLovelace: BigInt(row.amount_lovelace),
        minConfirmations: env.CARDANO_MIN_CONFIRMATIONS,
      })
    }

    try {
      const claimed = await dbPool.query(
        `UPDATE c402_nonces
           SET tx_hash = $2, used_at = (NOW() AT TIME ZONE 'UTC')
         WHERE id = $1 AND used_at IS NULL`,
        [row.id, req.body.txHash.toLowerCase()]
      )
      if (claimed.rowCount !== 1) throw new AppError('C402 nonce already used', 409, 'NONCE_REUSED')
    } catch (err) {
      if ((err as { code?: string }).code === '23505') {
        throw new AppError('Transaction hash already used', 409, 'TX_HASH_REUSED')
      }
      throw err
    }

    const receiptId = `rcpt_${crypto.randomBytes(8).toString('hex')}`
    const payload = {
      receiptId,
      mode: proof ? 'on-chain' : 'simulation',
      network: row.network,
      resource: row.resource,
      amountLovelace: Number(row.amount_lovelace),
      payTo: row.pay_to,
      txHash: req.body.txHash.toLowerCase(),
      confirmations: proof?.confirmations ?? null,
      issuedAt: new Date().toISOString(),
    }
    const signed = signReceipt(payload)

    await dbPool.query(
      `INSERT INTO usage_receipts (
         receipt_id, execution_id, user_id, agent_id, currency, amount_minor,
         tx_hash, payload_json, signature_b64, key_id
       )
       VALUES ($1, $2, $3, $4, 'ADA', $5, $6, $7::jsonb, $8, $9)`,
      [
        receiptId,
        req.body.executionId ?? null,
        req.user!.id,
        req.body.agentId ?? null,
        Number(row.amount_lovelace),
        req.body.txHash.toLowerCase(),
        JSON.stringify(payload),
        signed.signatureB64,
        signed.keyId,
      ]
    )

    sendSuccess(res, { receipt: payload, signatureB64: signed.signatureB64, keyId: signed.keyId }, 200)
  })
)
