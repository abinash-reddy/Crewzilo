import { useCallback, useEffect, useState } from 'react'
import {
  agentsApi,
  marketplaceApi,
  type AgentPermissions,
  type AgentReview,
  type AgentStatus,
  type AgentVisibility,
  type MarketplaceAgentDetail,
  type ManagedAgent,
} from '@/features/agents/api/agentsApi'
import { ApiError } from '@/features/auth/api/authorizedRequest'
import { useAuthStore } from '@/features/auth/store/useAuthStore'

/** What the live detail view renders: the public listing plus, when the viewer can see it, management data. */
export interface LiveAgentDetail {
  id: string
  name: string
  slug: string
  starterPrompts: string[]
  shortDescription: string
  fullDescription: string | null
  iconName: string | null
  tags: string[]
  category: { id: string; name: string | null; slug: string | null } | null
  developer: { username: string; fullName: string }
  currentVersion: { versionNumber: string | null; publishedAt: string | null } | null
  pricing: MarketplaceAgentDetail['pricing']
  stats: MarketplaceAgentDetail['stats']
  status: AgentStatus
  visibility: AgentVisibility | null
  /** True when the agent is listed (published) and therefore reviewable. */
  isListed: boolean
  ratingDistribution: { stars: number; count: number }[]
  releases: MarketplaceAgentDetail['releases']
  tools: { toolKey: string; toolName: string; description: string | null }[]
  isFavorite: boolean
  permissions: AgentPermissions
  workspaceName: string | null
  updatedAt: string
}

const NO_PERMISSIONS: AgentPermissions = { canEdit: false, canPublish: false, canDelete: false }

export function mergeAgentDetail(
  listing: MarketplaceAgentDetail | null,
  managed: ManagedAgent | null
): LiveAgentDetail | null {
  if (!listing && !managed) return null
  const base = listing ?? managed!
  return {
    id: base.id,
    name: base.name,
    slug: base.slug,
    starterPrompts: base.starterPrompts ?? [],
    shortDescription: base.shortDescription,
    fullDescription: base.fullDescription,
    iconName: base.iconName,
    tags: base.tags,
    category: base.category,
    developer: listing
      ? listing.developer
      : { username: managed!.owner.username, fullName: managed!.owner.fullName },
    currentVersion: base.currentVersion
      ? { versionNumber: base.currentVersion.versionNumber, publishedAt: base.currentVersion.publishedAt }
      : null,
    pricing: base.pricing,
    stats: base.stats,
    status: managed?.status ?? 'published',
    visibility: managed?.visibility ?? null,
    isListed: listing !== null || managed?.status === 'published',
    ratingDistribution: listing?.ratingDistribution ?? [5, 4, 3, 2, 1].map((stars) => ({ stars, count: 0 })),
    releases: listing?.releases ?? [],
    tools: listing?.tools ?? [],
    isFavorite: listing?.isFavorite ?? false,
    permissions: managed?.permissions ?? NO_PERMISSIONS,
    workspaceName: managed?.workspace?.teamName ?? managed?.workspace?.name ?? null,
    updatedAt: base.updatedAt,
  }
}

type LoadState = 'loading' | 'ready' | 'not-found' | 'error'

/**
 * Loads a real agent. Public listing first (works signed out); signed-in
 * viewers also fetch the management view, which adds permissions and lets
 * team members open drafts and team agents. 404 from both = not found.
 */
export function useLiveAgentDetail(agentId: string) {
  const signedIn = useAuthStore((s) => s.accessToken !== null)
  const [loaded, setLoaded] = useState<{ key: string; state: Exclude<LoadState, 'loading'> } | null>(null)
  const [detail, setDetail] = useState<LiveAgentDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reviews, setReviews] = useState<AgentReview[]>([])
  const [reviewTotal, setReviewTotal] = useState(0)
  const [attempt, setAttempt] = useState(0)
  // A silent refresh (after a review or favourite change) keeps the page on screen.
  const [silentAttempt, setSilentAttempt] = useState<number | null>(null)
  const key = `${agentId}|${signedIn}|${attempt}`

  useEffect(() => {
    let cancelled = false

    const swallow404 = <T>(p: Promise<T>) =>
      p.catch((err: unknown) => {
        if (err instanceof ApiError && (err.status === 404 || err.status === 401)) return null
        throw err
      })

    Promise.all([
      swallow404(marketplaceApi.get(agentId).then((r) => r.agent)),
      signedIn ? swallow404(agentsApi.get(agentId).then((r) => r.agent)) : Promise.resolve(null),
    ])
      .then(async ([listing, managed]) => {
        if (cancelled) return
        const merged = mergeAgentDetail(listing, managed)
        if (!merged) {
          setLoaded({ key, state: 'not-found' })
          return
        }
        setDetail(merged)
        setError(null)
        setLoaded({ key, state: 'ready' })
        if (merged.isListed) {
          const res = await (signedIn ? agentsApi.listReviews(agentId, { limit: 20 }) : marketplaceApi.reviews(agentId, { limit: 20 }))
          if (cancelled) return
          setReviews(res.items)
          setReviewTotal(res.meta.total)
        } else {
          setReviews([])
          setReviewTotal(0)
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Could not load this agent.')
        setLoaded({ key, state: 'error' })
      })

    return () => {
      cancelled = true
    }
  }, [agentId, signedIn, key])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  const refresh = useCallback(() => {
    setSilentAttempt(attempt + 1)
    setAttempt(attempt + 1)
  }, [attempt])

  // Derived: loading until the current request answers, unless this is a
  // silent refresh of an agent that is already on screen.
  const state: LoadState =
    loaded?.key === key
      ? loaded.state
      : silentAttempt === attempt && detail && loaded?.state === 'ready'
        ? 'ready'
        : 'loading'

  /** Applies server-confirmed changes without a full reload. */
  const patch = useCallback((fn: (d: LiveAgentDetail) => LiveAgentDetail) => {
    setDetail((d) => (d ? fn(d) : d))
  }, [])

  return { state, detail, error, reviews, setReviews, reviewTotal, setReviewTotal, signedIn, reload, refresh, patch }
}
