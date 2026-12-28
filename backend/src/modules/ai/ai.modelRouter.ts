import { env } from '../../config/env.js'
import { AppError } from '../../utils/apiResponse.js'
import type { EngineCatalog } from '../executions/engine.client.js'
import {
  PROVIDER_INFO,
  PROVIDER_LABELS,
  normaliseProvider,
  resolveModelId,
  type AiProvider,
} from './ai.registry.js'

/**
 * ModelRouter: decides which provider and model a run uses.
 *
 * Order: an authorised per-run override, else the agent version's model, else
 * AI_DEFAULT_PROVIDER / AI_DEFAULT_MODEL. The chosen model is never swapped
 * silently: an unsupported or unknown model is rejected (MODEL_NOT_AVAILABLE).
 *
 * The only switch is the configured, visible fallback (AI_FALLBACK_*). It is
 * attached when it differs from the primary and is itself usable, and the
 * engine uses it only when the primary's credential is missing, rejected or out
 * of quota. Every switch is logged on the run and shown in its result.
 */

export interface RoutingTarget {
  provider: AiProvider
  model: string
}

export interface RoutingDecision extends RoutingTarget {
  fallback: RoutingTarget | null
  secondFallback: RoutingTarget | null
  stream: boolean
  source: 'override' | 'agent' | 'default'
  /** True when the primary looks unusable now and the run is expected to use the fallback. */
  expectFallback: boolean
}

export interface RouteInput {
  modelConfig: { modelProvider?: unknown; modelVariant?: unknown }
  override?: { provider: string; model: string }
  toolCount: number
  /** Providers the runner has a saved credential for. */
  userProviders: ReadonlySet<AiProvider>
  /** Engine catalog; null when unavailable (availability is then checked at run time). */
  catalog: EngineCatalog | null
}

const unavailable = (message: string, details: Record<string, unknown>) =>
  new AppError(message, 422, 'MODEL_NOT_AVAILABLE', details)

function target(providerName: string, model: string): RoutingTarget {
  const provider = normaliseProvider(providerName)
  if (!provider) {
    throw unavailable(`Provider '${providerName.slice(0, 40)}' is not supported by this platform`, {
      reason: 'unsupported_provider',
      provider: providerName.slice(0, 40),
    })
  }
  const id = resolveModelId(provider, model)
  if (!id) {
    throw unavailable(`Model '${model.slice(0, 80)}' is not available for ${PROVIDER_LABELS[provider]}`, {
      reason: 'unknown_model',
      provider,
    })
  }
  return { provider, model: id }
}

type Usability = { ok: true } | { ok: false; code: string; reason: string }

/** Whether a target can run now, judged from the catalog and the runner's credentials. */
export function usability(t: RoutingTarget, input: Pick<RouteInput, 'userProviders' | 'catalog'>): Usability {
  const { catalog } = input
  if (!catalog || catalog.providerMode === 'mock') return { ok: true }
  if (input.userProviders.has(t.provider)) return { ok: true } // validated per run by the provider itself
  if (!PROVIDER_INFO[t.provider].isFreeTier) {
    return {
      ok: false,
      code: 'BYOK_REQUIRED',
      reason: `${PROVIDER_LABELS[t.provider]} requires your own API key (BYOK)`,
    }
  }
  const entry = catalog.providers[t.provider]
  if (!entry || entry.keyStatus === 'not_configured') {
    return { ok: false, code: 'PROVIDER_NOT_CONFIGURED', reason: `${PROVIDER_LABELS[t.provider]} is not configured on this server` }
  }
  if (entry.keyStatus === 'invalid') {
    return { ok: false, code: 'PROVIDER_AUTHENTICATION_FAILED', reason: `${PROVIDER_LABELS[t.provider]} rejected the server credential` }
  }
  if (entry.keyStatus === 'valid' && entry.models.length > 0 && !entry.models.some((m) => m.id === t.model)) {
    return { ok: false, code: 'MODEL_NOT_AVAILABLE', reason: `${PROVIDER_LABELS[t.provider]} does not list model '${t.model}'` }
  }
  // 'error' / 'unreachable': unknown right now; the run reports what happens.
  return { ok: true }
}

function configured(providerName: string, modelName: string): RoutingTarget | null {
  if (!providerName.trim() || !modelName.trim()) return null
  const provider = normaliseProvider(providerName)
  if (!provider) return null
  const model = resolveModelId(provider, modelName)
  return model ? { provider, model } : null
}

export const configuredFallback = () => configured(env.AI_FALLBACK_PROVIDER, env.AI_FALLBACK_MODEL)
export const configuredSecondFallback = () => configured(env.AI_SECOND_FALLBACK_PROVIDER, env.AI_SECOND_FALLBACK_MODEL)

const same = (a: RoutingTarget, b: RoutingTarget) => a.provider === b.provider && a.model === b.model

export function routeModel(input: RouteInput): RoutingDecision {
  let source: RoutingDecision['source']
  let primary: RoutingTarget
  const cfgProvider = typeof input.modelConfig.modelProvider === 'string' ? input.modelConfig.modelProvider.trim() : ''
  const cfgModel = typeof input.modelConfig.modelVariant === 'string' ? input.modelConfig.modelVariant.trim() : ''

  if (input.override) {
    source = 'override'
    primary = target(input.override.provider, input.override.model)
  } else if (cfgProvider && cfgModel) {
    source = 'agent'
    primary = target(cfgProvider, cfgModel)
  } else if (env.AI_DEFAULT_PROVIDER.trim() && env.AI_DEFAULT_MODEL.trim()) {
    source = 'default'
    primary = target(env.AI_DEFAULT_PROVIDER, env.AI_DEFAULT_MODEL)
  } else {
    throw unavailable('No model is configured for this agent and no server default is set', { reason: 'no_model' })
  }

  if (input.toolCount > 0 && !PROVIDER_INFO[primary.provider].supportsTools) {
    throw unavailable(
      `${PROVIDER_LABELS[primary.provider]} models cannot use tools on this platform yet; remove the tools or choose another provider`,
      { reason: 'tools_unsupported', provider: primary.provider }
    )
  }

  const check = usability(primary, input)
  // A model the provider does not offer is a configuration error, never a reason to switch.
  if (!check.ok && check.code === 'MODEL_NOT_AVAILABLE') {
    throw unavailable(check.reason, { reason: 'not_listed', provider: primary.provider, model: primary.model })
  }

  // Backups in order, without the primary itself and without any that cannot run this agent.
  const [fallback = null, secondFallback = null] = [configuredFallback(), configuredSecondFallback()].filter(
    (t, i, all): t is RoutingTarget =>
      t !== null &&
      !same(t, primary) &&
      !(i > 0 && all[0] && same(t, all[0])) &&
      !(input.toolCount > 0 && !PROVIDER_INFO[t.provider].supportsTools) &&
      usability(t, input).ok
  )

  if (!check.ok && !fallback) {
    throw new AppError(check.reason, 422, check.code, { provider: primary.provider, model: primary.model })
  }

  return { ...primary, fallback, secondFallback, stream: true, source, expectFallback: !check.ok }
}
