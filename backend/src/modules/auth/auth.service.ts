import { env } from '../../config/env.js'
import { auditService } from '../../services/audit.service.js'
import { mailService, type MailPreview } from '../../services/mail.service.js'
import { AppError } from '../../utils/apiResponse.js'
import {
  generateOpaqueToken,
  hashOpaqueToken,
  hashPassword,
  signAccessToken,
  verifyPassword,
} from './auth.crypto.js'
import { authRepository, type SafeUserView } from './auth.repository.js'

export interface AuthSessionResult {
  accessToken: string
  refreshToken: string
  user: SafeUserView
  sessionId: string
}

/**
 * Window in which re-presenting a just-rotated refresh token is treated as a
 * benign concurrent request rather than token theft.
 */
const REFRESH_REUSE_GRACE_MS = 10_000

function supersededRefreshError(): AppError {
  return new AppError(
    'Refresh token was rotated by a concurrent request. Retry with the latest token.',
    409,
    'REFRESH_TOKEN_SUPERSEDED'
  )
}

export class AuthService {
  private refreshExpiryDate(): Date {
    const d = new Date()
    d.setDate(d.getDate() + env.REFRESH_TOKEN_TTL_DAYS)
    return d
  }

  public async register(
    input: {
      fullName: string
      username: string
      email: string
      password: string
    },
    meta: { ipAddress: string | null }
  ): Promise<{ user: SafeUserView; devMailPreview: MailPreview | null }> {
    const email = input.email.trim().toLowerCase()
    const username = input.username.trim().toLowerCase()

    const { emailExists, usernameExists } =
      await authRepository.existsByEmailOrUsername(email, username)

    if (emailExists) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS')
    }
    if (usernameExists) {
      throw new AppError('This username is already taken', 409, 'USERNAME_EXISTS')
    }

