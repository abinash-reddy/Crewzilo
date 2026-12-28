import type { ManagedAgent } from '@/features/agents/api/agentsApi'
import type { ExecutionCapabilities } from '@/features/executions/api/executionsApi'

const PROVIDER_KEYS: Record<string, keyof ExecutionCapabilities['providers']> = {
  openai: 'openai',
  anthropic: 'anthropic',
  gemini: 'gemini',
  nvidia: 'nvidia',
}

/** Why an agent cannot run right now, or null. Pure: exported for tests. */
export function executionBlocker(agent: ManagedAgent | undefined, caps: ExecutionCapabilities | null): string | null {
  if (!caps) return null
  if (!caps.executionEnabled) return 'Agent execution is not enabled on this server (the engine token is not configured).'
  if (!caps.engineReachable) return 'The execution engine is not reachable right now. Runs will queue and retry, but may fail.'
  if (!agent) return null
  if (agent.status === 'archived') return 'Archived agents cannot be executed. Duplicate it to keep working on a copy.'
  if (agent.status !== 'published' && !agent.permissions.canEdit)
    return 'This agent is not published, and only its editors can run it (test mode).'
  const provider = agent.config?.modelProvider?.trim().toLowerCase()
  if (provider) {
    const key = PROVIDER_KEYS[provider]
    if (!key) return `The "${agent.config?.modelProvider}" provider is not supported by the execution engine.`
    if (caps.providerMode !== 'mock' && !caps.providers[key])
      return `The ${agent.config?.modelProvider} provider has no API key on the server. Runs use your own saved key (API & Integrations) or the configured fallback; otherwise they fail with PROVIDER_NOT_CONFIGURED.`
  }
  return null
}
