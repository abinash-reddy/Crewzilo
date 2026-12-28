import { logger } from '../../config/logger.js'
import { auditService } from '../../services/audit.service.js'
import { AppError } from '../../utils/apiResponse.js'
import { EngineClient, type EngineCatalog, type EngineCatalogModel } from '../executions/engine.client.js'
import { credentialStorageEnabled, decryptSecret, encryptSecret, keyHint } from './ai.crypto.js'
import { toCredentialDto } from './ai.dto.js'
import { configuredFallback } from './ai.modelRouter.js'
import {
  AI_PROVIDERS,
  PROVIDER_INFO,
  PROVIDER_LABELS,
  type AiProvider,
} from './ai.registry.js'
import { aiRepository as repo } from './ai.repository.js'
import type { CreateCredentialBody, UpdateCredentialBody } from './ai.validator.js'

const credentialNotFound = () => new AppError('Credential not found', 404, 'CREDENTIAL_NOT_FOUND')

function liveModel(catalog: EngineCatalog | null, provider: AiProvider, id: string): EngineCatalogModel | undefined {
  return catalog?.providers[provider]?.models.find((m) => m.id === id)
}

const CATALOG_TTL_MS = 30_000
const CATALOG_MISS_TTL_MS = 10_000

export class AiService {
  private cached: { at: number; value: EngineCatalog | null } | null = null
  private inflight: Promise<EngineCatalog | null> | null = null

  constructor(private readonly engine = new EngineClient()) {}

  /**
   * Engine catalog with a short in-process cache, so run submission never waits
   * on provider listing. A failed lookup is remembered briefly too (the router
   * then defers availability to run time).
   */
  public async catalog(refresh = false): Promise<EngineCatalog | null> {
    const now = Date.now()
    if (!refresh && this.cached && now - this.cached.at < (this.cached.value ? CATALOG_TTL_MS : CATALOG_MISS_TTL_MS)) {
      return this.cached.value
    }
    if (!refresh && this.inflight) return this.inflight
    const pending = this.engine.catalog(refresh, refresh ? 45_000 : 8_000).then((value) => {
      this.cached = { at: Date.now(), value }
      return value
    })
    if (!refresh) {
      this.inflight = pending.finally(() => {
        this.inflight = null
      })
      return this.inflight
    }
    return pending
  }

  // ---------------------------------------------------------------- catalog
  private providerView(provider: AiProvider, catalog: EngineCatalog | null, userProviders: Set<AiProvider>) {
    const entry = catalog?.providers[provider]
    const mode = catalog?.providerMode ?? null
    const userConfigured = userProviders.has(provider)
    const serverStatus = entry?.keyStatus ?? 'unknown'
    let status: 'available' | 'unavailable' | 'unknown' | 'mock'
    if (!catalog) status = 'unknown'
    else if (mode === 'mock') status = 'mock'
    else if (serverStatus === 'valid' || userConfigured) status = 'available'
    else if (serverStatus === 'error' || serverStatus === 'unreachable') status = 'unknown'
    else status = 'unavailable'
    const lastCall = entry?.lastCall ?? null
    return {
      id: provider,
      label: PROVIDER_LABELS[provider],
      supportsTools: PROVIDER_INFO[provider].supportsTools,
      supportsStreaming: PROVIDER_INFO[provider].supportsStreaming,
      isFreeTier: PROVIDER_INFO[provider].isFreeTier,
      status,
      mode,
      server: {
        configured: entry?.configured ?? null,
        keyStatus: serverStatus,
        keyError: entry?.keyError ?? null,
        checkedAt: entry?.checkedAt ?? null,
        // Outcome of the latest real generation with the server key (no secrets).
        lastCall: lastCall ? { at: lastCall.at, status: lastCall.status, errorCode: lastCall.errorCode, model: lastCall.model } : null,
        listedModelCount: entry ? entry.models.length : null,
      },
      user: { configured: userConfigured },
    }
  }

  private async userProviders(userId: string): Promise<Set<AiProvider>> {
    if (!credentialStorageEnabled()) return new Set()
    const rows = await repo.listCredentials(userId)
    return new Set(rows.filter((r) => r.validation_status !== 'invalid').map((r) => r.provider))
  }

