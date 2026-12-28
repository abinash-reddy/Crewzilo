import { z } from 'zod'

export const suggestBodySchema = z
  .object({
    business: z
      .string()
      .trim()
      .min(15, 'Describe the business in at least one sentence.')
      .max(2000, 'Keep the description under 2,000 characters.'),
  })
  .strict()

/** Tools a suggested custom agent may ask for: real engine tools that need no key. */
export const CUSTOM_AGENT_TOOLS = ['calculator', 'date_time', 'text_stats', 'unit_convert', 'read_web_page'] as const

const line = (max: number) => z.string().trim().min(1).transform((s) => s.slice(0, max))

/** What the model must answer with. Anything else is refused and the keyword match is used. */
export const modelAnswerSchema = z.object({
  summary: line(300),
  agents: z
    .array(z.object({ slug: z.string().trim().min(1).max(200), reason: line(300), firstTask: line(1200) }))
    .min(1),
  customAgent: z
    .object({
      name: line(60),
      job: line(200),
      instructions: line(3000),
      firstTask: line(1200),
      tools: z.array(z.string()).default([]),
    })
    .nullish(),
})

export type ModelAnswer = z.infer<typeof modelAnswerSchema>
