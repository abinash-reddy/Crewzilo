import { PROVIDER_LABELS } from './ai.registry.js'
import type { CredentialRow, ModelCallRow } from './ai.repository.js'

/** Masked credential metadata. The key itself, its ciphertext and IV are never returned. */
export function toCredentialDto(row: CredentialRow) {
  return {
    id: row.id,
    provider: row.provider,
    providerLabel: PROVIDER_LABELS[row.provider],
    label: row.label,
    keyHint: row.key_hint,
    keyVersion: row.key_version,
    validationStatus: row.validation_status,
    validationError: row.validation_error,
    lastValidatedAt: row.last_validated_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** Usage is provider-reported only: unknown stays null, never 0. */
export function toModelCallDto(row: ModelCallRow) {
  return {
    callIndex: row.call_index,
    turn: row.turn,
    attempt: row.attempt,
    provider: row.provider,
    model: row.model,
    requestedProvider: row.requested_provider,
    requestedModel: row.requested_model,
    fallbackReason: row.fallback_reason,
    credentialSource: row.credential_source,
    simulated: row.simulated,
    status: row.status,
    errorCode: row.error_code,
    inputTokens: row.input_tokens,
    outputTokens: row.output_tokens,
    totalTokens: row.total_tokens,
    durationMs: row.duration_ms,
    providerRequestId: row.provider_request_id,
    finishReason: row.finish_reason,
    streamed: row.streamed,
    estimatedCostUsd: row.estimated_cost_usd === null ? null : Number(row.estimated_cost_usd),
    pricingVersion: row.pricing_version,
    createdAt: row.created_at,
  }
}
