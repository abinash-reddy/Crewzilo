import type { NextFunction, Request, Response } from 'express'
import { verifyAccessToken } from '../modules/auth/auth.crypto.js'
import { authRepository } from '../modules/auth/auth.repository.js'
import { auditService } from '../services/audit.service.js'
import type { AuthenticatedUser, RoleName } from '../types/api.types.js'
import { AppError } from '../utils/apiResponse.js'

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser
    }
  }
}

async function resolveAuthenticatedUser(
  bearerToken: string
): Promise<AuthenticatedUser> {
  let claims
  try {
    claims = verifyAccessToken(bearerToken)
  } catch {
    throw new AppError('Invalid or expired access token', 401, 'INVALID_ACCESS_TOKEN')
  }

  const sessionActive = await authRepository.isSessionActive(claims.sid, claims.sub)
  if (!sessionActive) {
    throw new AppError('Session has expired or been revoked', 401, 'SESSION_REVOKED')
  }

  const user = await authRepository.getSafeUserById(claims.sub)
  if (!user) {
    throw new AppError('Authenticated user not found', 401, 'USER_NOT_FOUND')
  }

  return {
    id: user.id,
    email: user.email,
    role: user.role,
    permissions: user.permissions,
    sessionId: claims.sid,
    emailVerified: user.emailVerified,
    accountStatus: user.accountStatus,
    profile: user,
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new AppError('Authentication required', 401, 'UNAUTHORIZED'))
    return
  }

  const token = authHeader.slice('Bearer '.length).trim()
  if (!token) {
    next(new AppError('Authentication required', 401, 'UNAUTHORIZED'))
    return
  }

  try {
    req.user = await resolveAuthenticatedUser(token)
    next()
  } catch (err) {
    next(err)
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next()
    return
  }

  const token = authHeader.slice('Bearer '.length).trim()
  if (!token) {
    next()
    return
  }

  try {
    req.user = await resolveAuthenticatedUser(token)
  } catch {
    req.user = undefined
  }
  next()
}

export function requireActiveAccount(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    next(new AppError('Authentication required', 401, 'UNAUTHORIZED'))
    return
  }
  if (req.user.accountStatus !== 'active') {
    next(new AppError('Account is not active', 403, 'ACCOUNT_INACTIVE'))
    return
  }
  next()
}

export function requireVerifiedEmail(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    next(new AppError('Authentication required', 401, 'UNAUTHORIZED'))
    return
  }
  if (!req.user.emailVerified) {
    next(new AppError('Email verification required', 403, 'EMAIL_NOT_VERIFIED'))
    return
  }
  next()
}

export function requireRole(...allowedRoles: RoleName[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'))
      return
    }

    const workspaceId =
      typeof req.params.workspaceId === 'string'
        ? req.params.workspaceId
        : typeof req.query.workspaceId === 'string'
          ? req.query.workspaceId
          : undefined

    const trusted = await authRepository.getUserRoleAndPermissions(
      req.user.id,
      workspaceId
    )

    if (workspaceId && !trusted.isWorkspaceMember) {
      await auditService.logSecurityEvent({
        userId: req.user.id,
        eventType: 'cross_workspace_access_denied',
        severity: 'medium',
        sourceIp: req.ip ?? null,
        details: { workspaceId },
      })
      next(new AppError('Workspace access denied', 403, 'WORKSPACE_FORBIDDEN'))
      return
    }

    if (!allowedRoles.includes(trusted.role)) {
      next(new AppError('Insufficient role permissions', 403, 'FORBIDDEN'))
      return
    }

    next()
  }
}

export function requirePermission(...requiredPermissions: string[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'))
      return
    }

    const workspaceId =
      typeof req.params.workspaceId === 'string'
        ? req.params.workspaceId
        : typeof req.query.workspaceId === 'string'
          ? req.query.workspaceId
          : undefined

    const trusted = await authRepository.getUserRoleAndPermissions(
      req.user.id,
      workspaceId
    )

    if (workspaceId && !trusted.isWorkspaceMember) {
      await auditService.logSecurityEvent({
        userId: req.user.id,
        eventType: 'cross_workspace_access_denied',
        severity: 'medium',
        sourceIp: req.ip ?? null,
        details: { workspaceId },
      })
      next(new AppError('Workspace access denied', 403, 'WORKSPACE_FORBIDDEN'))
      return
    }

    const hasAll = requiredPermissions.every((p) => trusted.permissions.includes(p))
    if (!hasAll) {
      await auditService.logSecurityEvent({
        userId: req.user.id,
        eventType: 'permission_denied',
        severity: 'low',
        sourceIp: req.ip ?? null,
        details: { requiredPermissions, userRole: trusted.role },
      })
      next(new AppError('Insufficient permissions', 403, 'FORBIDDEN'))
      return
    }

    next()
  }
}
