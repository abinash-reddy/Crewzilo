import {
  agentsApi,
  isLiveAgentId,
  marketplaceApi,
  type ManagedAgent,
  type MarketplaceAgent,
} from '@/features/agents/api/agentsApi'

/** A public listing in the shape the run screens work with: runnable, never editable. */
export function fromListing(a: MarketplaceAgent): ManagedAgent {
  return {
    ...a,
    visibility: 'public',
    status: 'published',
    owner: { id: '', ...a.developer },
    workspace: null,
    currentVersion: a.currentVersion ? { id: '', ...a.currentVersion } : null,
    config: null,
    permissions: { canEdit: false, canPublish: false, canDelete: false },
  }
}

/** Everything this person may run: their own and team agents, then the marketplace. */
export async function loadRunnableAgents(initialId?: string | null): Promise<ManagedAgent[]> {
  const [own, listed] = await Promise.all([agentsApi.list({ limit: 100 }), marketplaceApi.list({ sort: 'popular', limit: 50 })])
  const all = [...own.items]
  const add = (a: MarketplaceAgent) => {
    if (!all.some((x) => x.id === a.id)) all.push(fromListing(a))
  }
  listed.items.forEach(add)
  // A direct link can name a listed agent beyond the first page.
  if (isLiveAgentId(initialId) && !all.some((a) => a.id === initialId)) {
    await marketplaceApi.get(initialId).then((r) => add(r.agent)).catch(() => undefined)
  }
  return all
}
