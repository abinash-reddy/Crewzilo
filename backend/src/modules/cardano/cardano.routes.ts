import crypto from 'node:crypto'
import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { z } from 'zod'
import { dbPool } from '../../config/database.js'
import { env } from '../../config/env.js'
import { requireActiveAccount, requireAuth } from '../../middleware/auth.middleware.js'
import { validateRequest } from '../../middleware/validate.js'
import { AppError, sendSuccess } from '../../utils/apiResponse.js'
import { cardanoIntegrationService } from './cardano.service.js'
import { chainProvider } from './chainProvider.js'
import { verifyCip8, type Cip8Failure } from './cip8.js'

const PROOF_ERRORS: Record<Cip8Failure, string> = {
  MALFORMED_PROOF: 'The wallet returned a proof that could not be read',
  MESSAGE_MISMATCH: 'The wallet signed a different message than the one requested',
  ADDRESS_MISMATCH: 'The signature belongs to a different address',
  KEY_MISMATCH: 'The signing key does not control this address',
  WRONG_NETWORK: 'This wallet is on a different Cardano network',
  BAD_SIGNATURE: 'The wallet signature is not valid',
}

const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }

const verifyWalletSchema = z
  .object({
    nonce: z.string().min(16).max(128),
    address: z.string().min(10).max(260),
    stakeAddress: z.string().max(160).optional(),
    walletName: z.string().max(64).optional(),
    signature: z.string().min(16).max(4096),
    key: z.string().min(16).max(1024),
  })
  .strict()

const depositIntentSchema = z
  .object({
    amountLovelace: z.number().int().min(1_000_000),
  })
  .strict()

export const cardanoRouter = Router()
cardanoRouter.use(requireAuth, requireActiveAccount)

cardanoRouter.get(
  '/status',
  handle(async (_req, res) => {
    sendSuccess(res, {
      network: env.CARDANO_NETWORK,
      provider: 'koios',
      fallbackConfigured: Boolean(env.DEMETER_API_URL),
      minConfirmations: env.CARDANO_MIN_CONFIRMATIONS,
      platformAddress: env.PLATFORM_CARDANO_ADDRESS || null,
      simulationAllowed: cardanoIntegrationService.simulationAllowed(),
    })
  })
)

cardanoRouter.get(
  '/tip',
  handle(async (_req, res) => {
    const tip = await chainProvider.getTip()
    sendSuccess(res, { network: env.CARDANO_NETWORK, tip })
  })
)

cardanoRouter.post(
  '/wallets/challenge',
  handle(async (req, res) => {
    const nonce = crypto.randomBytes(32).toString('hex')
    const domain = new URL(env.CORS_ORIGIN.split(',')[0].trim()).host
    const timestamp = new Date().toISOString()
    const message = `Crewzilo Wallet Link\nDomain: ${domain}\nUser: ${req.user!.id}\nNonce: ${nonce}\nTimestamp: ${timestamp}`
    const ins = await dbPool.query<{ id: string; expires_at: string }>(
      `INSERT INTO wallet_challenges (user_id, nonce, domain, message, expires_at)
       VALUES ($1, $2, $3, $4, (NOW() AT TIME ZONE 'UTC') + INTERVAL '5 minutes')
       RETURNING id, expires_at`,
      [req.user!.id, nonce, domain, message]
    )
    sendSuccess(res, {
      challengeId: ins.rows[0].id,
      nonce,
      message,
      expiresAt: ins.rows[0].expires_at,
    }, 201)
  })
)

cardanoRouter.post(
  '/wallets/verify',
  validateRequest({ body: verifyWalletSchema }),
  handle(async (req, res) => {
    const chRes = await dbPool.query<{ id: string; message: string; used_at: string | null; expires_at: string }>(
      'SELECT id, message, used_at, expires_at FROM wallet_challenges WHERE nonce = $1 AND user_id = $2',
      [req.body.nonce, req.user!.id]
    )
    const ch = chRes.rows[0]
    if (!ch) throw new AppError('Wallet challenge not found', 404, 'CHALLENGE_NOT_FOUND')
    if (ch.used_at) throw new AppError('Wallet challenge already used', 409, 'CHALLENGE_REUSED')
    if (new Date(ch.expires_at).getTime() < Date.now()) {
      throw new AppError('Wallet challenge expired', 410, 'CHALLENGE_EXPIRED')
    }

    // Single use: claimed before checking, so a challenge cannot be retried or raced.
    const claimed = await dbPool.query(
      `UPDATE wallet_challenges SET used_at = (NOW() AT TIME ZONE 'UTC') WHERE id = $1 AND used_at IS NULL`,
      [ch.id]
    )
    if (claimed.rowCount !== 1) throw new AppError('Wallet challenge already used', 409, 'CHALLENGE_REUSED')

    const proof = verifyCip8({
      address: req.body.address,
      message: ch.message,
      signatureHex: req.body.signature,
      keyHex: req.body.key,
      network: env.CARDANO_NETWORK,
    })
    if (!proof.ok) throw new AppError(PROOF_ERRORS[proof.reason], 422, `WALLET_${proof.reason}`)
    const linkRes = await dbPool.query(
      `INSERT INTO wallet_links (user_id, network, address, stake_address, wallet_name)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (network, address) DO UPDATE SET
         user_id = EXCLUDED.user_id,
         stake_address = EXCLUDED.stake_address,
         wallet_name = EXCLUDED.wallet_name,
         verified_at = (NOW() AT TIME ZONE 'UTC')
       RETURNING *`,
      [
        req.user!.id,
        env.CARDANO_NETWORK,
        proof.address,
        null, // only the signed address is proven; an unproven stake address is not stored
        req.body.walletName ?? null,
      ]
    )
    sendSuccess(res, { wallet: linkRes.rows[0] }, 201)
  })
)

cardanoRouter.get(
  '/wallets',
  handle(async (req, res) => {
    const rows = await dbPool.query(
      'SELECT id, network, address, stake_address, wallet_name, verified_at, is_primary FROM wallet_links WHERE user_id = $1 ORDER BY verified_at DESC',
      [req.user!.id]
    )
    sendSuccess(res, { wallets: rows.rows })
  })
)

cardanoRouter.post(
  '/deposits/intent',
  validateRequest({ body: depositIntentSchema }),
  handle(async (req, res) => {
    const idem = req.header('idempotency-key')?.trim() || null
    const ins = await dbPool.query(
      `INSERT INTO payment_intents (user_id, method, currency, amount_minor, status, idempotency_key, expires_at)
       VALUES ($1, 'cardano', 'ADA', $2, 'pending', $3, (NOW() AT TIME ZONE 'UTC') + INTERVAL '30 minutes')
       RETURNING *`,
      [req.user!.id, req.body.amountLovelace, idem]
    )
    sendSuccess(
      res,
      {
        intent: ins.rows[0],
        payTo: env.PLATFORM_CARDANO_ADDRESS || null,
        network: env.CARDANO_NETWORK,
        minConfirmations: env.CARDANO_MIN_CONFIRMATIONS,
      },
      201
    )
  })
)
