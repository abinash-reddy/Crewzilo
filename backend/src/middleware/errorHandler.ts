import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'
import { logger } from '../config/logger.js'
import type { ApiErrorResponse } from '../types/api.types.js'
import { AppError } from '../utils/apiResponse.js'

export function notFoundHandler(req: Request, res: Response): Response {
  const payload: ApiErrorResponse = {
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`,
    },
    timestamp: new Date().toISOString(),
  }
  return res.status(404).json(payload)
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): Response {
  if (err instanceof ZodError) {
    const payload: ApiErrorResponse = {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Incoming request validation failed',
        details: err.flatten(),
      },
      timestamp: new Date().toISOString(),
    }
    return res.status(400).json(payload)
  }

  if (err instanceof AppError) {
    const payload: ApiErrorResponse = {
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
      timestamp: new Date().toISOString(),
    }
    return res.status(err.statusCode).json(payload)
  }

  logger.error({ err, path: req.originalUrl, method: req.method }, 'Unhandled API error')

  const isProd = process.env.NODE_ENV === 'production'
  const payload: ApiErrorResponse = {
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
      ...(!isProd && err instanceof Error ? { details: err.message } : {}),
    },
    timestamp: new Date().toISOString(),
  }
  return res.status(500).json(payload)
}
