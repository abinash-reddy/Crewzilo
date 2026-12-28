import { z } from 'zod'

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must be at most 128 characters long')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')

export const registerBodySchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(40, 'Username must be at most 40 characters')
      .regex(
        /^[a-zA-Z0-9._-]+$/,
        'Username may only contain letters, numbers, dots, underscores, and hyphens'
      ),
    email: z.string().trim().email('Enter a valid email address').max(255),
    password: strongPasswordSchema,
    passwordConfirmation: z.string(),
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    path: ['passwordConfirmation'],
    message: 'Password confirmation does not match password',
  })

export const loginBodySchema = z.object({
  identifier: z.string().trim().min(1, 'Email or username is required').max(255),
  password: z.string().min(1, 'Password is required').max(128),
})

export const verifyEmailBodySchema = z.object({
  token: z.string().trim().min(16, 'Invalid verification token'),
})

export const resendVerificationBodySchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(255),
})

export const forgotPasswordBodySchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(255),
})

export const resetPasswordBodySchema = z
  .object({
    token: z.string().trim().min(16, 'Invalid reset token'),
    newPassword: strongPasswordSchema,
    passwordConfirmation: z.string(),
  })
  .refine((data) => data.newPassword === data.passwordConfirmation, {
    path: ['passwordConfirmation'],
    message: 'Password confirmation does not match new password',
  })

export const sessionIdParamsSchema = z.object({
  sessionId: z.string().uuid('Invalid session ID'),
})
