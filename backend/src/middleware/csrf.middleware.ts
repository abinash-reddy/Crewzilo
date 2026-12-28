import crypto from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import { CSRF_COOKIE_NAME, REFRESH_COOKIE_NAME } from '../modules/auth/auth.controller.js'
import { AppError } from '../utils/apiResponse.js'

/**
 * Double-submit CSRF protection for cookie-authenticated state-changing requests.
 * If the request presents the HttpOnly refresh cookie, it must include a matching
 * X-CSRF-Token header from the readable CSRF cookie.
 */
export function requireCsrfToken(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const hasRefreshCookie = Boolean(req.cookies?.[REFRESH_COOKIE_NAME])
  if (!hasRefreshCookie) {
    next()
    return
  }

  const cookieCsrf = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined
  const headerCsrf = req.headers['x-csrf-token']

  if (
    typeof cookieCsrf !== 'string' ||
    typeof headerCsrf !== 'string' ||
    cookieCsrf.length === 0 ||
    cookieCsrf.length !== headerCsrf.length
  ) {
    next(new AppError('Invalid or missing CSRF token', 403, 'CSRF_INVALID'))
    return
  }

  const valid = crypto.timingSafeEqual(
    Buffer.from(cookieCsrf, 'utf8'),
    Buffer.from(headerCsrf, 'utf8')
  )
  if (!valid) {
    next(new AppError('Invalid or missing CSRF token', 403, 'CSRF_INVALID'))
    return
  }

  next()
}
