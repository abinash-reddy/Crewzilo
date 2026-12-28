import fs from 'node:fs'
import type { PoolClient, QueryResultRow } from 'pg'
import { dbPool } from '../../config/database.js'
import type { EncryptedSecret } from './ai.crypto.js'
import type { AiProvider } from './ai.registry.js'

export interface ProviderModelRow {
  id: string
  provider: AiProvider
  model_id: string
  display_name: string
  aliases: string[]
  context_window: number | null
  max_output_tokens: number | null
  supports_tools: boolean
  supports_streaming: boolean
  input_cost_per_million_usd: string | null
  output_cost_per_million_usd: string | null
  is_free_tier: boolean
  enabled: boolean
  rpm: number | null
  rpd: number | null
  training_notice: string | null
  generation_verified_at: string | null
  created_at: string
  updated_at: string
}

export interface CredentialRow {
  id: string
  user_id: string
  provider: AiProvider
  label: string
  key_hint: string
  key_version: number
  validation_status: 'unchecked' | 'valid' | 'invalid' | 'error'
  validation_error: string | null
  last_validated_at: string | null
  created_at: string
  updated_at: string
}

/** Includes ciphertext: used only for decryption, never mapped into a response. */
export interface CredentialSecretRow extends CredentialRow {
  ciphertext: string
  iv: string
  auth_tag: string
}

export interface ModelCallRow {
  id: string
  execution_id: string
  call_index: number
  turn: number | null
  attempt: number | null
  provider: string
  model: string
  requested_provider: string | null
  requested_model: string | null
  fallback_reason: string | null
  credential_source: string | null
  simulated: boolean
  status: 'completed' | 'failed'
  error_code: string | null
  input_tokens: number | null
  output_tokens: number | null
  total_tokens: number | null
  duration_ms: number | null
  provider_request_id: string | null
  finish_reason: string | null
  streamed: boolean
  estimated_cost_usd: string | null
  pricing_version: string | null
  created_at: string
}

export interface ModelCallInput {
  callIndex: number
  turn: number | null
  attempt: number | null
  provider: string
  model: string
  requestedProvider: string | null
  requestedModel: string | null
  fallbackReason: string | null
  credentialSource: string | null
  simulated: boolean
  status: 'completed' | 'failed'
  errorCode: string | null
  inputTokens: number | null
  outputTokens: number | null
  totalTokens: number | null
  durationMs: number | null
  providerRequestId: string | null
  finishReason: string | null
  streamed: boolean
}

const PUBLIC_COLUMNS = `id, user_id, provider, label, key_hint, key_version, validation_status,
  validation_error, last_validated_at, created_at, updated_at`

class AiRepository {
  private query<T extends QueryResultRow>(sql: string, params: unknown[] = [], client?: PoolClient) {
    return (client ?? dbPool).query<T>(sql, params)
  }

  public async listCredentials(userId: string): Promise<CredentialRow[]> {
    const res = await this.query<CredentialRow>(
      `SELECT ${PUBLIC_COLUMNS} FROM ai_provider_credentials WHERE user_id = $1 ORDER BY provider`,
      [userId]
    )
    return res.rows
  }

  /** Owner-scoped: another user's id returns null (the API answers 404). */
  public async findCredential(id: string, userId: string): Promise<CredentialSecretRow | null> {
    const res = await this.query<CredentialSecretRow>(
      `SELECT ${PUBLIC_COLUMNS}, ciphertext, iv, auth_tag FROM ai_provider_credentials WHERE id = $1 AND user_id = $2`,
      [id, userId]
    )
    return res.rows[0] ?? null
  }

  public async findByProvider(userId: string, provider: AiProvider): Promise<CredentialSecretRow | null> {
    const res = await this.query<CredentialSecretRow>(
      `SELECT ${PUBLIC_COLUMNS}, ciphertext, iv, auth_tag FROM ai_provider_credentials WHERE user_id = $1 AND provider = $2`,
      [userId, provider]
    )
    return res.rows[0] ?? null
  }

