import { env } from '../config/env.js'
import { logger } from '../config/logger.js'

export interface MailPreview {
  provider: 'dev-preview-mock'
  delivered: false
  to: string
  subject: string
  previewPath: string
  note: string
}

export interface EmailProvider {
  sendVerificationEmail(email: string, token: string): Promise<MailPreview | null>
  sendPasswordResetEmail(email: string, token: string): Promise<MailPreview | null>
  sendTeamInvitationEmail(
    email: string,
    teamName: string,
    invitationId: string,
    token: string
  ): Promise<MailPreview | null>
}

/**
 * Development-only mail preview adapter.
 * Never claims emails were delivered via a real SMTP/API provider.
 */
class DevMailPreviewAdapter implements EmailProvider {
  public async sendVerificationEmail(
    email: string,
    token: string
  ): Promise<MailPreview | null> {
    if (env.NODE_ENV === 'production') {
      logger.warn({ email }, 'Email provider not configured; verification email not sent')
      return null
    }

    const previewPath = `/verify-email?token=${encodeURIComponent(token)}`
    logger.info({ email }, 'Generated local dev email verification preview')
    return {
      provider: 'dev-preview-mock',
      delivered: false,
      to: email,
      subject: 'Verify your Crewzilo account (Dev Preview)',
      previewPath,
      note: 'No real email provider is configured. Use this local preview link for development testing.',
    }
  }

  public async sendPasswordResetEmail(
    email: string,
    token: string
  ): Promise<MailPreview | null> {
    if (env.NODE_ENV === 'production') {
      logger.warn({ email }, 'Email provider not configured; reset email not sent')
      return null
    }

    const previewPath = `/reset-password?token=${encodeURIComponent(token)}`
    logger.info({ email }, 'Generated local dev password reset preview')
    return {
      provider: 'dev-preview-mock',
      delivered: false,
      to: email,
      subject: 'Reset your Crewzilo password (Dev Preview)',
      previewPath,
      note: 'No real email provider is configured. Use this local preview link for development testing.',
    }
  }

  public async sendTeamInvitationEmail(
    email: string,
    teamName: string,
    invitationId: string,
    token: string
  ): Promise<MailPreview | null> {
    if (env.NODE_ENV === 'production') {
      logger.warn({ email, teamName }, 'Email provider not configured; invitation email not sent')
      return null
    }

    const previewPath = `/app/developer/team?invitationId=${encodeURIComponent(invitationId)}&token=${encodeURIComponent(token)}`
    logger.info({ email, teamName }, 'Generated local dev team invitation preview')
    return {
      provider: 'dev-preview-mock',
      delivered: false,
      to: email,
      subject: `Invitation to join ${teamName} on Crewzilo (Dev Preview)`,
      previewPath,
      note: 'No real email provider is configured. Use this local preview link for development testing.',
    }
  }
}

export const mailService: EmailProvider = new DevMailPreviewAdapter()
