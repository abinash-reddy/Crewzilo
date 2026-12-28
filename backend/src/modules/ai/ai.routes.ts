import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express'
import { requireActiveAccount, requireAuth } from '../../middleware/auth.middleware.js'
import { aiProviderCallRateLimiter } from '../../middleware/rateLimiter.js'
import { validateRequest } from '../../middleware/validate.js'
import { sendSuccess } from '../../utils/apiResponse.js'
import type { AiProvider } from './ai.registry.js'
import { aiService } from './ai.service.js'
import {
  createCredentialBodySchema,
  credentialIdParamsSchema,
  modelsQuerySchema,
  providerParamsSchema,
  statusQuerySchema,
  updateCredentialBodySchema,
} from './ai.validator.js'

const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }

const userId = (req: Request) => req.user!.id
const ip = (req: Request) => req.ip ?? null

export const aiRouter = Router()
aiRouter.use(requireAuth, requireActiveAccount)
// Provider status and credential metadata are per-user; never cache them.
aiRouter.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store')
  next()
})

aiRouter.get(
  '/providers',
  handle(async (req, res) => {
    sendSuccess(res, await aiService.providers(userId(req)))
  })
)

aiRouter.get(
  '/models',
  validateRequest({ query: modelsQuerySchema }),
  handle(async (req, res) => {
    const q = modelsQuerySchema.parse(req.query)
    sendSuccess(res, await aiService.models(userId(req), q))
  })
)

aiRouter.get(
  '/providers/:providerId/models',
  validateRequest({ params: providerParamsSchema, query: modelsQuerySchema }),
  handle(async (req, res) => {
    const q = modelsQuerySchema.parse(req.query)
    sendSuccess(res, await aiService.models(userId(req), { ...q, provider: req.params.providerId as AiProvider }))
  })
)

aiRouter.get(
  '/providers/:providerId/status',
  validateRequest({ params: providerParamsSchema }),
  (req, res, next) => (req.query.refresh === 'true' ? aiProviderCallRateLimiter(req, res, next) : next()),
  handle(async (req, res) => {
    const { refresh } = statusQuerySchema.parse(req.query)
    sendSuccess(res, await aiService.providerStatus(userId(req), req.params.providerId as AiProvider, refresh))
  })
)

aiRouter.get(
  '/credentials',
  handle(async (req, res) => {
    sendSuccess(res, await aiService.listCredentials(userId(req)))
  })
)

aiRouter.post(
  '/credentials',
  aiProviderCallRateLimiter,
  validateRequest({ body: createCredentialBodySchema }),
  handle(async (req, res) => {
    sendSuccess(res, { credential: await aiService.createCredential(userId(req), req.body, ip(req)) }, 201, 'Credential saved')
  })
)

aiRouter.patch(
  '/credentials/:credentialId',
  aiProviderCallRateLimiter,
  validateRequest({ params: credentialIdParamsSchema, body: updateCredentialBodySchema }),
  handle(async (req, res) => {
    const credential = await aiService.updateCredential(userId(req), String(req.params.credentialId), req.body, ip(req))
    sendSuccess(res, { credential }, 200, 'Credential updated')
  })
)

aiRouter.delete(
  '/credentials/:credentialId',
  validateRequest({ params: credentialIdParamsSchema }),
  handle(async (req, res) => {
    sendSuccess(res, await aiService.deleteCredential(userId(req), String(req.params.credentialId), ip(req)), 200, 'Credential deleted')
  })
)

aiRouter.post(
  '/credentials/:credentialId/validate',
  aiProviderCallRateLimiter,
  validateRequest({ params: credentialIdParamsSchema }),
  handle(async (req, res) => {
    sendSuccess(res, { credential: await aiService.validateCredential(userId(req), String(req.params.credentialId)) })
  })
)