  public async providers(userId: string) {
    const [catalog, mine] = await Promise.all([this.catalog(), this.userProviders(userId)])
    const fallback = configuredFallback()
    return {
      engineReachable: catalog !== null,
      providerMode: catalog?.providerMode ?? null,
      fallback,
      credentialStorageEnabled: credentialStorageEnabled(),
      providers: AI_PROVIDERS.map((p) => this.providerView(p, catalog, mine)),
    }
  }

  public async providerStatus(userId: string, provider: AiProvider, refresh: boolean) {
    const [catalog, mine] = await Promise.all([this.catalog(refresh), this.userProviders(userId)])
    return { engineReachable: catalog !== null, provider: this.providerView(provider, catalog, mine) }
  }

  /**
   * Curated models, merged with what the provider's own models API reports.
   * Limits not reported by the provider stay null ("unknown"). With
   * `scope=all`, every model the provider lists is included, flagged
   * `curated: false` (not tested on this platform).
   */
  public async models(userId: string, opts: { provider?: AiProvider; scope: 'curated' | 'all' }) {
    const [catalog, mine, dbModels] = await Promise.all([
      this.catalog(),
      this.userProviders(userId),
      repo.listProviderModels({ provider: opts.provider, includeDisabled: false }),
    ])
    const providers = opts.provider ? [opts.provider] : [...AI_PROVIDERS]
    const items: Record<string, unknown>[] = []
    for (const provider of providers) {
      const view = this.providerView(provider, catalog, mine)
      const listed = catalog?.providers[provider]
      const canList = listed?.keyStatus === 'valid'
      const providerDbModels = dbModels.filter((x) => x.provider === provider)
      for (const m of providerDbModels) {
        const live = liveModel(catalog, provider, m.model_id)
        const byokRequired = !m.is_free_tier && !view.user.configured
        items.push({
          uuid: m.id,
          provider,
          providerLabel: PROVIDER_LABELS[provider],
          id: m.model_id,
          displayName: m.display_name,
          aliases: m.aliases ?? [],
          curated: true,
          listedByProvider: canList ? Boolean(live) : null,
          contextWindow: live?.contextWindow ?? null,
          maxOutputTokens: live?.maxOutputTokens ?? null,
          supportsTools: m.supports_tools,
          supportsStreaming: m.supports_streaming,
          isFreeTier: m.is_free_tier,
          enabled: m.enabled,
          rpm: m.rpm,
          rpd: m.rpd,
          trainingNotice: m.training_notice,
          inputCostPerMillionUsd: m.input_cost_per_million_usd !== null ? Number(m.input_cost_per_million_usd) : null,
          outputCostPerMillionUsd: m.output_cost_per_million_usd !== null ? Number(m.output_cost_per_million_usd) : null,
          generationVerifiedAt: m.generation_verified_at ? new Date(m.generation_verified_at).toISOString().slice(0, 10) : null,
          available:
            view.status === 'mock'
              ? true
              : byokRequired
                ? false
                : view.status === 'available'
                  ? canList
                    ? Boolean(live) || view.user.configured
                    : true
                  : false,
          byokRequired,
          providerStatus: view.status,
          pricing: null,
        })
      }
      if (opts.scope === 'all' && listed) {
        const curatedIds = new Set(providerDbModels.map((x) => x.model_id))
        for (const live of listed.models) {
          if (curatedIds.has(live.id) || live.textGeneration === false) continue
          items.push({
            provider,
            providerLabel: PROVIDER_LABELS[provider],
            id: live.id,
            displayName: live.displayName ?? live.id,
            aliases: [],
            curated: false,
            listedByProvider: true,
            contextWindow: live.contextWindow,
            maxOutputTokens: live.maxOutputTokens,
            supportsTools: PROVIDER_INFO[provider].supportsTools,
            supportsStreaming: PROVIDER_INFO[provider].supportsStreaming,
            generationVerifiedAt: null,
            available: view.status === 'available',
            providerStatus: view.status,
            pricing: null,
          })
        }
      }
    }
    return { engineReachable: catalog !== null, providerMode: catalog?.providerMode ?? null, models: items }
  }

  // ------------------------------------------------------------ credentials
  public async listCredentials(userId: string) {
    const rows = await repo.listCredentials(userId)
    return { storageEnabled: credentialStorageEnabled(), credentials: rows.map(toCredentialDto) }
  }

