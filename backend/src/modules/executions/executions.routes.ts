import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { requireActiveAccount, requireAuth } from '../../middleware/auth.middleware.js'
import { executionSubmitRateLimiter } from '../../middleware/rateLimiter.js'
import { validateRequest } from '../../middleware/validate.js'
import { AppError, sendPaginated, sendSuccess } from '../../utils/apiResponse.js'
import { env } from '../../config/env.js'
import { executionsService } from './executions.service.js'
import { subscribeStream } from './executions.stream.js'
import { isTerminal } from './executions.types.js'
import {
  artifactParamsSchema,
  createExecutionBodySchema,
  executionIdParamsSchema,
  listExecutionsQuerySchema,
  logsQuerySchema,
} from './executions.validator.js'

/** Express 4 does not forward rejected promises; route them to next(). */
const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }

const userId = (req: Request) => req.user!.id
const executionId = (req: Request) => String(req.params.executionId)

function idempotencyHeader(req: Request): string | undefined {
  const raw = req.get('Idempotency-Key')
  if (raw === undefined) return undefined
  const key = raw.trim()
  if (key.length < 8 || key.length > 128 || !/^[A-Za-z0-9._:-]+$/.test(key)) {
    throw new AppError('Idempotency-Key must be 8-128 characters of letters, digits and . _ : -', 400, 'INVALID_IDEMPOTENCY_KEY')
  }
  return key
}

export const executionsRouter = Router()
executionsRouter.use(requireAuth, requireActiveAccount)

executionsRouter.get(
  '/capabilities',
  handle(async (_req, res) => {
    sendSuccess(res, await executionsService.capabilities())
  })
)

executionsRouter.get(
  '/summary',
  handle(async (req, res) => {
    const ws = typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined
    if (ws && !/^[0-9a-f-]{36}$/i.test(ws)) throw new AppError('Invalid workspaceId', 400, 'VALIDATION_ERROR')
    sendSuccess(res, await executionsService.summary(userId(req), ws))
  })
)

executionsRouter.post(
  '/',
  executionSubmitRateLimiter,
  validateRequest({ body: createExecutionBodySchema }),
  handle(async (req, res) => {
    const result = await executionsService.create(userId(req), req.body, idempotencyHeader(req))
    if (result.replayed) {
      res.setHeader('Idempotent-Replayed', 'true')
      sendSuccess(res, { execution: result.execution, idempotentReplay: true }, 200, 'Existing execution returned')
      return
    }
    sendSuccess(res, { execution: result.execution, idempotentReplay: false }, 202, 'Execution queued')
  })
)

executionsRouter.get(
  '/',
  validateRequest({ query: listExecutionsQuerySchema }),
  handle(async (req, res) => {
    const result = await executionsService.list(userId(req), listExecutionsQuerySchema.parse(req.query))
    sendPaginated(res, result.items, { ...result.meta, scope: result.scope } as typeof result.meta)
  })
)

executionsRouter.get(
  '/:executionId',
  validateRequest({ params: executionIdParamsSchema }),
  handle(async (req, res) => {
    sendSuccess(res, { execution: await executionsService.get(executionId(req), userId(req)) })
  })
)

executionsRouter.post(
  '/:executionId/cancel',
  validateRequest({ params: executionIdParamsSchema }),
  handle(async (req, res) => {
    const { execution, outcome } = await executionsService.cancel(executionId(req), userId(req))
    if (outcome === 'cancelled') {
      sendSuccess(res, { execution, outcome }, 200, 'Execution cancelled')
    } else {
      sendSuccess(res, { execution, outcome }, 202, 'Cancellation requested; the run will stop shortly')
    }
  })
)

executionsRouter.get(
  '/:executionId/logs',
  validateRequest({ params: executionIdParamsSchema, query: logsQuerySchema }),
  handle(async (req, res) => {
    sendSuccess(res, await executionsService.logs(executionId(req), userId(req), logsQuerySchema.parse(req.query)))
  })
)

executionsRouter.get(
  '/:executionId/model-calls',
  validateRequest({ params: executionIdParamsSchema }),
  handle(async (req, res) => {
    sendSuccess(res, { modelCalls: await executionsService.modelCalls(executionId(req), userId(req)) })
  })
)

/**
 * Server-Sent Events: live output for one execution (Step 7).
 *
 *   snapshot   the execution as stored when the stream opened
 *   delta      {callIndex, text}: model output fragments (replayed for late joiners)
 *   model_call per-call provider, model, usage, fallback (as recorded)
 *   log        new execution log lines
 *   status     the execution after a status change
 *   done       the final execution; sent exactly once, then the stream ends
 *
 * Same visibility rule as GET /executions/:id (404 otherwise). Closing the
 * stream never cancels the run; use POST /:id/cancel for that.
 */
