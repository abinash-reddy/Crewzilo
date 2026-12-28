import { useCallback, useEffect, useState } from 'react'
import { agentsApi } from '@/features/agents/api/agentsApi'
import { useAuthStore } from '@/features/auth/store/useAuthStore'

/**
 * Favourite agent ids from GET /users/me/favorites. A toggle only changes the
 * UI after the server confirms it. Signed-out visitors get an empty set and
 * `signedIn: false` so the caller can send them to sign in.
 */
export function useFavorites(enabled: boolean) {
  const signedIn = useAuthStore((s) => s.accessToken !== null)
  const [ids, setIds] = useState<string[]>([])
  const [pending, setPending] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled || !signedIn) return
    let cancelled = false
    agentsApi
      .listMyFavorites({ limit: 100 })
      .then((res) => {
        if (!cancelled) setIds(res.items.map((a) => a.id))
      })
      .catch(() => {
        // Not fatal: hearts simply start empty.
      })
    return () => {
      cancelled = true
    }
  }, [enabled, signedIn])

  const toggle = useCallback(
    async (agentId: string) => {
      if (pending.includes(agentId)) return
      const isFav = ids.includes(agentId)
      setPending((p) => [...p, agentId])
      setError(null)
      try {
        if (isFav) {
          await agentsApi.removeFavorite(agentId)
          setIds((prev) => prev.filter((id) => id !== agentId))
        } else {
          await agentsApi.addFavorite(agentId)
          setIds((prev) => (prev.includes(agentId) ? prev : [...prev, agentId]))
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not update favourites.')
      } finally {
        setPending((p) => p.filter((id) => id !== agentId))
      }
    },
    [ids, pending]
  )

  return { ids: signedIn ? ids : [], signedIn, pending, error, clearError: () => setError(null), toggle }
}