  public async insertCredential(input: {
    userId: string
    provider: AiProvider
    label: string
    secret: EncryptedSecret
    keyHint: string
  }): Promise<CredentialRow> {
    const res = await this.query<CredentialRow>(
      `INSERT INTO ai_provider_credentials (user_id, provider, label, ciphertext, iv, auth_tag, key_version, key_hint)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING ${PUBLIC_COLUMNS}`,
      [input.userId, input.provider, input.label, input.secret.ciphertext, input.secret.iv, input.secret.authTag, input.secret.keyVersion, input.keyHint]
    )
    return res.rows[0]
  }

  public async updateCredential(
    id: string,
    userId: string,
    patch: { label?: string; secret?: EncryptedSecret; keyHint?: string }
  ): Promise<CredentialRow | null> {
    const sets: string[] = []
    const params: unknown[] = [id, userId]
    const add = (col: string, value: unknown) => {
      params.push(value)
      sets.push(`${col} = $${params.length}`)
    }
    if (patch.label !== undefined) add('label', patch.label)
    if (patch.secret) {
      add('ciphertext', patch.secret.ciphertext)
      add('iv', patch.secret.iv)
      add('auth_tag', patch.secret.authTag)
      add('key_version', patch.secret.keyVersion)
      add('key_hint', patch.keyHint)
      // A replaced key has not been checked yet.
      sets.push(`validation_status = 'unchecked'`, 'validation_error = NULL', 'last_validated_at = NULL')
    }
    sets.push(`updated_at = (NOW() AT TIME ZONE 'UTC')`)
    const res = await this.query<CredentialRow>(
      `UPDATE ai_provider_credentials SET ${sets.join(', ')} WHERE id = $1 AND user_id = $2 RETURNING ${PUBLIC_COLUMNS}`,
      params
    )
    return res.rows[0] ?? null
  }

  public async setValidation(
    id: string,
    userId: string,
    status: CredentialRow['validation_status'],
    errorCode: string | null
  ): Promise<CredentialRow | null> {
    const res = await this.query<CredentialRow>(
      `UPDATE ai_provider_credentials
         SET validation_status = $3, validation_error = $4, last_validated_at = (NOW() AT TIME ZONE 'UTC')
       WHERE id = $1 AND user_id = $2 RETURNING ${PUBLIC_COLUMNS}`,
      [id, userId, status, errorCode]
    )
    return res.rows[0] ?? null
  }

  public async deleteCredential(id: string, userId: string): Promise<CredentialRow | null> {
    const res = await this.query<CredentialRow>(
      `DELETE FROM ai_provider_credentials WHERE id = $1 AND user_id = $2 RETURNING ${PUBLIC_COLUMNS}`,
      [id, userId]
    )
    return res.rows[0] ?? null
  }

  // ------------------------------------------------------------ model calls
  /** Idempotent per (execution, call index): duplicate engine events are ignored. Returns true if stored. */
  public async insertModelCall(executionId: string, c: ModelCallInput): Promise<boolean> {
    const res = await this.query(
      `INSERT INTO execution_model_calls (
         execution_id, call_index, turn, attempt, provider, model, requested_provider, requested_model,
         fallback_reason, credential_source, simulated, status, error_code, input_tokens, output_tokens,
         total_tokens, duration_ms, provider_request_id, finish_reason, streamed)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
       ON CONFLICT (execution_id, call_index) DO NOTHING`,
      [
        executionId, c.callIndex, c.turn, c.attempt, c.provider, c.model, c.requestedProvider, c.requestedModel,
        c.fallbackReason, c.credentialSource, c.simulated, c.status, c.errorCode, c.inputTokens, c.outputTokens,
        c.totalTokens, c.durationMs, c.providerRequestId, c.finishReason, c.streamed,
      ]
    )
    return (res.rowCount ?? 0) > 0
  }

