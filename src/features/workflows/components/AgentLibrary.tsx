import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Plus, Search } from 'lucide-react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import type { ManagedAgent } from '@/features/agents/api/agentsApi'
import { priceLabel } from '@/features/workflows/teamFlow'
import { getAgentAccent } from '@/lib/agentColors'
import { cn } from '@/lib/utils'

type Source = 'all' | 'mine' | 'market'

const SOURCES: { id: Source; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'mine', label: 'Mine' },
  { id: 'market', label: 'Marketplace' },
]

/**
 * Every agent this person may run: their own (drafts included) and the
 * marketplace's published ones. Choosing one adds it to the team as a step.
 */
export function AgentLibrary({
  agents,
  loading,
  error,
  onAdd,
}: {
  agents: ManagedAgent[] | undefined
  loading: boolean
  error: string | null
  onAdd: (agent: ManagedAgent) => void
}) {
  const [query, setQuery] = useState('')
  const [source, setSource] = useState<Source>('all')

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (agents ?? [])
      .filter((a) => a.status !== 'archived')
      .filter((a) => (source === 'all' ? true : source === 'mine' ? a.permissions.canEdit : !a.permissions.canEdit))
      .filter((a) => !q || `${a.name} ${a.shortDescription} ${a.category?.name ?? ''}`.toLowerCase().includes(q))
  }, [agents, query, source])

  return (
    <section aria-labelledby="agent-library-title" className="rounded-3xl border border-line bg-white p-4 shadow-card sm:p-5">
      <h2 id="agent-library-title" className="font-brand text-lg font-bold text-ink">
        Agents you can add
      </h2>
      <p className="mt-1 text-sm text-ink-soft">Your own agents and the published ones from the marketplace.</p>

      <label className="mt-4 flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-3 focus-within:border-ink">
        <Search className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search agents"
          aria-label="Search agents"
          className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-slate-400"
        />
      </label>

      <div role="group" aria-label="Show" className="mt-3 flex gap-1.5">
        {SOURCES.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={source === s.id}
            onClick={() => setSource(s.id)}
            className={cn(
              'h-8 rounded-full px-3 text-sm font-semibold cursor-pointer',
              source === s.id ? 'bg-ink text-white' : 'bg-mist text-ink-soft hover:text-ink'
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-ink-soft">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading agents…
        </p>
      ) : error ? (
        <p role="alert" className="mt-6 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      ) : shown.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line p-5 text-center text-sm text-ink-soft">
          {(agents ?? []).length === 0 ? (
            <>
              There are no agents to add yet.{' '}
              <Link to="/dev/agents/new" className="font-semibold text-ink underline">
                Build your first agent
              </Link>
              .
            </>
          ) : (
            'No agent matches that search.'
          )}
        </div>
      ) : (
        <ul className="mt-4 max-h-[34rem] space-y-2 overflow-y-auto pr-1">
          {shown.map((a) => {
            const accent = getAgentAccent(a.slug || a.name)
            const paid = !a.permissions.canEdit && Boolean(a.pricing.priceAda && a.pricing.priceAda > 0)
            return (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => onAdd(a)}
                  aria-label={`Add ${a.name} to the team`}
                  className="group flex w-full items-start gap-3 rounded-2xl border border-line bg-white p-3 text-left hover:border-ink cursor-pointer"
                  style={{ borderLeftWidth: 4, borderLeftColor: accent.solid }}
                >
                  <AgentPortrait agent={a} className="h-14 w-14 shrink-0 rounded-xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{a.name}</span>
                    <span className="mt-0.5 line-clamp-2 block text-sm leading-snug text-ink-soft">{a.shortDescription}</span>
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-xs font-semibold',
                          paid ? 'bg-gold-soft text-gold-deep' : 'bg-mist text-ink-soft'
                        )}
                      >
                        {priceLabel(a)}
                      </span>
                      {a.status !== 'published' && (
                        <span className="rounded-full bg-wait-soft px-2 py-0.5 text-xs font-semibold text-wait">{a.status}</span>
                      )}
                    </span>
                  </span>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mist text-ink group-hover:bg-ink group-hover:text-white">
                    <Plus className="h-4 w-4" aria-hidden />
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
