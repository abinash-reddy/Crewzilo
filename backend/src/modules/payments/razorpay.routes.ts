import crypto from 'node:crypto'
import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { z } from 'zod'
import { dbPool } from '../../config/database.js'
import { env } from '../../config/env.js'
import { requireActiveAccount, requireAuth } from '../../middleware/auth.middleware.js'
import { validateRequest } from '../../middleware/validate.js'
import { AppError, sendSuccess } from '../../utils/apiResponse.js'
import { ledgerService } from '../ledger/ledger.service.js'

const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }

const createOrderSchema = z
  .object({
    amountPaise: z.number().int().min(100).max(10_000_000),
  })
  .strict()

const verifyOrderSchema = z
  .object({
    razorpayOrderId: z.string().min(4).max(128),
    razorpayPaymentId: z.string().min(4).max(128),
    razorpaySignature: z.string().min(8).max(256),
  })
  .strict()

export const razorpayConfigured = () => Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET)

/** Creates the order at Razorpay and returns its id. The key secret never leaves the server. */
async function createRazorpayOrder(amountPaise: number, receipt: string): Promise<string> {
  const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64')
  let res: globalThis.Response
  try {
    res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt }),
      signal: AbortSignal.timeout(15_000),
    })
  } catch {
    throw new AppError('Razorpay could not be reached', 502, 'RAZORPAY_UNREACHABLE')
  }
  if (!res.ok) {
    throw new AppError('Razorpay did not accept the order', 502, 'RAZORPAY_ORDER_FAILED', { status: res.status })
  }
  const body = (await res.json()) as { id?: unknown }
  if (typeof body.id !== 'string' || !body.id) {
    throw new AppError('Razorpay returned no order id', 502, 'RAZORPAY_ORDER_FAILED')
  }
  return body.id
}

/**
 * Credits a paid order to its owner exactly once. The webhook and the
 * checkout verification both land here; the ledger key makes the second a no-op.
 */
async function creditOrder(order: { id: string; user_id: string; amount_paise: string }, orderId: string, paymentId: string | null) {
  const amountPaise = Number(order.amount_paise)
  await ledgerService.postTransaction({
    idempotencyKey: `rzp_capture:${orderId}`,
    txType: 'topup',
    currency: 'INR',
    referenceType: 'razorpay_order',
    referenceId: orderId,
    description: 'Razorpay credit top-up',
    createdByUserId: order.user_id,
    entries: [
      { accountKey: 'external_razorpay:INR', amountMinor: -amountPaise },
      { accountKey: `user_credits:${order.user_id}:INR`, amountMinor: amountPaise },
    ],
  })
  await dbPool.query(
    `UPDATE razorpay_orders
        SET status = 'captured', razorpay_payment_id = COALESCE($2, razorpay_payment_id),
            updated_at = (NOW() AT TIME ZONE 'UTC')
      WHERE id = $1`,
    [order.id, paymentId]
  )
}

export const razorpayRouter = Router()

/**
 * Signed Razorpay webhook (source of truth for crediting the ledger).
 * Stores every event_id and ignores duplicates.
 */
razorpayRouter.post(
  '/webhook',
  handle(async (req, res) => {
    const signature = req.header('x-razorpay-signature')
    if (!env.RAZORPAY_WEBHOOK_SECRET) {
      throw new AppError('Razorpay webhook secret is not configured', 503, 'RAZORPAY_NOT_CONFIGURED')
    }
    if (!signature) {
      throw new AppError('Missing x-razorpay-signature header', 401, 'WEBHOOK_SIGNATURE_MISSING')
    }
    const rawBody = JSON.stringify(req.body ?? {})
    const expected = crypto
      .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest('hex')
    const sigBuf = Buffer.from(signature, 'utf8')
    const expBuf = Buffer.from(expected, 'utf8')
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      throw new AppError('Invalid Razorpay webhook signature', 401, 'WEBHOOK_SIGNATURE_INVALID')
    }

    const body = req.body as {
      id?: string
      event?: string
      payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number } } }
    }
    const eventId = req.header('x-razorpay-event-id') || body.id || `evt_${crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 24)}`
    const eventType = String(body.event ?? 'unknown')
    const orderId = body.payload?.payment?.entity?.order_id ?? null

    const ins = await dbPool.query(
      `INSERT INTO razorpay_events (event_id, event_type, razorpay_order_id, payload)
       VALUES ($1, $2, $3, $4::jsonb)
       ON CONFLICT (event_id) DO NOTHING
       RETURNING id`,
      [eventId, eventType, orderId, rawBody]
    )
    if ((ins.rowCount ?? 0) === 0) {
      sendSuccess(res, { deduplicated: true, eventId })
      return
    }

    if (eventType === 'payment.captured' && orderId) {
      const ordRes = await dbPool.query<{
        id: string
        user_id: string
        amount_paise: string
        status: string
      }>('SELECT id, user_id, amount_paise, status FROM razorpay_orders WHERE razorpay_order_id = $1', [orderId])
      const ord = ordRes.rows[0]
      if (ord && ord.status !== 'captured') {
        await creditOrder(ord, orderId, body.payload?.payment?.entity?.id ?? null)
      }
    } else if (eventType === 'payment.failed' && orderId) {
      await dbPool.query(
        `UPDATE razorpay_orders SET status = 'failed', updated_at = (NOW() AT TIME ZONE 'UTC') WHERE razorpay_order_id = $1`,
        [orderId]
      )
    } else if (eventType === 'refund.processed' && orderId) {
      await dbPool.query(
        `UPDATE razorpay_orders SET status = 'refunded', updated_at = (NOW() AT TIME ZONE 'UTC') WHERE razorpay_order_id = $1`,
        [orderId]
      )
    }

    sendSuccess(res, { received: true, eventId, eventType })
  })
)

