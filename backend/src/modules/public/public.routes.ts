import crypto from 'node:crypto'
import { Router, type NextFunction, type Request, type Response } from 'express'
import { z } from 'zod'
import { dbPool } from '../../config/database.js'
import { env } from '../../config/env.js'
import { AppError, sendSuccess } from '../../utils/apiResponse.js'
import { configuredFallback, configuredSecondFallback } from '../ai/ai.modelRouter.js'
import { EngineClient } from '../executions/engine.client.js'

export const publicRouter = Router()

/**
 * GET /api/v1/config/public (WAL-1, WAL-11, C402-12)
 * Single source of truth for network badge, explorer URL, and platform fee.
 */
const sendPublicConfig = (_req: Request, res: Response) => {
  const net = env.CARDANO_NETWORK
  const explorerBaseUrl =
    net === 'preview'
      ? 'https://preview.cardanoscan.io'
      : 'https://preprod.cardanoscan.io'
  sendSuccess(res, {
    cardanoNetwork: net,
    networkLabel: `Cardano ${net.charAt(0).toUpperCase() + net.slice(1)} testnet · test money only`,
    explorerBaseUrl,
    platformFeeBps: env.PLATFORM_FEE_BPS,
    platformFeePercent: Number((env.PLATFORM_FEE_BPS / 100).toFixed(2)),
    cardanoMode: env.PLATFORM_CARDANO_ADDRESS && (env.KOIOS_API_TOKEN || env.DEMETER_API_URL) ? 'live' : 'simulation',
    testnetAdaInrRate: env.TESTNET_ADA_INR_RATE,
  })
}

publicRouter.get('/config/public', sendPublicConfig)
publicRouter.get('/public', sendPublicConfig)

const tryBodySchema = z
  .object({
    input: z.string().trim().min(1, 'Please enter an input for the agent').max(2000, 'Without an account, input is limited to 2,000 characters'),
  })
  .strict()

const GUEST_DAILY_LIMIT = env.GUEST_RUNS_PER_DAY
const guestUsage = new Map<string, { day: string; count: number }>()

function checkGuestQuota(ip: string): { allowed: boolean; remaining: number } {
  const day = new Date().toISOString().slice(0, 10)
  const key = ip || 'unknown'
  const rec = guestUsage.get(key)
  if (!rec || rec.day !== day) {
    guestUsage.set(key, { day, count: 1 })
    return { allowed: true, remaining: GUEST_DAILY_LIMIT - 1 }
  }
  if (rec.count >= GUEST_DAILY_LIMIT) {
    return { allowed: false, remaining: 0 }
  }
  rec.count += 1
  return { allowed: true, remaining: GUEST_DAILY_LIMIT - rec.count }
}

function refundGuestRun(ip: string): void {
  const rec = guestUsage.get(ip || 'unknown')
  if (rec && rec.count > 0) rec.count -= 1
}

/**
 * POST /api/v1/public/agents/:slug/try
 * Runs a real, bounded guest execution of a published non-test agent via the
 * AI engine (max 2,000 char input, max 2,000 output tokens, GUEST_RUNS_PER_DAY runs per address).
 */
