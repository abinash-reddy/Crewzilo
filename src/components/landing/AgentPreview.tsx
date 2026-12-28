import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { marketplaceApi, type MarketplaceAgent } from '@/features/agents/api/agentsApi'
import { AgentCard } from '@/components/marketplace/AgentCard'
import { toCardAgent } from '@/features/agents/adapters/marketplaceAdapters'
import { PrimaryLink, Section, SectionHeading, SecondaryLink } from './primitives'

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; agents: MarketplaceAgent[]; total: number }
  | { status: 'error'; message: string }

const PREVIEW_LIMIT = 6

/** Published agents straight from the marketplace API. No placeholder agents. */
function useAgentPreview() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    marketplaceApi
      .list({ limit: PREVIEW_LIMIT, sort: 'popular' })
      .then((res) => !cancelled && setState({ status: 'ready', agents: res.items, total: res.meta.total }))
      .catch(
        (err: unknown) =>
          !cancelled &&
          setState({ status: 'error', message: err instanceof Error ? err.message : 'The marketplace could not be reached.' })
      )
    return () => {
      cancelled = true
    }
  }, [attempt])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((a) => a + 1)
  }, [])
  return { state, retry }
}

export function AgentPreview() {
  const { state, retry } = useAgentPreview()

  return (
    <Section id="agents" tone="mist" labelledBy="agents-title">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <SectionHeading
          id="agents-title"
          title="Agents in the marketplace"
          intro="These are the agents published right now, loaded live. Ratings only appear once real reviews exist."
        />
        <SecondaryLink to="/marketplace">Browse all agents</SecondaryLink>
      </div>

      <div className="mt-12" aria-live="polite" aria-busy={state.status === 'loading'}>
        {state.status === 'loading' && (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading agents">
            {Array.from({ length: 3 }, (_, i) => (
              <li key={i} className="h-[420px] animate-pulse rounded-[28px] border border-line bg-mist motion-reduce:animate-none" />
            ))}
          </ul>
        )}

        {state.status === 'error' && (
          <div className="rounded-[18px] border border-line bg-mist p-8">
            <p className="font-semibold text-ink">The marketplace could not be loaded.</p>
            <p className="mt-1 text-[0.95rem] text-ink-soft">{state.message}</p>
            <button
              type="button"
              onClick={retry}
              className="mt-5 inline-flex items-center gap-2 rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold text-ink hover:border-ink-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forge"
            >
              <RefreshCw className="h-4 w-4" aria-hidden /> Try again
            </button>
          </div>
        )}

        {state.status === 'ready' && state.agents.length === 0 && (
          <div className="rounded-[18px] border border-dashed border-line bg-mist p-10 text-center">
            <p className="font-semibold text-ink">No agents are published yet.</p>
            <p className="mx-auto mt-1 max-w-md text-[0.95rem] text-ink-soft">
              Build one in the agent builder and publish it to list it here.
            </p>
            <div className="mt-6 flex justify-center">
              <PrimaryLink to="/dev/agents/new">Build an agent</PrimaryLink>
            </div>
          </div>
        )}

        {state.status === 'ready' && state.agents.length > 0 && (
          <>
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {state.agents.map((agent, i) => (
                <li key={agent.id}>
                  <AgentCard agent={toCardAgent(agent)} index={i} isFavorite={false} />
                </li>
              ))}
            </ul>
            {state.total > state.agents.length && (
              <p className="mt-6 text-[0.95rem] text-ink-soft">
                Showing {state.agents.length} of {state.total} published agents.{' '}
                <Link to="/marketplace" className="font-semibold text-forge underline-offset-4 hover:underline">
                  See them all
                </Link>
              </p>
            )}
          </>
        )}
      </div>
    </Section>
  )
}
