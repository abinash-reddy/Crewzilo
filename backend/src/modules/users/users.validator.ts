import { z } from 'zod'
import { listQuerySchema } from '../../validators/common.validator.js'

export const usersListQuerySchema = listQuerySchema.extend({
  status: z.enum(['active', 'pending', 'suspended', 'deactivated']).optional(),
  sortBy: z.enum(['createdAt', 'username', 'email', 'fullName']).default('createdAt'),
})

export const userIdParamsSchema = z.object({
  id: z.string().uuid('Invalid user ID'),
})

export const updateMeBodySchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  username: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[a-zA-Z0-9._-]+$/)
    .optional(),
  email: z.string().trim().email().max(255).optional(),
  title: z.string().trim().max(160).optional(),
  bio: z.string().trim().max(300).optional(),
  location: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  websiteUrl: z.string().trim().max(255).optional(),
  avatarUrl: z.string().trim().max(500).optional(),
  socialLinks: z.record(z.string()).optional(),
  skills: z.array(z.string().trim().min(1).max(40)).max(25).optional(),
  interests: z.array(z.string().trim().min(1).max(40)).max(25).optional(),
  categories: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
})

export const adminUpdateUserBodySchema = z.object({
  accountStatus: z.enum(['active', 'pending', 'suspended', 'deactivated']).optional(),
  fullName: z.string().trim().min(2).max(120).optional(),
  title: z.string().trim().max(160).optional(),
})
