import { z } from 'zod'

const uuid = z.string().uuid()
const MAX_JSON_BYTES = 200_000

const jsonSize = (label: string) => (value: unknown) =>
  JSON.stringify(value ?? null).length <= MAX_JSON_BYTES ||
  `${label} is too large (max ${MAX_JSON_BYTES / 1000} KB)`

const nonEmpty = (body: Record<string, unknown>) =>
  Object.values(body).some((v) => v !== undefined)

// ---------------------------------------------------------------------------
// Params
// ---------------------------------------------------------------------------

export const agentIdParamsSchema = z.object({ agentId: uuid })
export const versionParamsSchema = z.object({ agentId: uuid, versionId: uuid })
export const reviewParamsSchema = z.object({ agentId: uuid, reviewId: uuid })

// ---------------------------------------------------------------------------
// Shared fields
// ---------------------------------------------------------------------------

export const visibilitySchema = z.enum(['private', 'team', 'public', 'unlisted'])
export const agentStatusSchema = z.enum(['draft', 'published', 'unpublished', 'archived'])

const tagsSchema = z
  .array(z.string().trim().min(1).max(40))
  .max(10, 'At most 10 tags')
  .transform((tags) => Array.from(new Map(tags.map((t) => [t.toLowerCase(), t])).values()))

const iconSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9-]{1,64}$/, 'iconName must be a lowercase icon key such as "code"')

