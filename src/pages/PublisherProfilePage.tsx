import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Bot, Star } from 'lucide-react'
import { marketplaceApi } from '@/features/agents/api/agentsApi'
import { PublicPage } from '@/pages/SubPages'

export function PublisherProfilePage() {
  const { handle = '' } = useParams()

  const query = useQuery({
    queryKey: ['publisher-agents', handle],
    queryFn: () => marketplaceApi.list({ limit: 50 }),
  })

  const agents = (query.data?.items ?? []).filter((a) => {
    const devUser = a.developer.username.toLowerCase()
    const devName = a.developer.fullName.toLowerCase().replace(/\s+/g, '-')
    const target = handle.toLowerCase()
    return devUser === target || devName === target
  })
  const displayName = agents[0]?.developer.fullName

  return (
    <PublicPage title={`@${handle}`}>
      <section className="border-b border-line bg-white">
        <div className="mx-auto max-w-7xl px-5 pb-12 pt-10 sm:px-8 sm:pt-14">
          <Link to="/marketplace" className="inline-flex items-center gap-1.5 text-sm font-semibold text-forge hover:text-forge-deep">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to marketplace
          </Link>
          <div className="mt-8 flex items-center gap-5">
            <span
              aria-hidden
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-mint font-brand text-2xl font-bold text-forge-deep"
            >
              {(displayName ?? handle).slice(0, 1).toUpperCase() || '?'}
            </span>
            <div className="min-w-0">
              <h1
                className="truncate font-brand text-[2.2rem] font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-[2.8rem]"
              >
                {displayName ?? `@${handle}`}
              </h1>
              <p className="mt-1 text-ink-soft">{displayName ? `@${handle} · ` : ''}Publisher on the marketplace</p>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="publisher-agents" className="bg-mist">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
          <h2 id="publisher-agents" className="text-[1.3rem] font-semibold text-ink">
            Published agents
          </h2>

          {query.isLoading ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading agents">
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton h-32 rounded-2xl" />
              ))}
            </div>
          ) : query.isError ? (
            <p role="alert" className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
              The agents could not be loaded. Check your connection and reload the page.
            </p>
          ) : agents.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-line bg-white p-10 text-center">
              <Bot className="mx-auto h-8 w-8 text-ink-soft" aria-hidden />
              <p className="mt-3 font-semibold text-ink">No published agents for @{handle}</p>
              <p className="mt-1 text-sm text-ink-soft">This publisher has not listed any public agents yet.</p>
            </div>
          ) : (
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {agents.map((agent) => (
                <li key={agent.id}>
                  <Link
                    to={`/agents/${agent.slug || agent.id}`}
                    className="block h-full rounded-2xl border border-line bg-white p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-forge/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[1.05rem] font-semibold text-ink">{agent.name}</h3>
                      {agent.stats.ratingAvg !== null && (
                        <span className="inline-flex items-center gap-1 text-sm text-ink-soft">
                          <Star className="h-3.5 w-3.5 text-spark" aria-hidden />
                          {agent.stats.ratingAvg.toFixed(1)}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-soft">{agent.shortDescription}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </PublicPage>
  )
}