    const passwordHash = await hashPassword(input.password)
    const rawVerificationToken = generateOpaqueToken(32)
    const verificationTokenHash = hashOpaqueToken(rawVerificationToken)
    const verificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)

    const { userId } = await authRepository.createUserWithProfile({
      email,
      username,
      fullName: input.fullName.trim(),
      passwordHash,
      verificationTokenHash,
      verificationExpiresAt,
    })

    const user = await authRepository.getSafeUserById(userId)
    if (!user) {
      throw new AppError('Failed to load newly created user', 500, 'INTERNAL_ERROR')
    }

    const devMailPreview = await mailService.sendVerificationEmail(
      email,
      rawVerificationToken
    )

    await auditService.logAudit({
      actorUserId: userId,
      action: 'auth.register',
      resourceType: 'user',
      resourceId: userId,
      ipAddress: meta.ipAddress,
      metadata: { assignedRole: user.role },
    })

    return { user, devMailPreview }
  }

  public async login(
    input: { identifier: string; password: string },
    meta: {
      ipAddress: string | null
      deviceName: string | null
      browser: string | null
    }
  ): Promise<AuthSessionResult> {
    const userRecord = await authRepository.findUserByEmailOrUsername(input.identifier)
    if (!userRecord) {
      await auditService.logSecurityEvent({
        eventType: 'login_failed',
        severity: 'low',
        sourceIp: meta.ipAddress,
        details: { reason: 'unknown_identifier' },
      })
      throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS')
    }

    if (userRecord.account_status !== 'active') {
      await auditService.logSecurityEvent({
        userId: userRecord.id,
        eventType: 'login_blocked_inactive_account',
        severity: 'medium',
        sourceIp: meta.ipAddress,
        details: { accountStatus: userRecord.account_status },
      })
      throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS')
    }

    const validPassword = await verifyPassword(userRecord.password_hash, input.password)
    if (!validPassword) {
      await auditService.logSecurityEvent({
        userId: userRecord.id,
        eventType: 'login_failed',
        severity: 'medium',
        sourceIp: meta.ipAddress,
        details: { reason: 'invalid_password' },
      })
      throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS')
    }

    const refreshToken = generateOpaqueToken(48)
    const refreshTokenHash = hashOpaqueToken(refreshToken)
    const expiresAt = this.refreshExpiryDate()

    const { sessionId } = await authRepository.createSessionAndRefreshToken({
      userId: userRecord.id,
      refreshTokenHash,
      deviceName: meta.deviceName,
      browser: meta.browser,
      ipAddress: meta.ipAddress,
      expiresAt,
    })

    const accessToken = signAccessToken(userRecord.id, sessionId)
    const user = await authRepository.getSafeUserById(userRecord.id)
    if (!user) {
      throw new AppError('User record not found', 404, 'USER_NOT_FOUND')
    }

    await auditService.logAudit({
      actorUserId: userRecord.id,
      action: 'auth.login',
      resourceType: 'session',
      resourceId: sessionId,
      ipAddress: meta.ipAddress,
    })

    return { accessToken, refreshToken, user, sessionId }
  }

  public async refresh(
    rawRefreshToken: string | undefined,
    meta: { ipAddress: string | null }
  ): Promise<AuthSessionResult> {
    if (!rawRefreshToken) {
      throw new AppError('Refresh token is required', 401, 'MISSING_REFRESH_TOKEN')
    }

    const tokenHash = hashOpaqueToken(rawRefreshToken)
    const tokenRecord = await authRepository.findRefreshTokenByHash(tokenHash)
    if (!tokenRecord) {
      throw new AppError('Invalid refresh token', 401, 'INVALID_REFRESH_TOKEN')
    }

    // Benign concurrent refresh (e.g. two tabs, or two requests racing on page load):
    // the token was rotated moments ago and the session is still live. Ask the
    // client to retry with the newest cookie instead of treating it as theft.
    if (
      tokenRecord.used_at !== null &&
      tokenRecord.revoked_at === null &&
      Date.now() - new Date(tokenRecord.used_at).getTime() < REFRESH_REUSE_GRACE_MS
    ) {
      throw supersededRefreshError()
    }

    // Reuse detection: if a previously rotated token is presented again, revoke entire family & session
    if (tokenRecord.used_at !== null) {
      await authRepository.revokeTokenFamilyAndSession(
        tokenRecord.family_id,
        tokenRecord.session_id
      )
      await auditService.logSecurityEvent({
        userId: tokenRecord.user_id,
        eventType: 'refresh_token_reuse_detected',
        severity: 'high',
        sourceIp: meta.ipAddress,
        details: { familyId: tokenRecord.family_id, sessionId: tokenRecord.session_id },
      })
      throw new AppError(
        'Refresh token reuse detected. Session has been revoked.',
        401,
        'REFRESH_TOKEN_REUSE'
      )
    }

    if (
      tokenRecord.revoked_at !== null ||
      new Date(tokenRecord.expires_at) <= new Date()
    ) {
      throw new AppError('Refresh token expired or revoked', 401, 'REFRESH_TOKEN_EXPIRED')
    }

    const user = await authRepository.getSafeUserById(tokenRecord.user_id)
    if (!user || user.accountStatus !== 'active') {
      await authRepository.revokeTokenFamilyAndSession(
        tokenRecord.family_id,
        tokenRecord.session_id
      )
      throw new AppError('Account is not active', 401, 'ACCOUNT_INACTIVE')
    }

    const newRefreshToken = generateOpaqueToken(48)
    const newRefreshHash = hashOpaqueToken(newRefreshToken)
    const expiresAt = this.refreshExpiryDate()

    const rotated = await authRepository.rotateRefreshToken({
      oldTokenId: tokenRecord.id,
      sessionId: tokenRecord.session_id,
      userId: tokenRecord.user_id,
      familyId: tokenRecord.family_id,
      newTokenHash: newRefreshHash,
      expiresAt,
    })
    if (!rotated) {
      // Lost the race to a concurrent refresh of the same token.
      throw supersededRefreshError()
    }

    const accessToken = signAccessToken(user.id, tokenRecord.session_id)

    return {
      accessToken,
      refreshToken: newRefreshToken,
      user,
      sessionId: tokenRecord.session_id,
    }
  }

  public async logoutCurrent(
    userId: string | undefined,
    sessionId: string | undefined,
    rawRefreshToken: string | undefined,
    meta: { ipAddress: string | null }
  ): Promise<void> {
    if (userId && sessionId) {
      await authRepository.revokeSessionById(sessionId, userId)
      await auditService.logAudit({
        actorUserId: userId,
        action: 'auth.logout',
        resourceType: 'session',
        resourceId: sessionId,
        ipAddress: meta.ipAddress,
      })
      return
    }

    if (rawRefreshToken) {
      const tokenRecord = await authRepository.findRefreshTokenByHash(
        hashOpaqueToken(rawRefreshToken)
      )
      if (tokenRecord) {
        await authRepository.revokeTokenFamilyAndSession(
          tokenRecord.family_id,
          tokenRecord.session_id
        )
        await auditService.logAudit({
          actorUserId: tokenRecord.user_id,
          action: 'auth.logout',
          resourceType: 'session',
          resourceId: tokenRecord.session_id,
          ipAddress: meta.ipAddress,
        })
      }
    }
  }

  public async logoutAll(
    userId: string,
    meta: { ipAddress: string | null }
  ): Promise<void> {
    await authRepository.revokeAllUserSessions(userId)
    await auditService.logAudit({
      actorUserId: userId,
      action: 'auth.logout_all',
      resourceType: 'user',
      resourceId: userId,
      ipAddress: meta.ipAddress,
    })
  }

  public async verifyEmail(
    token: string,
    meta: { ipAddress: string | null }
  ): Promise<SafeUserView> {
    const tokenHash = hashOpaqueToken(token)
    const result = await authRepository.consumeEmailVerificationToken(tokenHash)
    if (!result) {
      throw new AppError(
        'Verification token is invalid or has expired',
        400,
        'INVALID_VERIFICATION_TOKEN'
      )
    }

    const user = await authRepository.getSafeUserById(result.userId)
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND')
    }

    await auditService.logAudit({
      actorUserId: result.userId,
      action: 'auth.email_verified',
      resourceType: 'user',
      resourceId: result.userId,
      ipAddress: meta.ipAddress,
    })

    return user
  }

  public async resendVerification(
    emailInput: string
  ): Promise<{ devMailPreview: MailPreview | null }> {
    const email = emailInput.trim().toLowerCase()
    const user = await authRepository.findUserByEmail(email)
    if (!user || user.email_verified) {
      return { devMailPreview: null }
    }

    const rawToken = generateOpaqueToken(32)
    await authRepository.createEmailVerificationToken(
      user.id,
      hashOpaqueToken(rawToken),
      new Date(Date.now() + 24 * 60 * 60 * 1000)
    )

    const devMailPreview = await mailService.sendVerificationEmail(user.email, rawToken)
    return { devMailPreview }
  }

  public async forgotPassword(
    emailInput: string
  ): Promise<{ devMailPreview: MailPreview | null }> {
    const email = emailInput.trim().toLowerCase()
    const user = await authRepository.findUserByEmail(email)
    if (!user || user.account_status !== 'active') {
      return { devMailPreview: null }
    }

    const rawToken = generateOpaqueToken(32)
    await authRepository.createPasswordResetToken(
      user.id,
      hashOpaqueToken(rawToken),
      new Date(Date.now() + 30 * 60 * 1000)
    )

    const devMailPreview = await mailService.sendPasswordResetEmail(user.email, rawToken)
    return { devMailPreview }
  }

  public async resetPassword(
    input: { token: string; newPassword: string },
    meta: { ipAddress: string | null }
  ): Promise<void> {
    const newHash = await hashPassword(input.newPassword)
    const result = await authRepository.consumePasswordResetTokenAndRevokeSessions(
      hashOpaqueToken(input.token),
      newHash
    )
    if (!result) {
      throw new AppError(
        'Password reset token is invalid or has expired',
        400,
        'INVALID_RESET_TOKEN'
      )
    }

    await auditService.logAudit({
      actorUserId: result.userId,
      action: 'auth.password_reset',
      resourceType: 'user',
      resourceId: result.userId,
      ipAddress: meta.ipAddress,
    })
  }

  public async listSessions(userId: string, currentSessionId: string) {
    const sessions = await authRepository.listUserSessions(userId)
    return sessions.map((s) => ({
      ...s,
      isCurrent: s.id === currentSessionId,
    }))
  }

  public async revokeSession(
    sessionId: string,
    actorUserId: string,
    meta: { ipAddress: string | null }
  ): Promise<void> {
    const revoked = await authRepository.revokeSessionById(sessionId, actorUserId)
    if (!revoked) {
      throw new AppError(
        'Session not found or not owned by user',
        404,
        'SESSION_NOT_FOUND'
      )
    }

    await auditService.logAudit({
      actorUserId,
      action: 'auth.session_revoked',
      resourceType: 'session',
      resourceId: sessionId,
      ipAddress: meta.ipAddress,
    })
  }
}

export const authService = new AuthService()
