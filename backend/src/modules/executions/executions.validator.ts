import { z } from 'zod'
import { EXECUTION_STATUSES } from './executions.types.js'

const uuid = z.string().uuid()

const csv = <T extends z.ZodTypeAny>(item: T) =>
  z.preprocess((v) => {
    if (v === undefined || v === '') return undefined
    if (Array.isArray(v)) return v
    return String(v)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  }, z.array(item).max(10).optional())

/**
 * Optional per-run limits. Each value may only LOWER the server maximum: the
 * service rejects anything above it (LIMIT_EXCEEDS_MAXIMUM) rather than
 * silently clamping, so callers learn the real ceiling.
 */
export const runConfigSchema = z
  .object({
    timeoutMs: z.number().int().min(1_000).optional(),
    maxSteps: z.number().int().min(3).optional(),
    maxToolCalls: z.number().int().min(0).optional(),
    maxOutputChars: z.number().int().min(100).optional(),
  })
  .strict()

export const createExecutionBodySchema = z
  .object({
    agentId: uuid,
    versionId: uuid.optional(),
    input: z
      .object({
        message: z.string().trim().min(1, 'Message is required'),
        context: z
          .record(z.unknown())
          .refine((v) => JSON.stringify(v).length <= 10_000, 'context must be at most 10 KB')
          .optional(),
      })
      .strict(),
    config: runConfigSchema.optional(),
    /**
     * Per-run model override. Allowed for agent editors, or for anyone when the
     * version sets modelConfig.allowModelOverride = true.
     */
    model: z
      .object({
        provider: z.string().trim().min(1).max(40),
        model: z.string().trim().min(1).max(120).regex(/^[A-Za-z0-9][A-Za-z0-9 ._/-]{0,119}$/, 'Invalid model id'),
      })
      .strict()
      .optional(),
    /** How a paid agent's run is paid for. Free runs and editors' test runs ignore it. */
    payment: z
      .discriminatedUnion('method', [
        z.object({ method: z.literal('credits') }).strict(),
        z.object({ method: z.literal('c402'), receiptId: z.string().trim().min(8).max(128) }).strict(),
      ])
      .optional(),
    idempotencyKey: z
      .string()
      .trim()
      .min(8)
      .max(128)
      .regex(/^[A-Za-z0-9._:-]+$/, 'idempotencyKey may only contain letters, digits and . _ : -')
      .optional(),
  })
  .strict()
export type CreateExecutionBody = z.infer<typeof createExecutionBodySchema>

export const executionIdParamsSchema = z.object({ executionId: uuid })
export const artifactParamsSchema = z.object({ executionId: uuid, artifactId: uuid })

export const listExecutionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: csv(z.enum(EXECUTION_STATUSES)),
  agentId: uuid.optional(),
  /** Workspace history: Owners/Admins see every member's runs, others only their own. */
  workspaceId: uuid.optional(),
})
export type ListExecutionsQuery = z.infer<typeof listExecutionsQuerySchema>

export const logsQuerySchema = z.object({
  /** Cursor: return logs with seq greater than this. */
  afterSeq: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(500).default(200),
})
export type LogsQuery = z.infer<typeof logsQuerySchema>
