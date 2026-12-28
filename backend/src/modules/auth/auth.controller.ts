import type { NextFunction, Request, Response } from 'express'
import { env } from '../../config/env.js'
import { sendSuccess } from '../../utils/apiResponse.js'
import { generateOpaqueToken } from './auth.crypto.js'
import { authService } from './auth.service.js'

export const REFRESH_COOKIE_NAME = 'af_refresh_token'
export const CSRF_COOKIE_NAME = 'af_csrf_token'

function parseUserAgentInfo(ua: string | undefined): {
  deviceName: string | null
  browser: string | null
} {
  if (!ua) return { deviceName: null, browser: null }
  const browser = ua.includes('Edg/')
    ? 'Edge'
    : ua.includes('Chrome/')
      ? 'Chrome'
      : ua.includes('Firefox/')
        ? 'Firefox'
        : ua.includes('Safari/')
          ? 'Safari'
          : 'HTTP Client'

  const deviceName = ua.includes('Windows')
    ? 'Windows'
    : ua.includes('Macintosh')
      ? 'macOS'
      : ua.includes('Linux')
        ? 'Linux'
        : ua.includes('Android')
          ? 'Android'
          : ua.includes('iPhone')
            ? 'iOS'
            : 'API Client'

  return { deviceName, browser }
}

function setAuthCookies(res: Response, refreshToken: string): void {
  const maxAgeMs = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
  const csrfToken = generateOpaqueToken(24)

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: env.IS_SECURE_COOKIE,
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: maxAgeMs,
  })

  // Readable double-submit CSRF cookie for browser refresh/logout protection
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure: env.IS_SECURE_COOKIE,
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs,
  })
}

function clearAuthCookies(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' })
  res.clearCookie(CSRF_COOKIE_NAME, { path: '/' })
}

export class AuthController {
  public register = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await authService.register(req.body, {
        ipAddress: req.ip ?? null,
      })
      sendSuccess(
        res,
        result,
        201,
        'Account registered. Please verify your email address.'
      )
    } catch (err) {
      next(err)
    }
  }

  public login = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const ua = parseUserAgentInfo(req.headers['user-agent'])
      const result = await authService.login(req.body, {
        ipAddress: req.ip ?? null,
        deviceName: ua.deviceName,
        browser: ua.browser,
      })

      setAuthCookies(res, result.refreshToken)

      sendSuccess(
        res,
        {
          accessToken: result.accessToken,
          user: result.user,
          sessionId: result.sessionId,
        },
        200,
        'Authenticated successfully'
      )
    } catch (err) {
      next(err)
    }
  }

  public refresh = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined
      const result = await authService.refresh(cookieToken, {
        ipAddress: req.ip ?? null,
      })

      setAuthCookies(res, result.refreshToken)

      sendSuccess(res, {
        accessToken: result.accessToken,
        user: result.user,
        sessionId: result.sessionId,
      })
    } catch (err) {
      next(err)
    }
  }

  public logout = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined
      await authService.logoutCurrent(
        req.user?.id,
        req.user?.sessionId,
        cookieToken,
        { ipAddress: req.ip ?? null }
      )
      clearAuthCookies(res)
      sendSuccess(res, { loggedOut: true }, 200, 'Logged out of current session')
    } catch (err) {
      next(err)
    }
  }

  public logoutAll = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      await authService.logoutAll(req.user!.id, { ipAddress: req.ip ?? null })
      clearAuthCookies(res)
      sendSuccess(res, { loggedOutAll: true }, 200, 'Logged out of all sessions')
    } catch (err) {
      next(err)
    }
  }

  public me = async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, {
      user: req.user!.profile,
      sessionId: req.user!.sessionId,
    })
  }

  public verifyEmail = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const user = await authService.verifyEmail(req.body.token, {
        ipAddress: req.ip ?? null,
      })
      sendSuccess(res, { user }, 200, 'Email verified successfully')
    } catch (err) {
      next(err)
    }
  }

  public resendVerification = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await authService.resendVerification(req.body.email)
      sendSuccess(
        res,
        result,
        200,
        'If an unverified account exists for that email, a verification preview was prepared.'
      )
    } catch (err) {
      next(err)
    }
  }

  public forgotPassword = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await authService.forgotPassword(req.body.email)
      sendSuccess(
        res,
        result,
        200,
        'If an account exists for that email, password reset instructions have been prepared.'
      )
    } catch (err) {
      next(err)
    }
  }

  public resetPassword = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      await authService.resetPassword(req.body, { ipAddress: req.ip ?? null })
      clearAuthCookies(res)
      sendSuccess(res, { reset: true }, 200, 'Password reset successful. Please sign in.')
    } catch (err) {
      next(err)
    }
  }

  public listSessions = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const sessions = await authService.listSessions(
        req.user!.id,
        req.user!.sessionId
      )
      sendSuccess(res, { sessions })
    } catch (err) {
      next(err)
    }
  }

  public revokeSession = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      await authService.revokeSession(String(req.params.sessionId), req.user!.id, {
        ipAddress: req.ip ?? null,
      })
      sendSuccess(res, { revoked: true }, 200, 'Session revoked')
    } catch (err) {
      next(err)
    }
  }
}

export const authController = new AuthController()
