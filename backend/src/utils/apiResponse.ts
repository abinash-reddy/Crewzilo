import type { Response } from 'express'
import type { ApiSuccessResponse, PaginationMeta } from '../types/api.types.js'

export class AppError extends Error {
  public readonly statusCode: number
  public readonly code: string
  public readonly details?: unknown

  constructor(
    message: string,
    statusCode = 400,
    code = 'BAD_REQUEST',
    details?: unknown
  ) {
    super(message)
    this.statusCode = statusCode
    this.code = code
    this.details = details
    Object.setPrototypeOf(this, AppError.prototype)
  }
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode = 200,
  message?: string
): Response {
  const payload: ApiSuccessResponse<T> = {
    success: true,
    ...(message ? { message } : {}),
    data,
    timestamp: new Date().toISOString(),
  }
  return res.status(statusCode).json(payload)
}

export function sendPaginated<T>(
  res: Response,
  data: T,
  meta: PaginationMeta,
  message?: string
): Response {
  const payload: ApiSuccessResponse<T> = {
    success: true,
    ...(message ? { message } : {}),
    data,
    meta,
    timestamp: new Date().toISOString(),
  }
  return res.status(200).json(payload)
}
