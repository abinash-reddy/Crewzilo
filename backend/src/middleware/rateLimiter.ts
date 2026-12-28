import rateLimit from 'express-rate-limit'
import { env } from '../config/env.js'

export const apiRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  // Read lazily (like the auth limiter) so tests can raise the cap.
  max: () => Number(process.env.RATE_LIMIT_MAX ?? env.RATE_LIMIT_MAX),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests, please try again later.',
    },
  },
})

export const authRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: () => Number(process.env.AUTH_RATE_LIMIT_MAX ?? env.AUTH_RATE_LIMIT_MAX),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'AUTH_RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication attempts, please try again later.',
    },
  },
})

/**
 * Per-user cap on execution submissions (POST /executions). Mounted after
 * requireAuth, so it keys on the authenticated user, not the IP. Read lazily
 * so tests can change the cap.
 */
export const executionSubmitRateLimiter = rateLimit({
  windowMs: env.EXEC_SUBMIT_RATE_WINDOW_MS,
  max: () => Number(process.env.EXEC_SUBMIT_RATE_MAX ?? env.EXEC_SUBMIT_RATE_MAX),
  keyGenerator: (req) => `exec-submit:${req.user?.id ?? 'anonymous'}`,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'EXECUTION_RATE_LIMITED',
      message: 'Too many runs started in a short time. Wait a minute and try again.',
    },
  },
})

/**
 * Per-user limit on credential writes, credential checks and catalog refreshes.
 * Each of these makes an outbound provider call (model listing, not billable).
 */
export const aiProviderCallRateLimiter = rateLimit({
  windowMs: 60_000,
  max: () => Number(process.env.AI_PROVIDER_CALL_RATE_MAX ?? 20),
  keyGenerator: (req) => `ai-provider-call:${req.user?.id ?? 'anonymous'}`,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'PROVIDER_RATE_LIMITED',
      message: 'Too many provider checks in a short time. Wait a minute and try again.',
    },
  },
})

/** Per-user limit on advisor requests: each one makes a model call on the server's key. */
export const advisorRateLimiter = rateLimit({
  windowMs: 60_000,
  max: () => Number(process.env.ADVISOR_RATE_MAX ?? 8),
  keyGenerator: (req) => `advisor:${req.user?.id ?? 'anonymous'}`,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'ADVISOR_RATE_LIMITED',
      message: 'That was a lot of descriptions in one minute. Wait a moment and try again.',
    },
  },
})