executionsRouter.get(
  '/:executionId/stream',
  validateRequest({ params: executionIdParamsSchema }),
  handle(async (req, res) => {
    const id = executionId(req)
    const uid = userId(req)
    const initial = await executionsService.loadForStream(id, uid) // 404 before any stream bytes

    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'private, no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    res.flushHeaders()

    let closed = false
    let doneSent = false
    let unsubscribe: () => void = () => undefined
    const timers: NodeJS.Timeout[] = []
    const send = (event: string, data: unknown) => {
      if (closed) return
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
    }
    const close = () => {
      if (closed) return
      closed = true
      unsubscribe()
      timers.forEach(clearInterval)
      res.end()
    }
    req.on('close', close) // client went away: stop streaming, the run continues

    send('snapshot', { execution: initial })
    try {
      unsubscribe = await subscribeStream(id, (event) => send(event.type, event))
    } catch {
      send('notice', { code: 'STREAM_INTERRUPTED', message: 'Live output is unavailable; status and logs still update.' })
    }

    let afterSeq = 0
    let lastStatus = initial.status
    let polling = false
    const finish = (execution: unknown) => {
      if (doneSent) return
      doneSent = true
      send('done', { execution })
      close()
    }
    const poll = async () => {
      if (polling || closed) return
      polling = true
      try {
        const page = await executionsService.logs(id, uid, { afterSeq, limit: 200 })
        for (const line of page.logs) send('log', line)
        afterSeq = page.nextAfterSeq
        if (page.executionStatus !== lastStatus) {
          lastStatus = page.executionStatus
          const execution = await executionsService.loadForStream(id, uid)
          if (isTerminal(execution.status)) finish(execution)
          else send('status', { execution })
        }
      } catch {
        // Lost visibility or the database is unavailable: end the stream cleanly.
        send('notice', { code: 'STREAM_INTERRUPTED', message: 'The live stream stopped; reload the execution.' })
        close()
      } finally {
        polling = false
      }
    }

    if (isTerminal(initial.status)) {
      await poll()
      finish(initial)
      return
    }
    timers.push(setInterval(() => void poll(), 1_000))
    timers.push(setInterval(() => !closed && res.write(': heartbeat\n\n'), 15_000))
    // Upper bound: a run cannot outlive its timeout plus the worker grace period.
    timers.push(setInterval(close, env.EXEC_MAX_TIMEOUT_MS + env.EXECUTION_ENGINE_GRACE_MS + 60_000))
    timers.forEach((t) => t.unref())
    await poll()
  })
)

executionsRouter.get(
  '/:executionId/payment',
  validateRequest({ params: executionIdParamsSchema }),
  handle(async (req, res) => {
    sendSuccess(res, await executionsService.payment(executionId(req), userId(req)))
  })
)

executionsRouter.get(
  '/:executionId/steps',
  validateRequest({ params: executionIdParamsSchema }),
  handle(async (req, res) => {
    sendSuccess(res, { steps: await executionsService.steps(executionId(req), userId(req)) })
  })
)

executionsRouter.get(
  '/:executionId/metrics',
  validateRequest({ params: executionIdParamsSchema }),
  handle(async (req, res) => {
    sendSuccess(res, { metrics: await executionsService.metrics(executionId(req), userId(req)) })
  })
)

executionsRouter.get(
  '/:executionId/artifacts',
  validateRequest({ params: executionIdParamsSchema }),
  handle(async (req, res) => {
    sendSuccess(res, { artifacts: await executionsService.artifacts(executionId(req), userId(req)) })
  })
)

executionsRouter.get(
  '/:executionId/artifacts/:artifactId/download',
  validateRequest({ params: artifactParamsSchema }),
  handle(async (req, res) => {
    const { artifact, content } = await executionsService.downloadArtifact(
      executionId(req),
      String(req.params.artifactId),
      userId(req)
    )
    // Always a download, never rendered inline; the type is from a text-only allowlist.
    res.setHeader('Content-Type', `${artifact.mimeType ?? 'text/plain'}; charset=utf-8`)
    res.setHeader('Content-Disposition', `attachment; filename="${artifact.filename}"`)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox")
    res.setHeader('Cache-Control', 'private, no-store')
    res.status(200).send(content)
  })
)
