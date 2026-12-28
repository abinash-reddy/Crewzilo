import fs from 'node:fs'

/**
 * Provider registry & seed loader (Phase 3).
 *
 * Model definitions live in `provider_models.seed.json` and the `provider_models`
 * database table rather than being hardcoded in TypeScript.
 */

export const AI_PROVIDERS = ['openai', 'anthropic', 'gemini', 'nvidia', 'groq', 'openrouter'] as const
export type AiProvider = (typeof AI_PROVIDERS)[number]

export const PROVIDER_LABELS: Record<AiProvider, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  gemini: 'Gemini',
  nvidia: 'NVIDIA',
  groq: 'Groq',
  openrouter: 'OpenRouter',
}

export interface ProviderInfo {
  id: AiProvider
  label: string
  /** Tool (function) calling through this platform's adapter. */
  supportsTools: boolean
  supportsStreaming: boolean
  /** Free-tier providers may use platform keys; paid-only providers require BYOK. */
  isFreeTier: boolean
}

export const PROVIDER_INFO: Record<AiProvider, ProviderInfo> = {
  openai: { id: 'openai', label: 'OpenAI', supportsTools: true, supportsStreaming: true, isFreeTier: false },
  anthropic: { id: 'anthropic', label: 'Anthropic', supportsTools: true, supportsStreaming: true, isFreeTier: false },
  gemini: { id: 'gemini', label: 'Gemini', supportsTools: true, supportsStreaming: true, isFreeTier: true },
  nvidia: { id: 'nvidia', label: 'NVIDIA', supportsTools: false, supportsStreaming: true, isFreeTier: true },
  groq: { id: 'groq', label: 'Groq', supportsTools: true, supportsStreaming: true, isFreeTier: true },
  openrouter: { id: 'openrouter', label: 'OpenRouter', supportsTools: true, supportsStreaming: true, isFreeTier: true },
}

export interface RegistryModel {
  provider: AiProvider
  /** Native provider model id sent to the API. */
  id: string
  displayName: string
  /** Studio display names that map to this model (case-insensitive). */
  aliases: string[]
  /** ISO date of a real, successful completion through our adapter; null if not verified. */
  generationVerifiedAt: string | null
  isFreeTier: boolean
  trainingNotice: string | null
}

interface SeedModelEntry {
  provider: AiProvider
  model_id: string
  display_name: string
  aliases?: string[]
  generation_verified_at?: string | null
  is_free_tier?: boolean
  training_notice?: string | null
}

function loadSeedModels(): RegistryModel[] {
  const raw = fs.readFileSync(new URL('./provider_models.seed.json', import.meta.url), 'utf8')
  const entries = JSON.parse(raw) as SeedModelEntry[]
  return entries.map((e) => ({
    provider: e.provider,
    id: e.model_id,
    displayName: e.display_name,
    aliases: e.aliases ?? [],
    generationVerifiedAt: e.generation_verified_at ? e.generation_verified_at.slice(0, 10) : null,
    isFreeTier: Boolean(e.is_free_tier),
    trainingNotice: e.training_notice ?? null,
  }))
}

export const MODEL_REGISTRY: RegistryModel[] = loadSeedModels()

const NATIVE_ID = /^[a-z0-9][a-z0-9._-]{1,79}$/
const SLASH_ID = /^[a-z0-9][a-z0-9._-]{0,39}\/[a-z0-9][a-z0-9.:_-]{0,79}$/

/** Studio provider label ("Gemini", "OpenAI") -> provider id, or null if unsupported. */
export function normaliseProvider(name: string): AiProvider | null {
  const key = name.trim().toLowerCase()
  if (key === 'google') return 'gemini'
  return (AI_PROVIDERS as readonly string[]).includes(key) ? (key as AiProvider) : null
}

export function isProvider(value: unknown): value is AiProvider {
  return typeof value === 'string' && (AI_PROVIDERS as readonly string[]).includes(value)
}

export function findModel(provider: AiProvider, model: string): RegistryModel | undefined {
  const key = model.trim().toLowerCase()
  return MODEL_REGISTRY.find((m) => m.provider === provider && (m.id === model.trim() || m.aliases.includes(key)))
}

/**
 * Resolves a studio display name or a native id to a native model id.
 * Returns null when the value is neither a registry model nor a well-formed id.
 */
export function resolveModelId(provider: AiProvider, model: string): string | null {
  const known = findModel(provider, model)
  if (known) return known.id
  const native = model.trim()
  if (provider === 'nvidia' || provider === 'openrouter') return SLASH_ID.test(native) ? native : null
  // Groq uses both forms: 'openai/gpt-oss-120b' and 'allam-2-7b'.
  if (provider === 'groq') return SLASH_ID.test(native) || NATIVE_ID.test(native) ? native : null
  return NATIVE_ID.test(native) ? native : null
}
