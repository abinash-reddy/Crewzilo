import { useCallback, useEffect, useMemo, useState } from 'react'
import { marketplaceApi, type MarketplaceParams } from '@/features/agents/api/agentsApi'
import { toCardAgent, type MarketplaceCardAgent } from '@/features/agents/adapters/marketplaceAdapters'

export type ListingStatus = 'loading' | 'ready' | 'error'

export interface MarketplaceListingState {
  status: ListingStatus
  items: MarketplaceCardAgent[]
  total: number
  totalPages: number
  error: string | null
  /** Live counts keyed by category label, 'All Categories' = total listed. */
  categoryCounts: Record<string, number> | null
  retry: () => void
}

type ListingResult =
  | { key: string; ok: true; items: MarketplaceCardAgent[]; total: number; totalPages: number }
  | { key: string; ok: false; error: string }

/**
 * Server-driven marketplace listing. Search, filters, sort and pagination
 * all run on the backend; nothing here is cached in localStorage.
 * `enabled` false (demo mode) skips all requests. Loading is derived: the
 * listing is "loading" until a response for the current query arrives.
 */
export function useMarketplaceListing(params: MarketplaceParams, enabled: boolean): MarketplaceListingState {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<ListingResult | null>(null)
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number> | null>(null)

  const paramsKey = useMemo(() => JSON.stringify(params), [params])
  const requestKey = `${paramsKey}#${attempt}`

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    marketplaceApi
      .list(JSON.parse(paramsKey) as MarketplaceParams)
      .then((res) => {
        if (cancelled) return // a newer query superseded this one
        setResult({
          key: requestKey,
          ok: true,
          items: res.items.map(toCardAgent),
          total: res.meta.total,
          totalPages: Math.max(1, res.meta.totalPages),
        })
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setResult({
          key: requestKey,
          ok: false,
          error: err instanceof Error ? err.message : 'Could not load marketplace agents.',
        })
      })
    return () => {
      cancelled = true
    }
  }, [paramsKey, requestKey, enabled])

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    marketplaceApi
      .categories()
      .then(({ categories }) => {
        if (cancelled) return
        const counts: Record<string, number> = {}
        let all = 0
        for (const c of categories) {
          counts[c.name] = c.agentCount
          all += c.agentCount
        }
        counts['All Categories'] = all
        setCategoryCounts(counts)
      })
      .catch(() => {
        // Counts are decorative; the listing error state already covers outages.
        if (!cancelled) setCategoryCounts(null)
      })
    return () => {
      cancelled = true
    }
  }, [enabled, attempt])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  const current = result && result.key === requestKey ? result : null
  return {
    status: !current ? 'loading' : current.ok ? 'ready' : 'error',
    items: current?.ok ? current.items : [],
    total: current?.ok ? current.total : 0,
    totalPages: current?.ok ? current.totalPages : 1,
    error: current && !current.ok ? current.error : null,
    categoryCounts,
    retry,
  }
}
