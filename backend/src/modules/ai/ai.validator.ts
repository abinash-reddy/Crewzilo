import { z } from 'zod'
import { AI_PROVIDERS } from './ai.registry.js'

const provider = z.enum(AI_PROVIDERS)
// Keys are opaque; only shape is checked. Never echoed in validation errors.
const apiKey = z
  .string()
  .min(8, 'API key looks too short')
  .max(512, 'API key is too long')
  .regex(/^[\x21-\x7e]+$/, 'API key must not contain spaces or non-printable characters')
const label = z.string().trim().min(1).max(80)

export const createCredentialBodySchema = z
  .object({ provider, apiKey, label: label.optional(), validate: z.boolean().optional() })
  .strict()
export type CreateCredentialBody = z.infer<typeof createCredentialBodySchema>

export const updateCredentialBodySchema = z
  .object({ apiKey: apiKey.optional(), label: label.optional() })
  .strict()
  .refine((b) => b.apiKey !== undefined || b.label !== undefined, 'Provide apiKey or label')
export type UpdateCredentialBody = z.infer<typeof updateCredentialBodySchema>

export const credentialIdParamsSchema = z.object({ credentialId: z.string().uuid() })
export const providerParamsSchema = z.object({ providerId: provider })

export const modelsQuerySchema = z.object({
  provider: provider.optional(),
  scope: z.enum(['curated', 'all']).default('curated'),
})
export const statusQuerySchema = z.object({
  refresh: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
})
