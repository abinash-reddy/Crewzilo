import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, CheckCircle2, Info, Play, Plus, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { type AgentDetailData } from '@/data/mockAgentDetails'

export function AgentPricingPanel({ data }: { data: AgentDetailData }) {
  const [addedToMyAgents, setAddedToMyAgents] = useState(false)

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-soft sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-forge">
          <Zap className="h-3.5 w-3.5 fill-forge/20" />
          {data.agent.pricingModel}
        </span>
        <span className="text-[11px] font-medium text-slate-400">
          Demo pricing
        </span>
      </div>

      <div className="mt-4 flex items-baseline gap-2">
        <span className="font-display text-3xl font-bold text-ink">
          {data.pricingExample}
        </span>
        <span className="text-sm text-slate-500">{data.pricingUnit}</span>
        <span
          title="Illustrative demonstration pricing only. No real wallet or payment is connected."
          className="text-slate-400"
        >
          <Info className="h-3.5 w-3.5" />
        </span>
      </div>

      <ul className="mt-5 space-y-2.5">
        {data.pricingBenefits.map((benefit) => (
          <li
            key={benefit}
            className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-700"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-forge-bright" />
            <span>{benefit}</span>
          </li>
        ))}
      </ul>

      <div className="mt-6 space-y-2.5">
        <Link
          to={`/app/run/${data.agent.id}`}
          className="block"
        >
          <Button className="w-full bg-gradient-to-r from-forge to-forge-deep py-2.5 text-sm font-semibold">
            <Play className="h-4 w-4" />
            Use This Agent
          </Button>
        </Link>

        <Button
          variant="outline"
          onClick={() => setAddedToMyAgents((prev) => !prev)}
          className="w-full"
        >
          {addedToMyAgents ? (
            <>
              <Check className="h-4 w-4 text-forge-bright" />
              <span className="text-forge-bright">Added to My Agents (Demo)</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>Add to My Agents</span>
            </>
          )}
        </Button>
      </div>

      <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] leading-relaxed text-slate-400">
        Demonstration pricing only. No real Cardano wallet or live payment is
        processed.
      </p>
    </div>
  )
}
