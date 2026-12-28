import { useState } from 'react'
import { BadgeCheck, Check, Plus } from 'lucide-react'
import { type AgentDetailData } from '@/data/mockAgentDetails'
import { cn } from '@/lib/utils'

export function DeveloperProfile({ data }: { data: AgentDetailData }) {
  const [following, setFollowing] = useState(false)
  const dev = data.developerProfile

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
      <h3 className="font-display text-sm font-semibold text-ink">
        Developer
      </h3>

      <div className="mt-3.5 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-forge to-forge-bright font-display text-sm font-bold text-on-primary shadow-xs">
            AF
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <p className="truncate font-display text-sm font-semibold text-ink">
                {dev.name}
              </p>
              <BadgeCheck
                className="h-4 w-4 shrink-0 text-forge-bright"
                aria-label="Verified Demo Developer"
              />
            </div>
            <p className="text-[11px] text-slate-500">{dev.roleLabel}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setFollowing((prev) => !prev)}
          aria-pressed={following}
          className={cn(
            'inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer',
            following
              ? 'border-emerald-200 bg-emerald-50 text-forge'
              : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-200 hover:text-forge'
          )}
        >
          {following ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Following
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              Follow
            </>
          )}
        </button>
      </div>

      <div className="mt-4 grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 pt-3.5 text-center">
        <div>
          <p className="font-display text-sm font-bold text-ink">
            {dev.publishedAgents}
          </p>
          <p className="text-[11px] text-slate-500">Agents</p>
        </div>
        <div>
          <p className="font-display text-sm font-bold text-ink">
            {dev.users}
          </p>
          <p className="text-[11px] text-slate-500">Users</p>
        </div>
        <div>
          <p className="font-display text-sm font-bold text-ink">
            {dev.rating.toFixed(1)}
          </p>
          <p className="text-[11px] text-slate-500">Rating</p>
        </div>
      </div>
    </div>
  )
}
