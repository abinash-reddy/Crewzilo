import { Router } from 'express'
import {
  optionalAuth,
  requireActiveAccount,
  requireAuth,
} from '../../middleware/auth.middleware.js'
import { requireCsrfToken } from '../../middleware/csrf.middleware.js'
import { authRateLimiter } from '../../middleware/rateLimiter.js'
import { validateRequest } from '../../middleware/validate.js'
import { authController } from './auth.controller.js'
import {
  forgotPasswordBodySchema,
  loginBodySchema,
  registerBodySchema,
  resendVerificationBodySchema,
  resetPasswordBodySchema,
  sessionIdParamsSchema,
  verifyEmailBodySchema,
} from './auth.validator.js'

export const authRouter = Router()

authRouter.post(
  '/register',
  authRateLimiter,
  validateRequest({ body: registerBodySchema }),
  authController.register
)

authRouter.post(
  '/login',
  authRateLimiter,
  validateRequest({ body: loginBodySchema }),
  authController.login
)

authRouter.post('/refresh', requireCsrfToken, authController.refresh)

authRouter.post('/logout', optionalAuth, requireCsrfToken, authController.logout)

authRouter.post(
  '/logout-all',
  requireAuth,
  requireActiveAccount,
  requireCsrfToken,
  authController.logoutAll
)

authRouter.get('/me', requireAuth, requireActiveAccount, authController.me)

authRouter.post(
  '/verify-email',
  validateRequest({ body: verifyEmailBodySchema }),
  authController.verifyEmail
)

authRouter.post(
  '/resend-verification',
  authRateLimiter,
  validateRequest({ body: resendVerificationBodySchema }),
  authController.resendVerification
)

authRouter.post(
  '/forgot-password',
  authRateLimiter,
  validateRequest({ body: forgotPasswordBodySchema }),
  authController.forgotPassword
)

authRouter.post(
  '/reset-password',
  authRateLimiter,
  validateRequest({ body: resetPasswordBodySchema }),
  authController.resetPassword
)

authRouter.get(
  '/sessions',
  requireAuth,
  requireActiveAccount,
  authController.listSessions
)

authRouter.delete(
  '/sessions/:sessionId',
  requireAuth,
  requireActiveAccount,
  validateRequest({ params: sessionIdParamsSchema }),
  authController.revokeSession
)