  public async createCredential(userId: string, body: CreateCredentialBody, ip: string | null) {
    const secret = encryptSecret(body.apiKey, userId, body.provider) // 503 when storage is disabled
    if (await repo.findByProvider(userId, body.provider)) {
      throw new AppError(
        `You already saved a ${PROVIDER_LABELS[body.provider]} key. Replace it instead.`,
        409,
        'CREDENTIAL_EXISTS'
      )
    }
    let row
    try {
      row = await repo.insertCredential({
        userId,
        provider: body.provider,
        label: body.label ?? `${PROVIDER_LABELS[body.provider]} key`,
        secret,
        keyHint: keyHint(body.apiKey),
      })
    } catch (err) {
      if ((err as { code?: string }).code === '23505') {
        throw new AppError(`You already saved a ${PROVIDER_LABELS[body.provider]} key. Replace it instead.`, 409, 'CREDENTIAL_EXISTS')
      }
      throw err
    }
    await auditService.logAudit({
      actorUserId: userId,
      action: 'ai_credential.created',
      resourceType: 'ai_provider_credential',
      resourceId: row.id,
      ipAddress: ip,
      metadata: { provider: body.provider },
    })
    const checked = body.validate === false ? row : await this.runValidation(row.id, userId, body.provider, body.apiKey)
    return toCredentialDto(checked ?? row)
  }

  public async updateCredential(userId: string, id: string, body: UpdateCredentialBody, ip: string | null) {
    const existing = await repo.findCredential(id, userId)
    if (!existing) throw credentialNotFound()
    const secret = body.apiKey ? encryptSecret(body.apiKey, userId, existing.provider) : undefined
    const row = await repo.updateCredential(id, userId, {
      label: body.label,
      secret,
      keyHint: body.apiKey ? keyHint(body.apiKey) : undefined,
    })
    if (!row) throw credentialNotFound()
    await auditService.logAudit({
      actorUserId: userId,
      action: body.apiKey ? 'ai_credential.replaced' : 'ai_credential.renamed',
      resourceType: 'ai_provider_credential',
      resourceId: id,
      ipAddress: ip,
      metadata: { provider: existing.provider },
    })
    if (body.apiKey) {
      const checked = await this.runValidation(id, userId, existing.provider, body.apiKey)
      return toCredentialDto(checked ?? row)
    }
    return toCredentialDto(row)
  }

  public async deleteCredential(userId: string, id: string, ip: string | null) {
    const row = await repo.deleteCredential(id, userId)
    if (!row) throw credentialNotFound()
    await auditService.logAudit({
      actorUserId: userId,
      action: 'ai_credential.deleted',
      resourceType: 'ai_provider_credential',
      resourceId: id,
      ipAddress: ip,
      metadata: { provider: row.provider },
    })
    return { id, deleted: true }
  }

  public async validateCredential(userId: string, id: string) {
    const existing = await repo.findCredential(id, userId)
    if (!existing) throw credentialNotFound()
    const apiKey = decryptSecret(
      { ciphertext: existing.ciphertext, iv: existing.iv, authTag: existing.auth_tag, keyVersion: existing.key_version },
      userId,
      existing.provider
    )
    const row = await this.runValidation(id, userId, existing.provider, apiKey)
    if (!row) {
      throw new AppError('The execution engine is unreachable, so the key could not be checked', 503, 'PROVIDER_UNAVAILABLE')
    }
    return toCredentialDto(row)
  }

  /** Lists the provider's models with the key (not billable). Returns null if the engine is unreachable. */
  private async runValidation(id: string, userId: string, provider: AiProvider, apiKey: string) {
    const result = await this.engine.validateCredential(provider, apiKey)
    if (!result) return null
    const status = result.valid ? 'valid' : result.keyStatus === 'invalid' ? 'invalid' : 'error'
    logger.info({ credentialId: id, provider, status }, 'AI credential validated')
    return repo.setValidation(id, userId, status, result.valid ? null : (result.errorCode ?? 'PROVIDER_REQUEST_FAILED').slice(0, 64))
  }