  public async listModelCalls(executionId: string): Promise<ModelCallRow[]> {
    const res = await this.query<ModelCallRow>(
      `SELECT * FROM execution_model_calls WHERE execution_id = $1 ORDER BY call_index`,
      [executionId]
    )
    return res.rows
  }

  // --------------------------------------------------------- provider models
  public async ensureProviderModelsSeeded(): Promise<void> {
    const countRes = await this.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM provider_models')
    if (Number(countRes.rows[0]?.count ?? '0') > 0) return
    const raw = fs.readFileSync(new URL('./provider_models.seed.json', import.meta.url), 'utf8')
    const entries = JSON.parse(raw) as Array<{
      provider: string
      model_id: string
      display_name: string
      aliases?: string[]
      context_window?: number | null
      max_output_tokens?: number | null
      supports_tools?: boolean
      supports_streaming?: boolean
      input_cost_per_million_usd?: number | null
      output_cost_per_million_usd?: number | null
      is_free_tier?: boolean
      enabled?: boolean
      rpm?: number | null
      rpd?: number | null
      training_notice?: string | null
      generation_verified_at?: string | null
    }>
    for (const e of entries) {
      await this.query(
        `INSERT INTO provider_models (
           provider, model_id, display_name, aliases, context_window, max_output_tokens,
           supports_tools, supports_streaming, input_cost_per_million_usd, output_cost_per_million_usd,
           is_free_tier, enabled, rpm, rpd, training_notice, generation_verified_at
         ) VALUES ($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         ON CONFLICT (provider, model_id) DO NOTHING`,
        [
          e.provider,
          e.model_id,
          e.display_name,
          JSON.stringify(e.aliases ?? []),
          e.context_window ?? null,
          e.max_output_tokens ?? null,
          e.supports_tools ?? true,
          e.supports_streaming ?? true,
          e.input_cost_per_million_usd ?? null,
          e.output_cost_per_million_usd ?? null,
          e.is_free_tier ?? false,
          e.enabled ?? true,
          e.rpm ?? null,
          e.rpd ?? null,
          e.training_notice ?? null,
          e.generation_verified_at ?? null,
        ]
      )
    }
  }

  public async listProviderModels(opts?: { provider?: AiProvider; includeDisabled?: boolean }): Promise<ProviderModelRow[]> {
    await this.ensureProviderModelsSeeded()
    const conditions: string[] = []
    const params: unknown[] = []
    if (opts?.provider) {
      params.push(opts.provider)
      conditions.push(`provider = $${params.length}`)
    }
    if (!opts?.includeDisabled) {
      conditions.push('enabled = TRUE')
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
    const res = await this.query<ProviderModelRow>(
      `SELECT * FROM provider_models ${where} ORDER BY provider, display_name`,
      params
    )
    return res.rows
  }

  public async setProviderModelEnabled(id: string, enabled: boolean): Promise<ProviderModelRow | null> {
    const res = await this.query<ProviderModelRow>(
      `UPDATE provider_models SET enabled = $2, updated_at = (NOW() AT TIME ZONE 'UTC')
       WHERE id = $1 RETURNING *`,
      [id, enabled]
    )
    return res.rows[0] ?? null
  }

  public async findTeamCredential(teamId: string, provider: AiProvider): Promise<CredentialSecretRow | null> {
    const res = await this.query<CredentialSecretRow>(
      `SELECT id, created_by_user_id AS user_id, provider, label, key_hint, key_version,
              validation_status, validation_error, last_validated_at, created_at, updated_at,
              ciphertext, iv, auth_tag
       FROM team_provider_credentials
       WHERE team_id = $1 AND provider = $2`,
      [teamId, provider]
    )
    return res.rows[0] ?? null
  }
}

export const aiRepository = new AiRepository()