publicRouter.post('/agents/:slug/try', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = tryBodySchema.safeParse(req.body)
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid input', 400, 'INVALID_INPUT')
    }

    const slugOrId = String(req.params.slug).trim()
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId)
    const agRes = await dbPool.query<{
      id: string
      name: string
      slug: string
      short_description: string
      version_id: string | null
      version_number: string | null
      system_prompt: string | null
    }>(
      `SELECT a.id, a.name, a.slug, a.short_description,
              v.id AS version_id, v.version_number, v.system_prompt
       FROM agents a
       LEFT JOIN agent_versions v ON v.id = a.current_published_version_id
       WHERE ${isUuid ? 'a.id = $1' : 'LOWER(a.slug) = LOWER($1)'}
         AND a.status = 'published'
         AND a.visibility = 'public'
         AND a.is_test = FALSE
       LIMIT 1`,
      [slugOrId]
    )
    const agent = agRes.rows[0]
    if (!agent) {
      throw new AppError('Published agent not found', 404, 'AGENT_NOT_FOUND')
    }

    const quota = checkGuestQuota(req.ip ?? 'unknown')
    if (!quota.allowed) {
      throw new AppError(
        `You have used today's ${GUEST_DAILY_LIMIT} free runs. Sign in to keep going.`,
        429,
        'GUEST_LIMIT_REACHED'
      )
    }

    const toolsRes = await dbPool.query<{ tool_key: string; tool_name: string }>(
      `SELECT tool_key, tool_name FROM agent_tools WHERE agent_id = $1 AND is_enabled = TRUE`,
      [agent.id]
    )
    // Only pass tools registered in ai-engine and safe for guest runs
    const safeToolKeys = new Set(['calculator', 'json_transform', 'file_reader', 'date_time', 'text_stats', 'unit_convert', 'split_bill', 'stock_plan', 'invoice_check'])
    const tools = toolsRes.rows
      .filter((t) => safeToolKeys.has(t.tool_key))
      .map((t) => ({ toolKey: t.tool_key }))

    const engine = new EngineClient()
    if (!engine.configured) {
      throw new AppError(
        'Execution engine token is not configured on the backend. Add ENGINE_INTERNAL_TOKEN to backend/.env.',
        503,
        'ENGINE_NOT_CONFIGURED'
      )
    }

    const executionId = crypto.randomUUID()
    const startedAt = Date.now()
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 45_000)

    const payload = {
      executionId,
      executionType: 'agent_chat',
      agent: {
        id: agent.id,
        name: agent.name,
      },
      version: {
        id: agent.version_id ?? executionId,
        versionNumber: agent.version_number ?? '1.0.0',
        systemPrompt:
          agent.system_prompt ??
          `You are ${agent.name}. ${agent.short_description} Respond clearly in formatted Markdown.`,
        modelConfig: {
          modelProvider: 'Gemini',
          modelVariant: 'gemini-2.5-flash',
          temperature: 0.2,
          maxTokens: 2000,
          responseFormat: 'Markdown',
        },
      },
      tools,
      input: {
        message: parsed.data.input,
      },
      limits: {
        timeoutMs: 45_000,
        maxSteps: 20,
        maxToolCalls: 10,
        maxOutputChars: 8_000,
      },
      routing: {
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        fallback: configuredFallback(),
        secondFallback: configuredSecondFallback(),
        stream: true,
      },
    }

    let outputText = ''
    let inputTokens: number | null = null
    let outputTokens: number | null = null
    let totalTokens: number | null = null
    let engineError: { code: string; message: string } | null = null
    let provider = payload.routing.provider
    let model = payload.routing.model
    const steps: Array<{ name: string; type: string; status: string; durationMs?: number }> = []

    type EngineStep = { index?: number; name?: string; stepType?: string; status?: string; durationMs?: number }
    type EngineMetrics = { inputTokens?: number | null; outputTokens?: number | null; provider?: string | null; model?: string | null }
    try {
      const start = await engine.start(payload, controller.signal)
      for await (const ev of start.events) {
        const step = (ev.step ?? {}) as EngineStep
        if (ev.type === 'step_started') {
          steps[Number(step.index ?? steps.length)] = { name: String(step.name ?? 'Step'), type: String(step.stepType ?? ''), status: 'running' }
        } else if (ev.type === 'step_finished') {
          const known = steps[Number(step.index)]
          if (known) {
            known.status = String(step.status ?? 'completed')
            if (typeof step.durationMs === 'number') known.durationMs = step.durationMs
          }
        } else if (ev.type === 'result') {
          outputText = String((ev.output as { text?: unknown } | undefined)?.text ?? '')
          const metrics = (ev.metrics ?? {}) as EngineMetrics
          inputTokens = metrics.inputTokens ?? null
          outputTokens = metrics.outputTokens ?? null
          totalTokens = inputTokens !== null && outputTokens !== null ? inputTokens + outputTokens : null
          provider = (metrics.provider as typeof provider) ?? provider
          model = metrics.model ?? model
        } else if (ev.type === 'error') {
          const e = (ev.error ?? {}) as { code?: string; message?: string }
          engineError = { code: String(e.code ?? 'ENGINE_ERROR'), message: String(e.message ?? 'The agent could not finish this run') }
        }
      }
    } finally {
      clearTimeout(timer)
    }

    // A run that failed or said nothing is an error, never a made-up answer, and is not counted.
    if (engineError || !outputText.trim()) {
      refundGuestRun(req.ip ?? 'unknown')
      throw new AppError(engineError?.message ?? 'The model returned an empty answer. Please run it again.', 502, engineError?.code ?? 'EMPTY_ANSWER')
    }

    sendSuccess(res, {
      executionId,
      agent: { id: agent.id, name: agent.name, slug: agent.slug },
      provider,
      model,
      outputText,
      steps,
      durationMs: Date.now() - startedAt,
      usage: { inputTokens, outputTokens, totalTokens },
      guestRunsRemaining: quota.remaining,
    })
  } catch (err) {
    next(err)
  }
})

/**
 * GET /api/v1/public/stats
 * Real aggregate counts from PostgreSQL. The landing page hides the stats
 * section until each metric meets PUBLIC_STATS_MIN_AGENTS.
 */
publicRouter.get('/stats', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [agentsRes, execRes, usersRes] = await Promise.all([
      dbPool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM agents
         WHERE status = 'published' AND visibility = 'public'`
      ),
      dbPool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM executions
         WHERE status IN ('completed', 'succeeded')`
      ),
      dbPool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM users
         WHERE account_status = 'active'`
      ),
    ])

    const publishedAgents = Number(agentsRes.rows[0]?.count ?? 0)
    const completedRuns = Number(execRes.rows[0]?.count ?? 0)
    const developers = Number(usersRes.rows[0]?.count ?? 0)
    const minAgentsThreshold = env.PUBLIC_STATS_MIN_AGENTS

    sendSuccess(res, {
      publishedAgents,
      completedRuns,
      developers,
      minAgentsThreshold,
      visible: publishedAgents >= minAgentsThreshold,
    })
  } catch (err) {
    next(err)
  }
})

/**
 * GET /api/v1/public/pricing
 * Real server-configured pricing teaser and platform fee.
 */
publicRouter.get('/pricing', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const plansRes = await dbPool.query<{
      code: string
      name: string
      description: string | null
      price_ada: string
      billing_interval: string
      execution_limit_monthly: number | null
      features: unknown
    }>(
      `SELECT code, name, description, price_ada, billing_interval, execution_limit_monthly, features
       FROM pricing_plans
       WHERE is_active = TRUE
       ORDER BY price_ada ASC`
    )

    sendSuccess(res, {
      freeToExplore: true,
      payPerRunSupported: true,
      platformFeeBps: env.PLATFORM_FEE_BPS,
      platformFeePercent: Number((env.PLATFORM_FEE_BPS / 100).toFixed(2)),
      cardanoNetwork: 'preprod',
      plans: plansRes.rows.map((p) => ({
        code: p.code,
        name: p.name,
        description: p.description,
        priceAda: p.price_ada,
        billingInterval: p.billing_interval,
        executionLimitMonthly: p.execution_limit_monthly,
        features: Array.isArray(p.features) ? p.features : [],
      })),
    })
  } catch (err) {
    next(err)
  }
})