  /**
   * Decrypts the runner's own keys for the providers a run may use. Called by
   * the worker at dispatch time; the result goes only to the engine over the
   * internal channel and is never stored or logged.
   */
  public async runCredentials(
    userId: string,
    providers: AiProvider[],
    teamId?: string | null
  ): Promise<Partial<Record<AiProvider, string>>> {
    if (!credentialStorageEnabled()) return {}
    const out: Partial<Record<AiProvider, string>> = {}
    for (const provider of new Set(providers)) {
      // 1. User / agent BYOK credential
      const row = await repo.findByProvider(userId, provider)
      if (row && row.validation_status !== 'invalid') {
        try {
          out[provider] = decryptSecret(
            { ciphertext: row.ciphertext, iv: row.iv, authTag: row.auth_tag, keyVersion: row.key_version },
            userId,
            provider
          )
          continue
        } catch (err) {
          logger.warn({ credentialId: row.id, provider, code: (err as AppError).code }, 'User credential skipped')
        }
      }
      // 2. Team BYOK credential
      if (teamId) {
        const teamRow = await repo.findTeamCredential(teamId, provider)
        if (teamRow && teamRow.validation_status !== 'invalid') {
          try {
            out[provider] = decryptSecret(
              {
                ciphertext: teamRow.ciphertext,
                iv: teamRow.iv,
                authTag: teamRow.auth_tag,
                keyVersion: teamRow.key_version,
              },
              teamRow.user_id,
              provider
            )
            continue
          } catch (err) {
            logger.warn({ credentialId: teamRow.id, provider, code: (err as AppError).code }, 'Team credential skipped')
          }
        }
      }
    }
    return out
  }

  // --------------------------------------------------------- admin providers
  public async adminProviders() {
    const [catalog, models] = await Promise.all([
      this.catalog(),
      repo.listProviderModels({ includeDisabled: true }),
    ])
    return {
      engineReachable: catalog !== null,
      providerMode: catalog?.providerMode ?? null,
      providers: AI_PROVIDERS.map((p) => this.providerView(p, catalog, new Set())),
      models: models.map((m) => ({
        id: m.id,
        provider: m.provider,
        providerLabel: PROVIDER_LABELS[m.provider] ?? m.provider,
        modelId: m.model_id,
        displayName: m.display_name,
        contextWindow: m.context_window,
        maxOutputTokens: m.max_output_tokens,
        supportsTools: m.supports_tools,
        supportsStreaming: m.supports_streaming,
        inputCostPerMillionUsd: m.input_cost_per_million_usd !== null ? Number(m.input_cost_per_million_usd) : null,
        outputCostPerMillionUsd: m.output_cost_per_million_usd !== null ? Number(m.output_cost_per_million_usd) : null,
        isFreeTier: m.is_free_tier,
        enabled: m.enabled,
        rpm: m.rpm,
        rpd: m.rpd,
        trainingNotice: m.training_notice,
      })),
    }
  }

  public async adminToggleModel(adminUserId: string, modelUuid: string, enabled: boolean, ip: string | null) {
    const updated = await repo.setProviderModelEnabled(modelUuid, enabled)
    if (!updated) {
      throw new AppError('Provider model not found', 404, 'MODEL_NOT_FOUND')
    }
    await auditService.logAudit({
      actorUserId: adminUserId,
      action: enabled ? 'admin.provider_model.enabled' : 'admin.provider_model.disabled',
      resourceType: 'provider_model',
      resourceId: modelUuid,
      ipAddress: ip,
      metadata: { provider: updated.provider, modelId: updated.model_id, enabled },
    })
    return {
      id: updated.id,
      provider: updated.provider,
      modelId: updated.model_id,
      displayName: updated.display_name,
      enabled: updated.enabled,
    }
  }

  public async adminTestProvider(adminUserId: string, provider: AiProvider, ip: string | null) {
    const catalog = await this.catalog(true)
    const entry = catalog?.providers[provider] ?? null
    await auditService.logAudit({
      actorUserId: adminUserId,
      action: 'admin.provider.tested',
      resourceType: 'ai_provider',
      resourceId: provider,
      ipAddress: ip,
      metadata: {
        engineReachable: catalog !== null,
        keyStatus: entry?.keyStatus ?? 'unknown',
      },
    })
    return {
      provider,
      engineReachable: catalog !== null,
      configured: entry?.configured ?? false,
      keyStatus: entry?.keyStatus ?? 'unreachable',
      keyError: entry?.keyError ?? null,
      listedModelCount: entry?.models.length ?? 0,
      checkedAt: entry?.checkedAt ?? new Date().toISOString(),
    }
  }
}

export const aiService = new AiService()
