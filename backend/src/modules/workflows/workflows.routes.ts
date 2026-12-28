import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { requireActiveAccount, requireAuth } from '../../middleware/auth.middleware.js'
import { validateRequest } from '../../middleware/validate.js'
import { sendSuccess } from '../../utils/apiResponse.js'
import { workflowsService } from './workflows.service.js'
import {
  createWorkflowBodySchema,
  runWorkflowBodySchema,
  updateWorkflowBodySchema,
  workflowIdParamsSchema,
  workflowRunParamsSchema,
} from './workflows.validator.js'

const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }

export const workflowsRouter = Router()

// Signed webhook endpoint (authenticated via HMAC-SHA256 signature, not JWT)
workflowsRouter.post(
  '/:workflowId/webhook',
  validateRequest({ params: workflowIdParamsSchema }),
  handle(async (req, res) => {
    const sig = req.header('x-agentforge-signature') ?? undefined
    const idem = req.header('idempotency-key')?.trim() || null
    const rawBody = JSON.stringify(req.body ?? {})
    const result = await workflowsService.triggerWebhook(
      String(req.params.workflowId),
      sig,
      rawBody,
      (req.body ?? {}) as Record<string, unknown>,
      idem
    )
    sendSuccess(res, result, 200)
  })
)

workflowsRouter.use(requireAuth, requireActiveAccount)

workflowsRouter.get(
  '/',
  handle(async (req, res) => {
    const workflows = await workflowsService.list(req.user!.id)
    sendSuccess(res, { workflows })
  })
)

workflowsRouter.post(
  '/',
  validateRequest({ body: createWorkflowBodySchema }),
  handle(async (req, res) => {
    const created = await workflowsService.create(req.user!.id, req.body, req.ip ?? null)
    sendSuccess(res, created, 201, 'Workflow created')
  })
)

workflowsRouter.get(
  '/:workflowId',
  validateRequest({ params: workflowIdParamsSchema }),
  handle(async (req, res) => {
    const data = await workflowsService.get(req.user!.id, String(req.params.workflowId))
    sendSuccess(res, data)
  })
)

workflowsRouter.patch(
  '/:workflowId',
  validateRequest({ params: workflowIdParamsSchema, body: updateWorkflowBodySchema }),
  handle(async (req, res) => {
    const updated = await workflowsService.update(req.user!.id, String(req.params.workflowId), req.body)
    sendSuccess(res, updated, 200, 'Workflow updated')
  })
)

workflowsRouter.delete(
  '/:workflowId',
  validateRequest({ params: workflowIdParamsSchema }),
  handle(async (req, res) => {
    const deleted = await workflowsService.remove(req.user!.id, String(req.params.workflowId))
    sendSuccess(res, deleted, 200, 'Workflow deleted')
  })
)

workflowsRouter.post(
  '/:workflowId/publish',
  validateRequest({ params: workflowIdParamsSchema }),
  handle(async (req, res) => {
    const published = await workflowsService.publish(
      req.user!.id,
      String(req.params.workflowId),
      req.ip ?? null
    )
    sendSuccess(res, published, 200, 'Workflow published')
  })
)

workflowsRouter.post(
  '/:workflowId/webhook-secret',
  validateRequest({ params: workflowIdParamsSchema }),
  handle(async (req, res) => {
    const data = await workflowsService.rotateWebhookSecret(
      req.user!.id,
      String(req.params.workflowId)
    )
    sendSuccess(res, data, 200, 'Webhook secret rotated')
  })
)

workflowsRouter.post(
  '/:workflowId/run',
  validateRequest({ params: workflowIdParamsSchema, body: runWorkflowBodySchema }),
  handle(async (req, res) => {
    const idem = req.header('idempotency-key')?.trim() || null
    const result = await workflowsService.run(
      req.user!.id,
      String(req.params.workflowId),
      req.body.input ?? {},
      idem,
      'manual',
      { payWithCredits: req.body.payWithCredits, background: req.body.background }
    )
    sendSuccess(res, result, 200)
  })
)

workflowsRouter.get(
  '/:workflowId/runs',
  validateRequest({ params: workflowIdParamsSchema }),
  handle(async (req, res) => {
    const runs = await workflowsService.listRuns(req.user!.id, String(req.params.workflowId))
    sendSuccess(res, { runs })
  })
)

workflowsRouter.get(
  '/:workflowId/runs/:runId',
  validateRequest({ params: workflowRunParamsSchema }),
  handle(async (req, res) => {
    const data = await workflowsService.getRun(
      req.user!.id,
      String(req.params.workflowId),
      String(req.params.runId)
    )
    sendSuccess(res, data)
  })
)