razorpayRouter.use(requireAuth, requireActiveAccount)

razorpayRouter.post(
  '/razorpay/orders',
  validateRequest({ body: createOrderSchema }),
  handle(async (req, res) => {
    const receipt = `rcpt_${crypto.randomBytes(6).toString('hex')}`
    const idem = req.header('idempotency-key')?.trim() || null
    const intentRes = await dbPool.query<{ id: string }>(
      `INSERT INTO payment_intents (user_id, method, currency, amount_minor, status, idempotency_key)
       VALUES ($1, 'razorpay', 'INR', $2, 'pending', $3)
       RETURNING id`,
      [req.user!.id, req.body.amountPaise, idem]
    )
    // With keys the order is created at Razorpay, so its checkout can pay it.
    // Without keys a local placeholder keeps the signed-webhook path testable.
    const testOrderId = razorpayConfigured()
      ? await createRazorpayOrder(req.body.amountPaise, receipt)
      : `order_test_${crypto.randomBytes(8).toString('hex')}`
    const ordRes = await dbPool.query(
      `INSERT INTO razorpay_orders (payment_intent_id, user_id, razorpay_order_id, amount_paise, currency, receipt)
       VALUES ($1, $2, $3, $4, 'INR', $5)
       RETURNING id, razorpay_order_id, amount_paise, currency, status, receipt, created_at`,
      [intentRes.rows[0].id, req.user!.id, testOrderId, req.body.amountPaise, receipt]
    )
    sendSuccess(
      res,
      {
        order: ordRes.rows[0],
        keyId: env.RAZORPAY_KEY_ID || null,
        mode: razorpayConfigured() ? 'configured' : 'test_not_configured',
      },
      201
    )
  })
)

razorpayRouter.post(
  '/razorpay/verify',
  validateRequest({ body: verifyOrderSchema }),
  handle(async (req, res) => {
    if (!env.RAZORPAY_KEY_SECRET) {
      throw new AppError('Razorpay secret is not configured', 503, 'RAZORPAY_NOT_CONFIGURED')
    }
    const ordRes = await dbPool.query<{ id: string; user_id: string; status: string; amount_paise: string }>(
      'SELECT id, user_id, status, amount_paise FROM razorpay_orders WHERE razorpay_order_id = $1 AND user_id = $2',
      [req.body.razorpayOrderId, req.user!.id]
    )
    if (!ordRes.rows[0]) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND')

    const expected = crypto
      .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${req.body.razorpayOrderId}|${req.body.razorpayPaymentId}`)
      .digest('hex')
    const sigBuf = Buffer.from(req.body.razorpaySignature, 'utf8')
    const expBuf = Buffer.from(expected, 'utf8')
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      throw new AppError('Invalid Razorpay payment signature', 400, 'INVALID_SIGNATURE')
    }
    // The signature is Razorpay's proof that this order was paid, so the credit
    // does not have to wait for a webhook (which cannot reach a local machine).
    const order = ordRes.rows[0]
    if (order.status !== 'captured') await creditOrder(order, req.body.razorpayOrderId, req.body.razorpayPaymentId)
    const balance = await ledgerService.getUserBalance(req.user!.id)
    sendSuccess(res, { verified: true, credited: true, amountPaise: Number(order.amount_paise), balance })
  })
)