/** Agent working configuration (the creation studio's model, prompt and graph). */
export const agentConfigSchema = z
  .object({
    modelProvider: z.string().trim().max(40).optional(),
    modelVariant: z.string().trim().max(80).optional(),
    temperature: z.number().min(0).max(2).optional(),
    maxTokens: z.number().int().min(1).max(1_000_000).optional(),
    responseFormat: z.string().trim().max(40).optional(),
    personality: z.string().trim().max(60).optional(),
    systemInstructions: z.string().max(20_000).optional(),
    /** Facts the agent may rely on; sent to the model after its instructions. */
    knowledge: z.string().max(8_000).optional(),
    /** Example requests shown to people before they type their own. */
    starterPrompts: z.array(z.string().trim().min(1).max(500)).max(4).optional(),
    workflow: z
      .object({
        nodes: z.array(z.record(z.unknown())).max(200),
        edges: z.array(z.record(z.unknown())).max(500),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine(jsonSize('config'))

/** Listing price metadata only: no payment is processed in this step. */
export const pricingSchema = z
  .object({
    tier: z.enum(['free', 'c402', 'custom']),
    priceAda: z.number().min(0).max(1_000_000).optional(),
    freeTrial: z.boolean().optional(),
    dailyLimit: z.number().int().min(0).max(1_000_000).optional(),
  })
  .strict()

// ---------------------------------------------------------------------------
// Agents
// ---------------------------------------------------------------------------

const agentFields = {
  name: z.string().trim().min(2).max(140),
  shortDescription: z.string().trim().min(1).max(280),
  fullDescription: z.string().trim().max(10_000).nullable().optional(),
  categoryId: uuid.nullable().optional(),
  tags: tagsSchema.optional(),
  iconName: iconSchema.nullable().optional(),
  config: agentConfigSchema.optional(),
  pricing: pricingSchema.optional(),
}

export const createAgentBodySchema = z
  .object({
    ...agentFields,
    visibility: visibilitySchema.default('private'),
    /** Team association: the workspace the agent belongs to (null = personal). */
    workspaceId: uuid.nullable().optional(),
  })
  .strict()

export const updateAgentBodySchema = z
  .object({
    name: agentFields.name.optional(),
    shortDescription: agentFields.shortDescription.optional(),
    fullDescription: agentFields.fullDescription,
    categoryId: agentFields.categoryId,
    tags: agentFields.tags,
    iconName: agentFields.iconName,
    config: agentFields.config,
    pricing: agentFields.pricing,
    visibility: visibilitySchema.optional(),
  })
  .strict()
  .refine(nonEmpty, 'Provide at least one field to update')

export const listAgentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.enum(['updatedAt', 'createdAt', 'name']).default('updatedAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  search: z.string().trim().max(120).optional(),
  status: agentStatusSchema.optional(),
  visibility: visibilitySchema.optional(),
  workspaceId: uuid.optional(),
  categoryId: uuid.optional(),
  /** mine = agents you created; all = also team agents you can see. */
  scope: z.enum(['all', 'mine']).default('all'),
})

export const duplicateAgentBodySchema = z
  .object({
    name: z.string().trim().min(2).max(140).optional(),
    /** Target workspace for the copy; omitted = same as the source, null = personal. */
    workspaceId: uuid.nullable().optional(),
  })
  .strict()

export const notesBodySchema = z
  .object({ notes: z.string().trim().max(500).optional() })
  .strict()

export const publishAgentBodySchema = z
  .object({
    /** Release to publish with the agent; defaults to the current or latest draft version. */
    versionId: uuid.optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .strict()

export const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

// ---------------------------------------------------------------------------
// Tools
// ---------------------------------------------------------------------------

export const updateToolsBodySchema = z
  .object({
    tools: z
      .array(
        z
          .object({
            toolKey: z
              .string()
              .trim()
              .regex(/^[a-z0-9][a-z0-9_-]{0,63}$/, 'toolKey must be a lowercase key such as "web-search"'),
            toolName: z.string().trim().min(1).max(120),
            description: z.string().trim().max(1000).nullable().optional(),
            isEnabled: z.boolean().default(true),
            config: z.record(z.unknown()).default({}).refine(jsonSize('tool config')),
          })
          .strict()
      )
      .max(50, 'At most 50 tools'),
  })
  .strict()
  .refine(
    (b) => new Set(b.tools.map((t) => t.toolKey)).size === b.tools.length,
    'Each toolKey may appear only once'
  )

// ---------------------------------------------------------------------------
// Versions
// ---------------------------------------------------------------------------

/** Semantic version "MAJOR.MINOR.PATCH"; a leading "v" is accepted and dropped. */
export const versionNumberSchema = z
  .string()
  .trim()
  .regex(/^v?\d{1,4}\.\d{1,4}\.\d{1,4}$/, 'versionNumber must look like 1.2.0')
  .transform((v) => v.replace(/^v/, ''))

const changelogEntriesSchema = z
  .array(
    z
      .object({
        category: z.enum(['Added', 'Improved', 'Fixed']),
        text: z.string().trim().min(1).max(300),
      })
      .strict()
  )
  .max(50)

const versionContentFields = {
  title: z.string().trim().max(160).nullable().optional(),
  changelog: z.string().trim().max(5000).nullable().optional(),
  changelogEntries: changelogEntriesSchema.optional(),
  systemPrompt: z.string().max(20_000).nullable().optional(),
  modelConfig: z.record(z.unknown()).refine(jsonSize('modelConfig')).optional(),
  workflowSnapshot: z.record(z.unknown()).refine(jsonSize('workflowSnapshot')).optional(),
}

export const createVersionBodySchema = z
  .object({ versionNumber: versionNumberSchema.optional(), ...versionContentFields })
  .strict()

export const updateVersionBodySchema = z
  .object({ ...versionContentFields, status: z.literal('archived').optional() })
  .strict()
  .refine(nonEmpty, 'Provide at least one field to update')

export const rollbackBodySchema = z
  .object({
    versionNumber: versionNumberSchema.optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .strict()

// ---------------------------------------------------------------------------
// Reviews & favourites
// ---------------------------------------------------------------------------

export const createReviewBodySchema = z
  .object({
    rating: z.number().int().min(1).max(5),
    title: z.string().trim().max(160).nullable().optional(),
    comment: z.string().trim().max(2000).nullable().optional(),
  })
  .strict()

export const updateReviewBodySchema = z
  .object({
    rating: z.number().int().min(1).max(5).optional(),
    title: z.string().trim().max(160).nullable().optional(),
    comment: z.string().trim().max(2000).nullable().optional(),
  })
  .strict()
  .refine(nonEmpty, 'Provide at least one field to update')

export const reviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  sort: z.enum(['newest', 'highest', 'lowest']).default('newest'),
})

export const favoritesQuerySchema = historyQuerySchema

// ---------------------------------------------------------------------------
// Marketplace
// ---------------------------------------------------------------------------

/** "a,b" or repeated ?x=a&x=b; idempotent, so re-parsing parsed input is safe. */
const csv = (max: number, item: z.ZodString) =>
  z.preprocess((v) => {
    const parts = typeof v === 'string' ? [v] : Array.isArray(v) ? v.map(String) : null
    if (!parts) return v
    return parts.flatMap((p) => p.split(',')).map((p) => p.trim()).filter(Boolean)
  }, z.array(item).max(max))

export const marketplaceQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  search: z.string().trim().max(120).optional(),
  /** Comma-separated category slugs. */
  category: csv(10, z.string().regex(/^[a-z0-9-]{1,80}$/)).optional(),
  /** Comma-separated tags; an agent matches when it has any of them. */
  tags: csv(10, z.string().min(1).max(40)).optional(),
  pricing: z.enum(['free', 'paid']).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  sort: z.enum(['popular', 'rating', 'newest', 'name']).default('popular'),
})

export type CreateAgentBody = z.infer<typeof createAgentBodySchema>
export type UpdateAgentBody = z.infer<typeof updateAgentBodySchema>
export type ListAgentsQuery = z.infer<typeof listAgentsQuerySchema>
export type UpdateToolsBody = z.infer<typeof updateToolsBodySchema>
export type CreateVersionBody = z.infer<typeof createVersionBodySchema>
export type UpdateVersionBody = z.infer<typeof updateVersionBodySchema>
export type MarketplaceQuery = z.infer<typeof marketplaceQuerySchema>
export type ReviewsQuery = z.infer<typeof reviewsQuerySchema>
