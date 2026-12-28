/**
 * Typed client for /ai (Step 7): provider catalog, model registry and the
 * caller's own provider credentials. Shapes mirror backend/src/modules/ai.
 * API keys are sent once (create/replace) and never come back: responses only
 * carry a masked hint. Nothing here is stored in the browser.
 */
import { authorizedRequest, toQuery } from '@/features/auth/api/authorizedRequest'

export type AiProviderId = 'openai' | 'anthropic' | 'gemini' | 'nvidia' | 'groq' | 'openrouter'
export type ProviderStatus = 'available' | 'unavailable' | 'unknown' | 'mock'

export interface AiProvider {
  id: AiProviderId
  label: string
  supportsTools: boolean
  supportsStreaming: boolean
  isFreeTier?: boolean
  status: ProviderStatus
  mode: 'live' | 'mock' | null
  server: {
    configured: boolean | null
    keyStatus: 'valid' | 'invalid' | 'error' | 'unreachable' | 'not_configured' | 'unknown'
    keyError: string | null
    checkedAt: string | null
    lastCall: { at: string; status: string; errorCode: string | null; model: string } | null
    listedModelCount: number | null
  }
  user: { configured: boolean }
}

export interface ProvidersResponse {
  engineReachable: boolean
  providerMode: 'live' | 'mock' | null
  fallback: { provider: AiProviderId; model: string } | null
  credentialStorageEnabled: boolean
  providers: AiProvider[]
}

/** Limits are provider-reported; null means unknown (never estimated). */
export interface AiModel {
  provider: AiProviderId
  providerLabel: string
  id: string
  displayName: string
  aliases: string[]
  curated: boolean
  listedByProvider: boolean | null
  contextWindow: number | null
  maxOutputTokens: number | null
  supportsTools: boolean
  supportsStreaming: boolean
  isFreeTier?: boolean
  enabled?: boolean
  rpm?: number | null
  rpd?: number | null
  trainingNotice?: string | null
  byokRequired?: boolean
  generationVerifiedAt: string | null
  available: boolean
  providerStatus: ProviderStatus
  pricing: null
}

export interface AdminProviderModel {
  id: string
  provider: AiProviderId
  providerLabel: string
  modelId: string
  displayName: string
  contextWindow: number | null
  maxOutputTokens: number | null
  supportsTools: boolean
  supportsStreaming: boolean
  inputCostPerMillionUsd: number | null
  outputCostPerMillionUsd: number | null
  isFreeTier: boolean
  enabled: boolean
  rpm: number | null
  rpd: number | null
  trainingNotice: string | null
}

export interface AdminProvidersResponse {
  engineReachable: boolean
  providerMode: 'live' | 'mock' | null
  providers: AiProvider[]
  models: AdminProviderModel[]
}

export interface AiCredential {
  id: string
  provider: AiProviderId
  providerLabel: string
  label: string
  keyHint: string
  keyVersion: number
  validationStatus: 'unchecked' | 'valid' | 'invalid' | 'error'
  validationError: string | null
  lastValidatedAt: string | null
  createdAt: string
  updatedAt: string
}

export const aiApi = {
  providers() {
    return authorizedRequest<ProvidersResponse>('/ai/providers')
  },
  providerStatus(provider: AiProviderId, refresh = false) {
    return authorizedRequest<{ engineReachable: boolean; provider: AiProvider }>(
      `/ai/providers/${provider}/status${toQuery({ refresh: refresh ? 'true' : undefined })}`
    )
  },
  models(params: { provider?: AiProviderId; scope?: 'curated' | 'all' } = {}) {
    return authorizedRequest<{ engineReachable: boolean; providerMode: 'live' | 'mock' | null; models: AiModel[] }>(
      `/ai/models${toQuery(params)}`
    )
  },
  credentials() {
    return authorizedRequest<{ storageEnabled: boolean; credentials: AiCredential[] }>('/ai/credentials')
  },
  createCredential(input: { provider: AiProviderId; apiKey: string; label?: string }) {
    return authorizedRequest<{ credential: AiCredential }>('/ai/credentials', { method: 'POST', body: JSON.stringify(input) })
  },
  adminProviders() {
    return authorizedRequest<AdminProvidersResponse>('/admin/providers')
  },
  adminToggleModel(modelId: string, enabled: boolean) {
    return authorizedRequest<{ model: { id: string; enabled: boolean } }>(
      `/admin/providers/models/${modelId}`,
      { method: 'PATCH', body: JSON.stringify({ enabled }) }
    )
  },
  adminTestProvider(providerId: AiProviderId) {
    return authorizedRequest<{
      result: {
        provider: AiProviderId
        engineReachable: boolean
        configured: boolean
        keyStatus: string
        keyError: string | null
        listedModelCount: number
        checkedAt: string
      }
    }>(`/admin/providers/${providerId}/test`, { method: 'POST' })
  },
  updateCredential(id: string, input: { apiKey?: string; label?: string }) {
    return authorizedRequest<{ credential: AiCredential }>(`/ai/credentials/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
  },
  deleteCredential(id: string) {
    return authorizedRequest<{ id: string; deleted: true }>(`/ai/credentials/${id}`, { method: 'DELETE' })
  },
  validateCredential(id: string) {
    return authorizedRequest<{ credential: AiCredential }>(`/ai/credentials/${id}/validate`, { method: 'POST' })
  },
}

/** Studio provider label used in agent configs ("Gemini") for a provider id. */
export const STUDIO_PROVIDER_LABEL: Record<AiProviderId, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  gemini: 'Gemini',
  nvidia: 'NVIDIA',
  groq: 'Groq',
  openrouter: 'OpenRouter',
}

export function formatTokens(n: number | null | undefined): string {
  if (n === null || n === undefined) return 'not reported'
  return n.toLocaleString()
}

export function formatContext(n: number | null): string {
  if (n === null) return 'unknown'
  return n >= 1000 ? `${Math.round(n / 1000).toLocaleString()}K tokens` : `${n} tokens`
}
