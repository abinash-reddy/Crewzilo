import { Router, type NextFunction, type Request, type Response } from 'express'
import { requireActiveAccount, requireAuth } from '../../middleware/auth.middleware.js'
import { advisorRateLimiter } from '../../middleware/rateLimiter.js'
import { AppError, sendSuccess } from '../../utils/apiResponse.js'
import { suggestAgents } from './advisor.service.js'
import { suggestBodySchema } from './advisor.validator.js'

export const advisorRouter = Router()

/** POST /api/v1/advisor/suggest: which published agents suit this business. */
advisorRouter.post(
  '/suggest',
  requireAuth,
  requireActiveAccount,
  advisorRateLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = suggestBodySchema.safeParse(req.body)
      if (!parsed.success) {
        throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid input', 400, 'INVALID_INPUT')
      }
      sendSuccess(res, await suggestAgents(parsed.data.business))
    } catch (err) {
      next(err)
    }
  }
)
